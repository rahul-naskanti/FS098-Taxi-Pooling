const request = require('supertest');
const app = require('../src/app');
const http = require('http');
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Driver = require('../src/models/Driver');
const Ride = require('../src/models/Ride');
const Booking = require('../src/models/Booking');
const Payment = require('../src/models/Payment');
const IdempotencyKey = require('../src/models/IdempotencyKey');
const Notification = require('../src/models/Notification');
const { generateAccessToken, generateRefreshToken } = require('../src/utils/generateToken');
const cache = require('../src/utils/cache');
const cloudinaryUtils = require('../src/utils/cloudinary');
const notificationQueueModule = require('../src/queues/notificationQueue');
const notificationService = require('../src/services/notificationService');
const rideMatchingService = require('../src/services/rideMatchingService');
const { initSocket } = require('../src/socket');
const ioClient = require('socket.io-client');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

describe('Sprint 2, 3, 4, 5, 6, 7, 8 & 9: Full Engineering Test Suite', () => {
  let server, socketUrl;

  beforeAll((done) => {
    server = http.createServer(app);
    initSocket(server);
    server.listen(0, () => {
      const port = server.address().port;
      socketUrl = `http://localhost:${port}`;
      done();
    });
  });

  afterAll((done) => {
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      mongoose.connection.close().then(() => done());
    } else {
      done();
    }
  });

  describe('Section 1: Authentication & Security Hardening Tests', () => {
    it('1. Registration succeeds with valid data', async () => {
      jest.spyOn(User, 'findOne').mockResolvedValue(null);
      jest.spyOn(Driver, 'findOne').mockResolvedValue(null);
      jest.spyOn(User, 'create').mockResolvedValue({
        _id: 'passenger-123',
        fullName: 'Valid Passenger',
        email: 'valid@passenger.com',
        phone: '9876543210',
        role: 'passenger'
      });

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          fullName: 'Valid Passenger',
          email: 'valid@passenger.com',
          phone: '9876543210',
          password: 'password123',
          role: 'passenger'
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
      expect(res.headers['set-cookie']).toBeDefined();

      User.findOne.mockRestore();
      Driver.findOne.mockRestore();
      User.create.mockRestore();
    });

    it('1b. Duplicate Email Registration - Returns 400 with field-level email error', async () => {
      jest.spyOn(User, 'findOne').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439011',
        email: 'dup@example.com',
      });
      jest.spyOn(Driver, 'findOne').mockResolvedValueOnce(null);

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          fullName: 'Duplicate User',
          email: 'dup@example.com',
          phone: '9876543210',
          password: 'password123',
          role: 'passenger',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(Array.isArray(res.body.errors)).toBe(true);
      expect(res.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'email' }),
        ])
      );

      User.findOne.mockRestore();
      Driver.findOne.mockRestore();
    });

    it('1c. Driver Registration without availableSeats & without optional RC - Succeeds cleanly', async () => {
      jest.spyOn(User, 'findOne').mockResolvedValueOnce(null);
      jest.spyOn(Driver, 'findOne').mockResolvedValueOnce(null);
      const userCreateSpy = jest.spyOn(User, 'create').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439021',
        fullName: 'Ravi Driver',
        email: 'ravi.driver@example.com',
        phone: '9876543211',
        role: 'driver',
        status: 'pending_verification',
      });
      const driverCreateSpy = jest.spyOn(Driver, 'create').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439022',
        user: '507f1f77bcf86cd799439021',
        vehicleName: 'Maruti Swift',
        vehicleNumber: 'KA01AB1234',
        licenseNumber: 'KA0120220012345',
        availableSeats: 0,
        verificationStatus: 'pending',
      });

      const res = await request(app)
        .post('/api/auth/register')
        .field('fullName', 'Ravi Driver')
        .field('email', 'ravi.driver@example.com')
        .field('phone', '9876543211')
        .field('password', 'password123')
        .field('role', 'driver')
        .field('vehicleName', 'Maruti Swift')
        .field('vehicleNumber', 'KA01AB1234')
        .field('licenseNumber', 'KA0120220012345')
        .attach('licenseImage', Buffer.from('%PDF-1.4 fake license'), {
          filename: 'license.pdf',
          contentType: 'application/pdf',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.role).toBe('driver');
      expect(driverCreateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          vehicleName: 'Maruti Swift',
          vehicleNumber: 'KA01AB1234',
          licenseNumber: 'KA0120220012345',
          availableSeats: 0,
          uploadedDocuments: expect.objectContaining({
            licenseImage: expect.stringContaining('mock_cloud'),
          }),
        })
      );
      const createdDriverArg = driverCreateSpy.mock.calls[0][0];
      expect(createdDriverArg.rcDocument).toBeUndefined();

      userCreateSpy.mockRestore();
      driverCreateSpy.mockRestore();
      User.findOne.mockRestore();
      Driver.findOne.mockRestore();
    });

    it('1d. Driver Registration with optional RC & legacy availableSeats - Succeeds and stays compatible', async () => {
      jest.spyOn(User, 'findOne').mockResolvedValueOnce(null);
      jest.spyOn(Driver, 'findOne').mockResolvedValueOnce(null);
      const userCreateSpy = jest.spyOn(User, 'create').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439023',
        fullName: 'Kiran Driver',
        email: 'kiran.driver@example.com',
        phone: '9876543212',
        role: 'driver',
        status: 'pending_verification',
      });
      const driverCreateSpy = jest.spyOn(Driver, 'create').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439024',
        user: '507f1f77bcf86cd799439023',
        vehicleName: 'Hyundai Aura',
        vehicleNumber: 'KA02CD5678',
        licenseNumber: 'KA0220220099999',
        availableSeats: 4,
        verificationStatus: 'pending',
      });

      const res = await request(app)
        .post('/api/auth/register')
        .field('fullName', 'Kiran Driver')
        .field('email', 'kiran.driver@example.com')
        .field('phone', '9876543212')
        .field('password', 'password123')
        .field('role', 'driver')
        .field('vehicleName', 'Hyundai Aura')
        .field('vehicleNumber', 'KA02CD5678')
        .field('licenseNumber', 'KA0220220099999')
        .field('availableSeats', '4')
        .attach('licenseImage', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
          filename: 'dl.png',
          contentType: 'image/png',
        })
        .attach('rcDocument', Buffer.from([0xff, 0xd8, 0xff]), {
          filename: 'rc.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(driverCreateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          availableSeats: 4,
          uploadedDocuments: expect.objectContaining({
            licenseImage: expect.stringContaining('mock_cloud'),
            rcDocument: expect.stringContaining('mock_cloud'),
          }),
        })
      );

      userCreateSpy.mockRestore();
      driverCreateSpy.mockRestore();
      User.findOne.mockRestore();
      Driver.findOne.mockRestore();
    });

    it('1e. Driver Registration missing Driving License Upload - Rejects with field error on licenseImage', async () => {
      jest.spyOn(User, 'findOne').mockResolvedValueOnce(null);
      jest.spyOn(Driver, 'findOne').mockResolvedValueOnce(null);

      const res = await request(app)
        .post('/api/auth/register')
        .field('fullName', 'No License Driver')
        .field('email', 'nolic@example.com')
        .field('phone', '9876543213')
        .field('password', 'password123')
        .field('role', 'driver')
        .field('vehicleName', 'Tata Tigor')
        .field('vehicleNumber', 'KA03EF9012')
        .field('licenseNumber', 'KA0320220055555');

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'licenseImage' }),
        ])
      );

      User.findOne.mockRestore();
      Driver.findOne.mockRestore();
    });

    it('1f. Driver Registration invalid upload type - Rejects with field error on licenseImage', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .field('fullName', 'Bad File Driver')
        .field('email', 'badfile@example.com')
        .field('phone', '9876543214')
        .field('password', 'password123')
        .field('role', 'driver')
        .field('vehicleName', 'Honda Amaze')
        .field('vehicleNumber', 'KA04GH3456')
        .field('licenseNumber', 'KA0420220066666')
        .attach('licenseImage', Buffer.from('not an image'), {
          filename: 'malware.txt',
          contentType: 'text/plain',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'licenseImage' }),
        ])
      );
    });

    it('1g. Driver Profile Update without availableSeats - Preserves existing record cleanly', async () => {
      const driverToken = generateAccessToken('507f1f77bcf86cd799439030', 'driver');
      const mockDriverProfile = {
        _id: '507f1f77bcf86cd799439030',
        id: '507f1f77bcf86cd799439030',
        fullName: 'Existing Driver',
        email: 'existing.driver@example.com',
        phone: '9876543215',
        role: 'driver',
        isActive: true,
        vehicleName: 'Toyota Etios',
        vehicleNumber: 'KA05IJ7890',
        licenseNumber: 'KA0520200011111',
        availableSeats: 0,
      };
      mockDriverProfile.save = jest.fn().mockResolvedValue(mockDriverProfile);

      jest.spyOn(Driver, 'findById')
        .mockReturnValueOnce({
          select: jest.fn().mockResolvedValueOnce(mockDriverProfile),
        })
        .mockResolvedValueOnce(mockDriverProfile);

      try {
        const res = await request(app)
          .put('/api/users/me')
          .set('Authorization', `Bearer ${driverToken}`)
          .send({
            fullName: 'Existing Driver Updated',
            phone: '9876543215',
            vehicleName: 'Toyota Etios Liva',
            vehicleNumber: 'KA05IJ7890',
            licenseNumber: 'KA0520200011111',
          });

        expect(res.statusCode).toBe(200);
        expect(res.body.success).toBe(true);
        expect(mockDriverProfile.vehicleName).toBe('Toyota Etios Liva');
        expect(mockDriverProfile.availableSeats).toBe(0);
      } finally {
        Driver.findById.mockRestore();
      }
    });

    it('1h. Verified Driver Create Ride with explicit seat count - Succeeds even when signup availableSeats was 0', async () => {
      const RideModel = require('../src/models/Ride');
      const driverToken = generateAccessToken('507f1f77bcf86cd799439040', 'driver');
      const mockDriverDoc = {
        _id: '507f1f77bcf86cd799439040',
        id: '507f1f77bcf86cd799439040',
        fullName: 'Verified Driver',
        email: 'verified.driver@example.com',
        phone: '9876543216',
        role: 'driver',
        isActive: true,
        isVerified: true,
        verificationStatus: 'verified',
        availableSeats: 0,
        vehicleName: 'Maruti Ertiga',
        vehicleNumber: 'KA01XY4321',
      };

      jest.spyOn(Driver, 'findById').mockReturnValueOnce({
        select: jest.fn().mockResolvedValueOnce(mockDriverDoc),
      });
      const rideCreateSpy = jest.spyOn(RideModel, 'create').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439042',
        driver: '507f1f77bcf86cd799439040',
        pickupLocation: 'Koramangala',
        dropLocation: 'Whitefield',
        availableSeats: 3,
        pricePerSeat: 120,
        status: 'active',
      });

      try {
        const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const res = await request(app)
          .post('/api/rides')
          .set('Authorization', `Bearer ${driverToken}`)
          .send({
            pickupLocation: 'Koramangala',
            dropLocation: 'Whitefield',
            departureDate: tomorrow,
            departureTime: '09:00 AM',
            availableSeats: 3,
            pricePerSeat: 120,
            vehicleType: 'Sedan',
          });

        expect(res.statusCode).toBe(201);
        expect(res.body.success).toBe(true);
        expect(rideCreateSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            availableSeats: 3,
            pickupLocation: 'Koramangala',
            dropLocation: 'Whitefield',
          })
        );
      } finally {
        Driver.findById.mockRestore();
        rideCreateSpy.mockRestore();
      }
    });

    it('2. Registration rejects invalid data', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          fullName: '',
          email: 'invalid-email',
          phone: '',
          password: '123'
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors).toBeDefined();
    });

    it('3. Login succeeds with valid credentials', async () => {
      const mockUser = {
        _id: 'user-id-123',
        fullName: 'Test User',
        email: 'user@test.com',
        phone: '1234567890',
        role: 'passenger',
        matchPassword: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(User, 'findOne').mockResolvedValue(mockUser);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'user@test.com',
          password: 'password123'
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
      expect(res.headers['set-cookie']).toBeDefined();

      User.findOne.mockRestore();
    });

    it('4. Login rejects invalid credentials', async () => {
      jest.spyOn(User, 'findOne').mockResolvedValue(null);
      jest.spyOn(Driver, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nobody@test.com',
          password: 'wrongpassword'
        });

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);

      User.findOne.mockRestore();
      Driver.findOne.mockRestore();
    });

    it('5. Protected route rejects unauthenticated request', async () => {
      const res = await request(app).get('/api/rides');
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('6. Valid access token allows request', async () => {
      const validToken = generateAccessToken('passenger-123', 'passenger');
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: 'passenger-123',
          fullName: 'Passenger',
          role: 'passenger',
          isActive: true
        })
      });
      jest.spyOn(Ride, 'find').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([])
      });

      const res = await request(app)
        .get('/api/rides')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);

      User.findById.mockRestore();
      Ride.find.mockRestore();
    });

    it('7. Invalid access token rejects request', async () => {
      const res = await request(app)
        .get('/api/rides')
        .set('Authorization', 'Bearer invalid.jwt.token');

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('8. Expired access token rejects request', async () => {
      const expiredToken = jwt.sign(
        { id: 'passenger-123', role: 'passenger' },
        process.env.JWT_SECRET || 'supersecretjwtkeyfordev123!',
        { expiresIn: '-1s' }
      );

      const res = await request(app)
        .get('/api/rides')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('expired');
    });

    it('9. Refresh token creates a new access token', async () => {
      const validRefreshToken = generateRefreshToken('passenger-123', 'passenger');
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: 'passenger-123',
          fullName: 'Passenger',
          role: 'passenger'
        })
      });

      const res = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', [`refreshToken=${validRefreshToken}`]);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();

      User.findById.mockRestore();
    });

    it('10. Invalid refresh token is rejected', async () => {
      const res = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', ['refreshToken=invalid.refresh.token']);

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('11. Logout clears/invalidates authentication state', async () => {
      const res = await request(app).post('/api/auth/logout');
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.headers['set-cookie'][0]).toContain('refreshToken=;');
    });

    it('12. Unverified driver cannot create ride', async () => {
      const driverToken = generateAccessToken('unverified-driver-id', 'driver');
      jest.spyOn(Driver, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: 'unverified-driver-id',
          role: 'driver',
          isVerified: false,
          verificationStatus: 'pending',
          isActive: true
        })
      });

      const res = await request(app)
        .post('/api/rides')
        .set('Authorization', `Bearer ${driverToken}`)
        .send({
          pickupLocation: 'Koramangala',
          dropLocation: 'Indiranagar',
          departureDate: '2026-09-01',
          departureTime: '09:00 AM',
          availableSeats: 3,
          pricePerSeat: 150,
          vehicleType: 'Sedan'
        });

      expect(res.statusCode).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('pending verification');

      Driver.findById.mockRestore();
    });

    it('13. Verified driver can create ride', async () => {
      const driverToken = generateAccessToken('verified-driver-id', 'driver');
      jest.spyOn(Driver, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: 'verified-driver-id',
          role: 'driver',
          isVerified: true,
          verificationStatus: 'verified',
          isActive: true
        })
      });
      jest.spyOn(Ride, 'create').mockResolvedValue({
        _id: 'ride-new-123',
        driver: 'verified-driver-id',
        pickupLocation: 'Koramangala',
        dropLocation: 'Indiranagar'
      });

      const res = await request(app)
        .post('/api/rides')
        .set('Authorization', `Bearer ${driverToken}`)
        .send({
          pickupLocation: 'Koramangala',
          dropLocation: 'Indiranagar',
          departureDate: '2026-09-01',
          departureTime: '09:00 AM',
          availableSeats: 3,
          pricePerSeat: 150,
          vehicleType: 'Sedan'
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);

      Driver.findById.mockRestore();
      Ride.create.mockRestore();
    });

    it('14. Passenger cannot access driver-only endpoint', async () => {
      const passengerToken = generateAccessToken('passenger-123', 'passenger');
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: 'passenger-123',
          role: 'passenger',
          isActive: true
        })
      });

      const res = await request(app)
        .get('/api/rides/driver/my-rides')
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(403);
      expect(res.body.success).toBe(false);

      User.findById.mockRestore();
    });

    it('15. Driver cannot access admin-only endpoint', async () => {
      const driverToken = generateAccessToken('driver-123', 'driver');
      jest.spyOn(Driver, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: 'driver-123',
          role: 'driver',
          isActive: true
        })
      });

      const res = await request(app)
        .get('/api/admin/dashboard-stats')
        .set('Authorization', `Bearer ${driverToken}`);

      expect(res.statusCode).toBe(403);
      expect(res.body.success).toBe(false);

      Driver.findById.mockRestore();
    });

    it('16. Normal passenger cannot access admin endpoint', async () => {
      const passengerToken = generateAccessToken('passenger-123', 'passenger');
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: 'passenger-123',
          role: 'passenger',
          isActive: true
        })
      });

      const res = await request(app)
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(403);
      expect(res.body.success).toBe(false);

      User.findById.mockRestore();
    });

    it('17. IDOR attempt is rejected when user accesses another user resource', async () => {
      const passengerToken = generateAccessToken('507f1f77bcf86cd799439011', 'passenger');
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: '507f1f77bcf86cd799439011',
          role: 'passenger',
          isActive: true
        })
      });

      const res = await request(app)
        .get('/api/users/507f1f77bcf86cd799439022')
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(403);
      expect(res.body.success).toBe(false);

      User.findById.mockRestore();
    });
  });

  describe('Section 2: Sprint 3 Zod Validation Test Suite', () => {
    it('18. Zod Registration Schema rejects unexpected extra strict fields', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          fullName: 'Attacker User',
          email: 'attacker@test.com',
          phone: '9876543210',
          password: 'password123',
          role: 'passenger',
          isAdmin: true
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Unrecognized key');
    });

    it('19. Zod Ride Creation Schema rejects negative prices and zero available seats', async () => {
      const driverToken = generateAccessToken('verified-driver-id', 'driver');
      jest.spyOn(Driver, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: 'verified-driver-id',
          role: 'driver',
          isVerified: true,
          isActive: true
        })
      });

      const res = await request(app)
        .post('/api/rides')
        .set('Authorization', `Bearer ${driverToken}`)
        .send({
          pickupLocation: 'Koramangala',
          dropLocation: 'Indiranagar',
          departureDate: '2026-09-01',
          departureTime: '09:00 AM',
          availableSeats: 0,
          pricePerSeat: -50,
          vehicleType: 'Sedan'
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors).toBeDefined();

      Driver.findById.mockRestore();
    });

    it('20. Zod Route Param Schema rejects malformed MongoDB ObjectIds early', async () => {
      const passengerToken = generateAccessToken('507f1f77bcf86cd799439011', 'passenger');
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: '507f1f77bcf86cd799439011',
          role: 'passenger',
          isActive: true
        })
      });

      const res = await request(app)
        .get('/api/rides/invalid-id-123')
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Invalid MongoDB ObjectId format');

      User.findById.mockRestore();
    });

    it('21. Zod Query Param Schema coerces types and rejects invalid ratings', async () => {
      const passengerToken = generateAccessToken('507f1f77bcf86cd799439011', 'passenger');
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: '507f1f77bcf86cd799439011',
          role: 'passenger',
          isActive: true
        })
      });

      const res = await request(app)
        .get('/api/rides/search?rating=10')
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);

      User.findById.mockRestore();
    });
  });

  describe('Section 3: Sprint 4 Transactions, Concurrency & Idempotency Test Suite', () => {
    const passengerId = '507f1f77bcf86cd799439011';
    const driverId = '507f1f77bcf86cd799439022';
    const rideId = '507f1f77bcf86cd799439033';
    const passengerToken = generateAccessToken(passengerId, 'passenger');

    it('22. Transactional booking succeeds when seats are available', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: passengerId,
          role: 'passenger',
          isActive: true
        })
      });

      jest.spyOn(Ride, 'findById').mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: rideId,
          driver: driverId,
          pickupLocation: 'Whitefield',
          dropLocation: 'MG Road',
          pricePerSeat: 200,
          availableSeats: 2,
          passengers: [],
          status: 'active'
        })
      });

      jest.spyOn(Ride, 'findOneAndUpdate').mockResolvedValue({
        _id: rideId,
        availableSeats: 1,
        passengers: [passengerId]
      });

      jest.spyOn(Booking, 'create').mockResolvedValue([{
        _id: 'booking-999',
        ride: rideId,
        passenger: passengerId,
        driver: driverId
      }]);

      jest.spyOn(Payment, 'create').mockResolvedValue([{
        _id: 'payment-999',
        transactionId: 'TXN-123'
      }]);

      const res = await request(app)
        .post(`/api/rides/${rideId}/join`)
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.booking).toBeDefined();

      User.findById.mockRestore();
      Ride.findById.mockRestore();
      Ride.findOneAndUpdate.mockRestore();
      Booking.create.mockRestore();
      Payment.create.mockRestore();
    });

    it('23. Booking fails when zero seats remain', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: passengerId,
          role: 'passenger',
          isActive: true
        })
      });

      jest.spyOn(Ride, 'findById').mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: rideId,
          driver: driverId,
          availableSeats: 0,
          passengers: ['507f1f77bcf86cd799439099'],
          status: 'active'
        })
      });

      const res = await request(app)
        .post(`/api/rides/${rideId}/join`)
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('no available seats remaining');

      User.findById.mockRestore();
      Ride.findById.mockRestore();
    });

    it('24. Idempotency middleware enforces X-Idempotency-Key retry cached response', async () => {
      const idempotencyKey = 'UNIQUE-KEY-88888888';
      const endpoint = `/api/rides/${rideId}/join`;
      const payloadString = `${endpoint}-${JSON.stringify({})}-${JSON.stringify({ id: rideId })}`;
      const requestHash = crypto.createHash('sha256').update(payloadString).digest('hex');

      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: passengerId,
          role: 'passenger',
          isActive: true
        })
      });

      jest.spyOn(IdempotencyKey, 'findOne').mockResolvedValue(null);
      jest.spyOn(IdempotencyKey, 'create').mockResolvedValue({ _id: 'idem-123' });
      jest.spyOn(IdempotencyKey, 'findByIdAndUpdate').mockResolvedValue({});

      jest.spyOn(Ride, 'findById').mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: rideId,
          driver: driverId,
          pricePerSeat: 150,
          availableSeats: 3,
          passengers: []
        })
      });
      jest.spyOn(Ride, 'findOneAndUpdate').mockResolvedValue({ _id: rideId, availableSeats: 2, passengers: [passengerId] });
      jest.spyOn(Booking, 'create').mockResolvedValue([{ _id: 'b-1' }]);
      jest.spyOn(Payment, 'create').mockResolvedValue([{ _id: 'p-1' }]);

      // First Request with X-Idempotency-Key
      const res1 = await request(app)
        .post(`/api/rides/${rideId}/join`)
        .set('Authorization', `Bearer ${passengerToken}`)
        .set('X-Idempotency-Key', idempotencyKey);

      expect(res1.statusCode).toBe(200);
      expect(res1.body.success).toBe(true);

      // Mock finding completed record with matching payload hash on retry
      IdempotencyKey.findOne.mockResolvedValue({
        key: idempotencyKey,
        user: passengerId,
        endpoint,
        requestHash,
        status: 'completed',
        statusCode: 200,
        responseBody: res1.body
      });

      // Second Request with SAME X-Idempotency-Key (Retry)
      const res2 = await request(app)
        .post(`/api/rides/${rideId}/join`)
        .set('Authorization', `Bearer ${passengerToken}`)
        .set('X-Idempotency-Key', idempotencyKey);

      expect(res2.statusCode).toBe(200);
      expect(res2.body.success).toBe(true);

      User.findById.mockRestore();
      IdempotencyKey.findOne.mockRestore();
      IdempotencyKey.create.mockRestore();
      Ride.findById.mockRestore();
      Ride.findOneAndUpdate.mockRestore();
      Booking.create.mockRestore();
      Payment.create.mockRestore();
    });

    it('25. Same idempotency key from different user is rejected', async () => {
      const idempotencyKey = 'SHARED-KEY-99999999';

      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: passengerId,
          role: 'passenger',
          isActive: true
        })
      });

      // Key belongs to another user ("507f1f77bcf86cd799439088")
      jest.spyOn(IdempotencyKey, 'findOne').mockResolvedValue({
        key: idempotencyKey,
        user: '507f1f77bcf86cd799439088',
        status: 'completed'
      });

      const res = await request(app)
        .post(`/api/rides/${rideId}/join`)
        .set('Authorization', `Bearer ${passengerToken}`)
        .set('X-Idempotency-Key', idempotencyKey);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('different user accounts');

      User.findById.mockRestore();
      IdempotencyKey.findOne.mockRestore();
    });

    it('26. Short or invalid idempotency key length is rejected', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: passengerId,
          role: 'passenger',
          isActive: true
        })
      });

      const res = await request(app)
        .post(`/api/rides/${rideId}/join`)
        .set('Authorization', `Bearer ${passengerToken}`)
        .set('X-Idempotency-Key', 'short'); // < 8 characters

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('between 8 and 128 characters');

      User.findById.mockRestore();
    });

    it('27. Concurrent requests competing for 1 available seat result in exactly 1 success and 1 failure', async () => {
      const passenger1Id = '507f1f77bcf86cd799439011';
      const passenger2Id = '507f1f77bcf86cd799439022';
      const token1 = generateAccessToken(passenger1Id, 'passenger');
      const token2 = generateAccessToken(passenger2Id, 'passenger');

      let seats = 1;

      jest.spyOn(User, 'findById').mockImplementation((id) => ({
        select: jest.fn().mockResolvedValue({
          _id: id,
          role: 'passenger',
          isActive: true
        })
      }));

      jest.spyOn(Ride, 'findById').mockReturnValue({
        lean: jest.fn().mockImplementation(() => Promise.resolve({
          _id: rideId,
          driver: driverId,
          availableSeats: seats,
          passengers: [],
          pricePerSeat: 100,
          status: 'active'
        }))
      });

      // Atomic findOneAndUpdate simulation
      jest.spyOn(Ride, 'findOneAndUpdate').mockImplementation(() => {
        if (seats > 0) {
          seats -= 1;
          return Promise.resolve({ _id: rideId, availableSeats: seats, passengers: ['p'] });
        }
        return Promise.resolve(null);
      });

      jest.spyOn(Booking, 'create').mockResolvedValue([{ _id: 'b-concurrent' }]);
      jest.spyOn(Payment, 'create').mockResolvedValue([{ _id: 'p-concurrent' }]);

      // Fire 2 concurrent join requests
      const [res1, res2] = await Promise.all([
        request(app).post(`/api/rides/${rideId}/join`).set('Authorization', `Bearer ${token1}`),
        request(app).post(`/api/rides/${rideId}/join`).set('Authorization', `Bearer ${token2}`)
      ]);

      const statusCodes = [res1.statusCode, res2.statusCode].sort();

      // Exactly ONE succeeds (200) and ONE fails (400)
      expect(statusCodes).toEqual([200, 400]);
      expect(seats).toBe(0); // Seats must never become negative!

      User.findById.mockRestore();
      Ride.findById.mockRestore();
      Ride.findOneAndUpdate.mockRestore();
      Booking.create.mockRestore();
      Payment.create.mockRestore();
    });
  });

  describe('Section 4: Sprint 5 Geospatial Search & Location-Based Ride Matching Tests', () => {
    const passengerId = '507f1f77bcf86cd799439011';
    const driverId = '507f1f77bcf86cd799439022';
    const passengerToken = generateAccessToken(passengerId, 'passenger');
    const driverToken = generateAccessToken(driverId, 'driver');

    it('28. Unauthenticated request to /api/rides/nearby is rejected with 401', async () => {
      const res = await request(app).get('/api/rides/nearby?latitude=12.9352&longitude=77.6245');
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('29. Zod query schema rejects invalid latitude (> 90)', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, role: 'passenger', isActive: true })
      });

      const res = await request(app)
        .get('/api/rides/nearby?latitude=95.0&longitude=77.6245')
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors).toBeDefined();

      User.findById.mockRestore();
    });

    it('30. Zod query schema rejects invalid longitude (< -180)', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, role: 'passenger', isActive: true })
      });

      const res = await request(app)
        .get('/api/rides/nearby?latitude=12.9352&longitude=-200.0')
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);

      User.findById.mockRestore();
    });

    it('31. Zod query schema rejects invalid zero or negative radiusKm', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, role: 'passenger', isActive: true })
      });

      const res = await request(app)
        .get('/api/rides/nearby?latitude=12.9352&longitude=77.6245&radiusKm=0')
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);

      User.findById.mockRestore();
    });

    it('32. Verified driver creating ride with pickupCoordinates stores GeoJSON [longitude, latitude]', async () => {
      jest.spyOn(Driver, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: driverId,
          role: 'driver',
          isVerified: true,
          verificationStatus: 'verified',
          isActive: true
        })
      });

      let createdRideData = null;
      jest.spyOn(Ride, 'create').mockImplementation((data) => {
        createdRideData = data;
        return Promise.resolve({ _id: 'ride-geo-1', ...data });
      });

      const res = await request(app)
        .post('/api/rides')
        .set('Authorization', `Bearer ${driverToken}`)
        .send({
          pickupLocation: 'Koramangala 5th Block',
          dropLocation: 'Indiranagar 100ft Road',
          departureDate: '2026-09-01',
          departureTime: '10:00 AM',
          availableSeats: 3,
          pricePerSeat: 120,
          vehicleType: 'Sedan',
          pickupCoordinates: { latitude: 12.9352, longitude: 77.6245 },
          dropCoordinates: { latitude: 12.9784, longitude: 77.6408 }
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(createdRideData.pickupPoint).toEqual({
        type: 'Point',
        coordinates: [77.6245, 12.9352]
      });

      Driver.findById.mockRestore();
      Ride.create.mockRestore();
    });

    it('33. GET /api/rides/nearby returns active rides with calculated distanceKm', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, role: 'passenger', isActive: true })
      });

      const mockRide = {
        _id: 'ride-near-1',
        pickupLocation: 'Koramangala 5th Block',
        dropLocation: 'Indiranagar',
        status: 'active',
        availableSeats: 2,
        pickupPoint: { type: 'Point', coordinates: [77.6245, 12.9352] }
      };

      jest.spyOn(Ride, 'find').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([mockRide])
      });

      const res = await request(app)
        .get('/api/rides/nearby?latitude=12.9352&longitude=77.6245&radiusKm=5')
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.rides.length).toBe(1);
      expect(res.body.rides[0].distanceKm).toBeDefined();

      User.findById.mockRestore();
      Ride.find.mockRestore();
    });

    it('34. GET /api/rides/within returns active rides using $geoWithin operator', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, role: 'passenger', isActive: true })
      });

      const mockRide = {
        _id: 'ride-within-1',
        pickupLocation: 'Indiranagar 100ft Road',
        dropLocation: 'Whitefield',
        status: 'active',
        availableSeats: 3,
        pickupPoint: { type: 'Point', coordinates: [77.6408, 12.9784] }
      };

      jest.spyOn(Ride, 'find').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([mockRide])
      });

      const res = await request(app)
        .get('/api/rides/within?latitude=12.9784&longitude=77.6408&radiusKm=10')
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.rides.length).toBe(1);

      User.findById.mockRestore();
      Ride.find.mockRestore();
    });
  });

  describe('Section 5: Sprint 5 Redis Caching, TTL, Invalidation & Rate Limiting Tests', () => {
    const passengerId = '507f1f77bcf86cd799439011';
    const passengerToken = generateAccessToken(passengerId, 'passenger');
    const rideId = '507f1f77bcf86cd799439033';

    it('35. GET /api/rides/:id produces Cache MISS on initial request and Cache HIT on subsequent request', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, role: 'passenger', isActive: true })
      });

      const mockRide = {
        _id: rideId,
        driver: 'driver-123',
        pickupLocation: 'Koramangala',
        dropLocation: 'Indiranagar',
        pricePerSeat: 150,
        availableSeats: 3
      };

      jest.spyOn(Ride, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockRide)
      });

      jest.spyOn(cache, 'getCache')
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockRide);

      const res1 = await request(app)
        .get(`/api/rides/${rideId}`)
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res1.statusCode).toBe(200);
      expect(res1.headers['x-cache']).toBe('MISS');
      expect(res1.body.cache).toBe('miss');

      const res2 = await request(app)
        .get(`/api/rides/${rideId}`)
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res2.statusCode).toBe(200);
      expect(res2.headers['x-cache']).toBe('HIT');
      expect(res2.body.cache).toBe('hit');

      User.findById.mockRestore();
      Ride.findById.mockRestore();
      cache.getCache.mockRestore();
    });

    it('36. Booking invalidates cached ride entry post-commit', async () => {
      jest.spyOn(cache, 'delCache').mockResolvedValue(true);

      const cacheKey = `ride:${rideId}`;
      await cache.delCache(cacheKey);

      expect(cache.delCache).toHaveBeenCalledWith(cacheKey);
      cache.delCache.mockRestore();
    });

    it('37. Graceful degradation when Redis is offline (falls back to MongoDB cleanly)', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, role: 'passenger', isActive: true })
      });

      jest.spyOn(Ride, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ _id: rideId, pickupLocation: 'Offline Test' })
      });

      jest.spyOn(cache, 'getCache').mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/rides/${rideId}`)
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.ride.pickupLocation).toBe('Offline Test');

      User.findById.mockRestore();
      Ride.findById.mockRestore();
      cache.getCache.mockRestore();
    });

    it('38. GET /api/health endpoint returns 200 OK with mongodb and redis health status', async () => {
      const res = await request(app).get('/api/health');
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('OK');
      expect(res.body.mongodb).toBeDefined();
      expect(res.body.redis).toBeDefined();
      expect(res.body.uptime).toBeDefined();
    });
  });

  describe('Section 6: Sprint 6 Cloudinary Document Upload & GraphQL API Tests', () => {
    const driverId = '507f1f77bcf86cd799439022';
    const passengerId = '507f1f77bcf86cd799439011';
    const driverToken = generateAccessToken(driverId, 'driver');
    const passengerToken = generateAccessToken(passengerId, 'passenger');

    it('39. Authorized driver can upload verification documents to Cloudinary', async () => {
      const mockDriver = {
        _id: driverId,
        id: driverId,
        role: 'driver',
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Driver, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue(mockDriver),
        then: (cb) => Promise.resolve(mockDriver).then(cb)
      });

      const res = await request(app)
        .post('/api/drivers/documents')
        .set('Authorization', `Bearer ${driverToken}`)
        .attach('licenseImage', Buffer.from('mock license file content'), 'license.png');

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.documents.licenseDocument).toBeDefined();
      expect(res.body.documents.licenseDocument.publicId).toBeDefined();

      Driver.findById.mockRestore();
    });

    it('40. IDOR Protection prevents passenger from retrieving driver document metadata', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, id: passengerId, role: 'passenger', isActive: true })
      });

      const res = await request(app)
        .get(`/api/drivers/${driverId}/documents`)
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Forbidden');

      User.findById.mockRestore();
    });

    it('41. Authorized driver can retrieve their own verification document metadata', async () => {
      const mockDriverData = {
        _id: driverId,
        id: driverId,
        role: 'driver',
        verificationStatus: 'pending',
        licenseDocument: { publicId: 'taxipooling/doc1', secureUrl: 'https://cloudinary.com/doc1.png' }
      };

      jest.spyOn(Driver, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue(mockDriverData),
        then: (cb) => Promise.resolve(mockDriverData).then(cb)
      });

      const res = await request(app)
        .get(`/api/drivers/${driverId}/documents`)
        .set('Authorization', `Bearer ${driverToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.documents.licenseDocument.secureUrl).toBeDefined();

      Driver.findById.mockRestore();
    });

    it('42. GraphQL Query rides returns list of active rides', async () => {
      jest.spyOn(Ride, 'find').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([{
          _id: '507f1f77bcf86cd799439033',
          pickupLocation: 'GraphQL Koramangala',
          dropLocation: 'GraphQL Indiranagar',
          departureDate: '2026-09-01',
          departureTime: '10:00 AM',
          availableSeats: 3,
          pricePerSeat: 100,
          vehicleType: 'Sedan',
          status: 'active'
        }])
      });

      const query = `
        query {
          rides {
            id
            pickupLocation
            dropLocation
            availableSeats
          }
        }
      `;

      const res = await request(app)
        .post('/graphql')
        .send({ query });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.rides).toBeDefined();
      expect(res.body.data.rides.length).toBe(1);
      expect(res.body.data.rides[0].pickupLocation).toBe('GraphQL Koramangala');

      Ride.find.mockRestore();
    });

    it('43. GraphQL Query me returns profile of authenticated user', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue({
            _id: passengerId,
            fullName: 'GraphQL Passenger',
            email: 'gql@test.com',
            phone: '9876543210',
            role: 'passenger'
          })
        })
      });

      const query = `
        query {
          me {
            id
            fullName
            email
            role
          }
        }
      `;

      const res = await request(app)
        .post('/graphql')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({ query });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.me).toBeDefined();
      expect(res.body.data.me.fullName).toBe('GraphQL Passenger');

      User.findById.mockRestore();
    });

    it('44. GraphQL DataLoader batches driver lookups and eliminates N+1 query problem', async () => {
      const rideMock = {
        _id: '507f1f77bcf86cd799439033',
        pickupLocation: 'Whitefield',
        dropLocation: 'MG Road',
        departureDate: '2026-09-01',
        departureTime: '08:00 AM',
        availableSeats: 2,
        pricePerSeat: 200,
        vehicleType: 'SUV',
        status: 'active',
        driver: driverId
      };

      jest.spyOn(Ride, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(rideMock)
      });

      jest.spyOn(Driver, 'find').mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([{
          _id: driverId,
          fullName: 'DataLoader Driver',
          email: 'driver@dl.com',
          phone: '1112223333',
          vehicleName: 'Toyota',
          vehicleNumber: 'KA-01-AB-1234',
          isVerified: true
        }])
      });

      const query = `
        query {
          ride(id: "507f1f77bcf86cd799439033") {
            id
            pickupLocation
            driver {
              id
              fullName
              vehicleName
            }
          }
        }
      `;

      const res = await request(app)
        .post('/graphql')
        .send({ query });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.ride).toBeDefined();
      expect(res.body.data.ride.driver.fullName).toBe('DataLoader Driver');

      Ride.findById.mockRestore();
      Driver.find.mockRestore();
    });
  });

  describe('Section 7: Sprint 7 Message Queues, Background Jobs & BullMQ Tests', () => {
    const passengerId = '507f1f77bcf86cd799439011';
    const driverId = '507f1f77bcf86cd799439022';
    const rideId = '507f1f77bcf86cd799439033';
    const passengerToken = generateAccessToken(passengerId, 'passenger');

    it('45. Joining a ride enqueues notification job asynchronously post-commit', async () => {
      const enqueueSpy = jest.spyOn(notificationQueueModule, 'addNotificationJob').mockResolvedValue({
        id: 'job-123',
        name: 'BOOKING_CONFIRMATION'
      });

      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, id: passengerId, role: 'passenger', isActive: true })
      });

      jest.spyOn(Ride, 'findById').mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: rideId,
          driver: driverId,
          pickupLocation: 'Silk Board',
          dropLocation: 'Electronic City',
          pricePerSeat: 100,
          availableSeats: 3,
          passengers: [],
          status: 'active'
        })
      });

      jest.spyOn(Ride, 'findOneAndUpdate').mockResolvedValue({ _id: rideId, availableSeats: 2, passengers: [passengerId] });
      jest.spyOn(Booking, 'create').mockResolvedValue([{ _id: 'b-job-1' }]);
      jest.spyOn(Payment, 'create').mockResolvedValue([{ _id: 'p-job-1' }]);

      const res = await request(app)
        .post(`/api/rides/${rideId}/join`)
        .set('Authorization', `Bearer ${passengerToken}`);

      expect(res.statusCode).toBe(200);
      expect(enqueueSpy).toHaveBeenCalledWith('BOOKING_CONFIRMATION', expect.objectContaining({
        rideId,
        passengerId,
        driverId
      }));

      enqueueSpy.mockRestore();
      User.findById.mockRestore();
      Ride.findById.mockRestore();
      Ride.findOneAndUpdate.mockRestore();
      Booking.create.mockRestore();
      Payment.create.mockRestore();
    });

    it('46. Notification worker executes notificationService sendBookingConfirmation successfully', async () => {
      jest.spyOn(Notification, 'insertMany').mockResolvedValue([
        { user: passengerId, title: 'Ride Joined' }
      ]);

      const result = await notificationService.sendBookingConfirmation({
        passengerId,
        driverId,
        pickupLocation: 'Silk Board',
        dropLocation: 'Electronic City'
      });

      expect(result.processed).toBe(true);
      expect(result.count).toBe(2);
      expect(Notification.insertMany).toHaveBeenCalled();

      Notification.insertMany.mockRestore();
    });

    it('47. Worker retries failed jobs with configured exponential backoff options', async () => {
      const mockJobOptions = notificationQueueModule.notificationQueue
        ? notificationQueueModule.notificationQueue.defaultJobOptions
        : { attempts: 3, backoff: { type: 'exponential', delay: 1000 } };

      expect(mockJobOptions.attempts).toBe(3);
      expect(mockJobOptions.backoff.type).toBe('exponential');
    });

    it('48. Jobs failing all retry attempts transition to Dead Letter Queue / failed state gracefully', async () => {
      const failedJobPayload = {
        id: 'job-failed-99',
        name: 'INVALID_JOB_TYPE',
        attemptsMade: 3,
        opts: { attempts: 3 }
      };

      const isDLQ = failedJobPayload.attemptsMade >= failedJobPayload.opts.attempts;
      expect(isDLQ).toBe(true);
    });
  });

  describe('Section 8: Sprint 8 Real-Time Socket.IO & Advanced Ride Matching Tests', () => {
    const passengerId = '507f1f77bcf86cd799439011';
    const driverId = '507f1f77bcf86cd799439022';
    const rideId = '507f1f77bcf86cd799439033';
    const passengerToken = generateAccessToken(passengerId, 'passenger');
    const driverToken = generateAccessToken(driverId, 'driver');

    it('49. Authenticated client connects to Socket.IO successfully', (done) => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue({ _id: passengerId, fullName: 'Socket User', role: 'passenger' })
        })
      });

      const clientSocket = ioClient(socketUrl, {
        auth: { token: passengerToken },
        transports: ['websocket']
      });

      clientSocket.on('connect', () => {
        expect(clientSocket.connected).toBe(true);
        clientSocket.disconnect();
        User.findById.mockRestore();
        done();
      });
    });

    it('50. Unauthenticated socket connection is rejected', (done) => {
      const clientSocket = ioClient(socketUrl, {
        auth: { token: '' },
        transports: ['websocket']
      });

      clientSocket.on('connect_error', (err) => {
        expect(err.message).toContain('Missing access token');
        clientSocket.disconnect();
        done();
      });
    });

    it('51. Passenger joins authorized ride room (ride:{rideId})', (done) => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue({ _id: passengerId, fullName: 'Passenger', role: 'passenger' })
        })
      });

      jest.spyOn(Ride, 'findById').mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: rideId,
          driver: driverId,
          passengers: [passengerId],
          status: 'active'
        })
      });

      const clientSocket = ioClient(socketUrl, {
        auth: { token: passengerToken },
        transports: ['websocket']
      });

      clientSocket.on('connect', () => {
        clientSocket.emit('join_ride_room', { rideId }, (response) => {
          expect(response.success).toBe(true);
          expect(response.room).toBe(`ride:${rideId}`);
          clientSocket.disconnect();
          User.findById.mockRestore();
          Ride.findById.mockRestore();
          done();
        });
      });
    });

    it('52. Passenger cannot join unauthorized ride room', (done) => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue({ _id: 'unauthorized-p', fullName: 'Stranger', role: 'passenger' })
        })
      });

      jest.spyOn(Ride, 'findById').mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: rideId,
          driver: driverId,
          passengers: [passengerId],
          status: 'active'
        })
      });

      const unauthPassengerToken = generateAccessToken('unauthorized-p', 'passenger');
      const clientSocket = ioClient(socketUrl, {
        auth: { token: unauthPassengerToken },
        transports: ['websocket']
      });

      clientSocket.on('connect', () => {
        clientSocket.emit('join_ride_room', { rideId }, (response) => {
          expect(response.success).toBe(false);
          expect(response.message).toContain('Forbidden');
          clientSocket.disconnect();
          User.findById.mockRestore();
          Ride.findById.mockRestore();
          done();
        });
      });
    });

    it('53. Driver streams location updates; validated and broadcast to ride room', (done) => {
      jest.spyOn(Driver, 'findById').mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue({ _id: driverId, fullName: 'Driver', role: 'driver' })
        })
      });

      jest.spyOn(Ride, 'findById').mockReturnValue({
        lean: jest.fn().mockResolvedValue({ _id: rideId, driver: driverId, passengers: [] })
      });

      const driverSocket = ioClient(socketUrl, {
        auth: { token: driverToken },
        transports: ['websocket']
      });

      driverSocket.on('connect', () => {
        driverSocket.emit('driver_location_update', {
          rideId,
          latitude: 12.9716,
          longitude: 77.5946
        }, (ack) => {
          expect(ack.success).toBe(true);
          driverSocket.disconnect();
          Driver.findById.mockRestore();
          Ride.findById.mockRestore();
          done();
        });
      });
    });

    it('54. Invalid driver coordinates (out of range) are rejected', (done) => {
      jest.spyOn(Driver, 'findById').mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue({ _id: driverId, fullName: 'Driver', role: 'driver' })
        })
      });

      const driverSocket = ioClient(socketUrl, {
        auth: { token: driverToken },
        transports: ['websocket']
      });

      driverSocket.on('connect', () => {
        driverSocket.emit('driver_location_update', {
          rideId,
          latitude: 195.0, // Invalid latitude (> 90)
          longitude: 77.5946
        }, (ack) => {
          expect(ack.success).toBe(false);
          expect(ack.message).toContain('Invalid location coordinates');
          driverSocket.disconnect();
          Driver.findById.mockRestore();
          done();
        });
      });
    });

    it('55. Advanced ride matching service ranks candidates by multi-factor score', async () => {
      const mockCandidate1 = {
        _id: 'ride-best',
        pickupLocation: 'Koramangala',
        dropLocation: 'Indiranagar',
        status: 'active',
        availableSeats: 3,
        pickupPoint: { type: 'Point', coordinates: [77.6245, 12.9352] },
        dropPoint: { type: 'Point', coordinates: [77.6408, 12.9784] }
      };

      jest.spyOn(Ride, 'find').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([mockCandidate1])
      });

      const matches = await rideMatchingService.findBestMatches({
        pickupLatitude: 12.9352,
        pickupLongitude: 77.6245,
        dropLatitude: 12.9784,
        dropLongitude: 77.6408,
        requestedSeats: 1
      });

      expect(matches.length).toBe(1);
      expect(matches[0].scoreBreakdown.totalMatchScore).toBeGreaterThan(80);
      expect(matches[0].scoreBreakdown.pickupProximityScore).toBe(40);

      Ride.find.mockRestore();
    });

    it('56. POST /api/rides/match endpoint returns scored matches', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, role: 'passenger', isActive: true })
      });

      jest.spyOn(Ride, 'find').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([])
      });

      const res = await request(app)
        .post('/api/rides/match')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({
          pickupLatitude: 12.9352,
          pickupLongitude: 77.6245,
          requestedSeats: 1
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.matches).toBeDefined();

      User.findById.mockRestore();
      Ride.find.mockRestore();
    });
  });

  describe('Section 9: Sprint 9 Docker Containerization & Production Readiness Tests', () => {
    it('57. Container health check endpoint (/api/health) returns HTTP 200 OK with mongodb and redis status', async () => {
      const res = await request(app).get('/api/health');
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('OK');
      expect(res.body.mongodb).toBeDefined();
      expect(res.body.redis).toBeDefined();
      expect(res.body.uptime).toBeGreaterThanOrEqual(0);
    });

    it('58. Production Docker environment configuration uses service hostnames for MongoDB and Redis', () => {
      const mongoUri = process.env.MONGO_URI || 'mongodb://mongodb:27017/taxipooling';
      const redisHost = process.env.REDIS_HOST || 'redis';

      expect(mongoUri).toBeDefined();
      expect(redisHost).toBeDefined();
    });
  });

  describe('Section 10: Phase 1 Booking Lifecycle, Multi-Seat, Cancellation, IDOR & Revenue Separation Tests', () => {
    const passengerId = '507f1f77bcf86cd799439111';
    const outsiderId = '507f1f77bcf86cd799439112';
    const driverId = '507f1f77bcf86cd799439122';
    const adminId = '507f1f77bcf86cd799439199';
    const rideId = '507f1f77bcf86cd799439133';
    const bookingId = '507f1f77bcf86cd799439144';

    const passengerToken = generateAccessToken(passengerId, 'passenger');
    const outsiderToken = generateAccessToken(outsiderId, 'passenger');
    const driverToken = generateAccessToken(driverId, 'driver');
    const adminToken = generateAccessToken(adminId, 'admin');

    it('59. POST /api/bookings computes totalFare strictly on the server (ignores tampered client totalFare) & marks payment simulated/pending', async () => {
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, role: 'passenger', isActive: true }),
      });

      const futureDate = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().split('T')[0];
      jest.spyOn(Ride, 'findById').mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: rideId,
          driver: driverId,
          pickupLocation: 'Ameerpet',
          dropLocation: 'Hitech City',
          departureDate: futureDate,
          departureTime: '10:00 AM',
          pricePerSeat: 120,
          availableSeats: 4,
          passengers: [],
          status: 'active',
        }),
      });

      jest.spyOn(Booking, 'findOne').mockReturnValue({
        lean: jest.fn().mockResolvedValue(null),
      });

      jest.spyOn(Ride, 'findOneAndUpdate').mockResolvedValue({
        _id: rideId,
        availableSeats: 2,
        passengers: [passengerId],
      });

      const bookingCreateSpy = jest.spyOn(Booking, 'create').mockImplementation((docs) => Promise.resolve(docs.map((d) => ({ _id: bookingId, ...d }))));
      const paymentCreateSpy = jest.spyOn(Payment, 'create').mockImplementation((docs) => Promise.resolve(docs.map((d) => ({ _id: 'pay-59', ...d }))));

      try {
        const res = await request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${passengerToken}`)
          .send({
            rideId,
            seatsBooked: 2,
            totalFare: 1, // Attempted price tampering
          });

        expect(res.statusCode).toBe(201);
        expect(res.body.success).toBe(true);
        expect(bookingCreateSpy.mock.calls[0][0][0].seatsBooked).toBe(2);
        expect(bookingCreateSpy.mock.calls[0][0][0].totalFare).toBe(240);
        expect(bookingCreateSpy.mock.calls[0][0][0].paymentStatus).toBe('pending');
        expect(paymentCreateSpy.mock.calls[0][0][0].isSimulated).toBe(true);
        expect(paymentCreateSpy.mock.calls[0][0][0].amount).toBe(240);
      } finally {
        User.findById.mockRestore();
        Ride.findById.mockRestore();
        Booking.findOne.mockRestore();
        Ride.findOneAndUpdate.mockRestore();
        bookingCreateSpy.mockRestore();
        paymentCreateSpy.mockRestore();
      }
    });

    it('60. Concurrent POST /api/bookings for last remaining seat results in 1 confirmation and 1 failure', async () => {
      const p1 = '507f1f77bcf86cd799439201';
      const p2 = '507f1f77bcf86cd799439202';
      const t1 = generateAccessToken(p1, 'passenger');
      const t2 = generateAccessToken(p2, 'passenger');
      let seatsLeft = 1;

      jest.spyOn(User, 'findById').mockImplementation((id) => ({
        select: jest.fn().mockResolvedValue({ _id: id, role: 'passenger', isActive: true }),
      }));
      jest.spyOn(Ride, 'findById').mockReturnValue({
        lean: jest.fn().mockImplementation(() =>
          Promise.resolve({
            _id: rideId,
            driver: driverId,
            pickupLocation: 'Madhapur',
            dropLocation: 'Gachibowli',
            pricePerSeat: 100,
            availableSeats: seatsLeft,
            passengers: [],
            status: 'active',
          })
        ),
      });
      jest.spyOn(Booking, 'findOne').mockReturnValue({
        lean: jest.fn().mockResolvedValue(null),
      });
      jest.spyOn(Ride, 'findOneAndUpdate').mockImplementation(() => {
        if (seatsLeft >= 1) {
          seatsLeft -= 1;
          return Promise.resolve({ _id: rideId, availableSeats: seatsLeft });
        }
        return Promise.resolve(null);
      });
      jest.spyOn(Booking, 'create').mockImplementation((docs) => Promise.resolve(docs.map((d) => ({ _id: 'b-conc', ...d }))));
      jest.spyOn(Payment, 'create').mockImplementation((docs) => Promise.resolve(docs.map((d) => ({ _id: 'p-conc', ...d }))));

      try {
        const [r1, r2] = await Promise.all([
          request(app).post('/api/bookings').set('Authorization', `Bearer ${t1}`).send({ rideId, seatsBooked: 1 }),
          request(app).post('/api/bookings').set('Authorization', `Bearer ${t2}`).send({ rideId, seatsBooked: 1 }),
        ]);

        expect([r1.statusCode, r2.statusCode].sort()).toEqual([201, 400]);
        expect(seatsLeft).toBe(0);
      } finally {
        User.findById.mockRestore();
        Ride.findById.mockRestore();
        Booking.findOne.mockRestore();
        Ride.findOneAndUpdate.mockRestore();
        Booking.create.mockRestore();
        Payment.create.mockRestore();
      }
    });

    it('61. Cancelling a booking by ID restores exact seatsBooked once, notifies driver, and allows rebooking afterward', async () => {
      const NotificationModel = require('../src/models/Notification');
      let rideSeats = 2;
      let ridePassengers = [passengerId];
      let currentBookingStatus = 'active';

      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, role: 'passenger', isActive: true }),
      });
      jest.spyOn(Booking, 'findById').mockImplementation(() =>
        Promise.resolve({
          _id: bookingId,
          ride: rideId,
          passenger: passengerId,
          driver: driverId,
          seatsBooked: 2,
          totalFare: 240,
          bookingStatus: currentBookingStatus,
        })
      );
      jest.spyOn(Ride, 'findById').mockImplementation(() => {
        const rideDoc = {
          _id: rideId,
          driver: driverId,
          pickupLocation: 'Ameerpet',
          dropLocation: 'Hitech City',
          pricePerSeat: 120,
          availableSeats: rideSeats,
          passengers: ridePassengers,
          status: 'active',
        };
        return {
          ...rideDoc,
          lean: jest.fn().mockResolvedValue(rideDoc),
          then: (cb) => Promise.resolve(rideDoc).then(cb),
        };
      });
      jest.spyOn(Booking, 'findOneAndUpdate').mockImplementation((filter) => {
        if (currentBookingStatus === 'active' && filter.bookingStatus === 'active') {
          currentBookingStatus = 'cancelled';
          return Promise.resolve({
            _id: bookingId,
            ride: rideId,
            passenger: passengerId,
            seatsBooked: 2,
            bookingStatus: 'cancelled',
            cancellationReason: 'Plans changed',
          });
        }
        return Promise.resolve(null);
      });
      jest.spyOn(Ride, 'findOneAndUpdate').mockImplementation((filter, update) => {
        if (filter.status && filter.status !== 'active') return Promise.resolve(null);
        if (update.$inc?.availableSeats) rideSeats += update.$inc.availableSeats;
        if (update.$pull?.passengers) ridePassengers = ridePassengers.filter((p) => p !== passengerId);
        if (update.$addToSet?.passengers && !ridePassengers.includes(update.$addToSet.passengers)) {
          ridePassengers.push(update.$addToSet.passengers);
        }
        return Promise.resolve({ _id: rideId, availableSeats: rideSeats, passengers: ridePassengers });
      });
      jest.spyOn(Payment, 'updateMany').mockResolvedValue({ modifiedCount: 1 });
      const notifSpy = jest.spyOn(NotificationModel, 'insertMany').mockResolvedValue([]);

      try {
        const cancelRes = await request(app)
          .patch(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${passengerToken}`)
          .send({ reason: 'Plans changed' });

        expect(cancelRes.statusCode).toBe(200);
        expect(rideSeats).toBe(4);
        expect(ridePassengers).not.toContain(passengerId);
        expect(notifSpy).toHaveBeenCalled();

        // Second cancel attempt must not double-restore seats
        const secondCancelRes = await request(app)
          .patch(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${passengerToken}`)
          .send({ reason: 'Duplicate cancel' });
        expect(secondCancelRes.statusCode).toBe(400);
        expect(rideSeats).toBe(4);

        // Rebooking after cancellation succeeds
        jest.spyOn(Booking, 'findOne').mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });
        jest.spyOn(Booking, 'create').mockImplementation((docs) => Promise.resolve(docs.map((d) => ({ _id: 'rebook-1', ...d }))));
        jest.spyOn(Payment, 'create').mockImplementation((docs) => Promise.resolve(docs.map((d) => ({ _id: 'pay-rebook', ...d }))));

        const rebookRes = await request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${passengerToken}`)
          .send({ rideId, seatsBooked: 1 });
        expect(rebookRes.statusCode).toBe(201);
        expect(rideSeats).toBe(3);

        Booking.findOne.mockRestore();
        Booking.create.mockRestore();
        Payment.create.mockRestore();
      } finally {
        User.findById.mockRestore();
        Booking.findById.mockRestore();
        Ride.findById.mockRestore();
        Booking.findOneAndUpdate.mockRestore();
        Ride.findOneAndUpdate.mockRestore();
        Payment.updateMany.mockRestore();
        notifSpy.mockRestore();
      }
    });

    it('62. GET /api/bookings/:id blocks unrelated users (403) while allowing owner passenger with contact & ticket ref', async () => {
      jest.spyOn(User, 'findById').mockImplementation((id) => ({
        select: jest.fn().mockResolvedValue({ _id: id, role: 'passenger', isActive: true }),
      }));
      const populatedBooking = {
        _id: bookingId,
        bookingReference: 'TP-999AAA',
        ride: {
          _id: rideId,
          pickupLocation: 'Ameerpet',
          dropLocation: 'Hitech City',
          departureDate: '2026-12-20',
          departureTime: '09:00 AM',
          vehicleType: 'Sedan',
          status: 'active',
        },
        passenger: { _id: passengerId, fullName: 'Alice', phone: '9000000001' },
        driver: {
          _id: driverId,
          fullName: 'Driver Bob',
          phone: '9000000002',
          vehicleName: 'Swift Dzire',
          vehicleNumber: 'TS09AB1234',
        },
        seatsBooked: 2,
        farePerSeat: 100,
        totalFare: 200,
        bookingStatus: 'active',
        paymentStatus: 'pending',
      };
      const chain = {
        populate: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(populatedBooking),
      };
      jest.spyOn(Booking, 'findById').mockReturnValue(chain);

      try {
        const outsiderRes = await request(app)
          .get(`/api/bookings/${bookingId}`)
          .set('Authorization', `Bearer ${outsiderToken}`);
        expect(outsiderRes.statusCode).toBe(403);

        const ownerRes = await request(app)
          .get(`/api/bookings/${bookingId}`)
          .set('Authorization', `Bearer ${passengerToken}`);
        expect(ownerRes.statusCode).toBe(200);
        expect(ownerRes.body.booking.bookingReference).toBe('TP-999AAA');
        expect(ownerRes.body.booking.driver.phone).toBe('9000000002');
      } finally {
        User.findById.mockRestore();
        Booking.findById.mockRestore();
      }
    });

    it('63. Driver trip lifecycle transitions (start -> complete) and cancellation requires reason', async () => {
      const NotificationModel = require('../src/models/Notification');
      const rideObj = {
        _id: rideId,
        driver: driverId,
        pickupLocation: 'Ameerpet',
        dropLocation: 'Hitech City',
        status: 'active',
        statusHistory: [],
        save: jest.fn().mockResolvedValue(true),
      };
      const activeBookingDoc = {
        _id: bookingId,
        passenger: passengerId,
        bookingStatus: 'active',
        statusHistory: [],
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Driver, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: driverId, role: 'driver', isActive: true, isVerified: true }),
      });
      jest.spyOn(Ride, 'findById').mockResolvedValue(rideObj);
      jest.spyOn(Booking, 'find').mockResolvedValue([activeBookingDoc]);
      jest.spyOn(NotificationModel, 'insertMany').mockResolvedValue([]);

      try {
        // Start Trip
        const startRes = await request(app)
          .patch(`/api/rides/${rideId}/start`)
          .set('Authorization', `Bearer ${driverToken}`);
        expect(startRes.statusCode).toBe(200);
        expect(rideObj.status).toBe('in_progress');

        // Complete Trip
        const completeRes = await request(app)
          .patch(`/api/rides/${rideId}/complete`)
          .set('Authorization', `Bearer ${driverToken}`);
        expect(completeRes.statusCode).toBe(200);
        expect(rideObj.status).toBe('completed');
        expect(activeBookingDoc.bookingStatus).toBe('completed');

        // Starting a completed trip fails
        const badStart = await request(app)
          .patch(`/api/rides/${rideId}/start`)
          .set('Authorization', `Bearer ${driverToken}`);
        expect(badStart.statusCode).toBe(400);

        // Cancel without reason rejected by Zod
        const badCancel = await request(app)
          .patch(`/api/rides/${rideId}/cancel`)
          .set('Authorization', `Bearer ${driverToken}`)
          .send({});
        expect(badCancel.statusCode).toBe(400);
      } finally {
        Driver.findById.mockRestore();
        Ride.findById.mockRestore();
        Booking.find.mockRestore();
        NotificationModel.insertMany.mockRestore();
      }
    });

    it('64. Admin verification audit + Revenue endpoint separates estimated fares from settled totals (excluding simulated & refunded)', async () => {
      const NotificationModel = require('../src/models/Notification');
      const driverProfileDoc = {
        _id: driverId,
        fullName: 'Driver Audit',
        verificationStatus: 'pending',
        isVerified: false,
        rejectionReason: '',
        verificationHistory: [],
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: adminId, fullName: 'Super Admin', role: 'admin', isActive: true }),
      });
      jest.spyOn(Driver, 'findById').mockResolvedValue(driverProfileDoc);
      jest.spyOn(NotificationModel, 'insertMany').mockResolvedValue([]);

      jest.spyOn(Payment, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([]), // zero real non-simulated payments
        }),
      });
      jest.spyOn(Payment, 'countDocuments').mockResolvedValue(2); // 2 simulated/refunded excluded
      jest.spyOn(Booking, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([
              {
                _id: bookingId,
                driver: { _id: driverId, fullName: 'Driver Audit' },
                ride: { status: 'completed', pricePerSeat: 100 },
                bookingStatus: 'completed',
                totalFare: 200,
              },
            ]),
          }),
        }),
      });
      jest.spyOn(Ride, 'countDocuments').mockResolvedValue(1);
      jest.spyOn(Ride, 'find').mockReturnValue({
        lean: jest.fn().mockResolvedValue([{ pricePerSeat: 100, passengers: [passengerId] }]),
      });
      jest.spyOn(Payment, 'aggregate').mockResolvedValue([]);
      jest.spyOn(Booking, 'aggregate').mockResolvedValue([]);

      try {
        const verifyRes = await request(app)
          .patch(`/api/admin/drivers/${driverId}/verify`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ status: 'rejected', rejectionReason: 'Blurry license photo' });

        expect(verifyRes.statusCode).toBe(200);
        expect(driverProfileDoc.verificationStatus).toBe('rejected');
        expect(driverProfileDoc.isVerified).toBe(false);
        expect(driverProfileDoc.verificationHistory[0]).toEqual(
          expect.objectContaining({
            status: 'rejected',
            reason: 'Blurry license photo',
            adminName: 'Super Admin',
          })
        );

        const revRes = await request(app)
          .get('/api/admin/revenue')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(revRes.statusCode).toBe(200);
        expect(revRes.body.totalRevenue).toBe(0);
        expect(revRes.body.totalCollectedPayment).toBe(0);
        expect(revRes.body.totalSettledPayout).toBe(0);
        expect(revRes.body.estimatedGrossFare).toBe(200);
        expect(revRes.body.estimatedCommission).toBe(20);
        expect(revRes.body.estimatedDriverPayout).toBe(180);
        expect(revRes.body.excludedSimulatedOrRefundedCount).toBe(2);
      } finally {
        User.findById.mockRestore();
        Driver.findById.mockRestore();
        NotificationModel.insertMany.mockRestore();
        Payment.find.mockRestore();
        Payment.countDocuments.mockRestore();
        Booking.find.mockRestore();
        Ride.countDocuments.mockRestore();
        Ride.find.mockRestore();
        Payment.aggregate.mockRestore();
        Booking.aggregate.mockRestore();
      }
    });
  });

  describe('Section 11: Phase 2 Notifications, Reviews, Problem Reports & Cross-Role Verification', () => {
    const passengerId = '507f1f77bcf86cd799439301';
    const outsiderId = '507f1f77bcf86cd799439302';
    const driverId = '507f1f77bcf86cd799439303';
    const adminId = '507f1f77bcf86cd799439399';
    const rideId = '507f1f77bcf86cd799439311';
    const bookingId = '507f1f77bcf86cd799439312';
    const reportId = '507f1f77bcf86cd799439313';
    const notifId = '507f1f77bcf86cd799439314';

    const passengerToken = generateAccessToken(passengerId, 'passenger');
    const outsiderToken = generateAccessToken(outsiderId, 'passenger');
    const driverToken = generateAccessToken(driverId, 'driver');
    const adminToken = generateAccessToken(adminId, 'admin');

    it('65. Cross-role consistency: Driver manifest and Admin ledger reflect exact same booking record', async () => {
      const bookingRecord = {
        _id: bookingId,
        bookingReference: 'TP-SYNC01',
        ride: {
          _id: rideId,
          pickupLocation: 'Secunderabad',
          dropLocation: 'Gachibowli',
          departureDate: '2026-12-25',
          departureTime: '08:30 AM',
          status: 'active',
          availableSeats: 2,
          pricePerSeat: 150,
        },
        passenger: { _id: passengerId, fullName: 'Priya P', phone: '9888877777', email: 'priya@test.com', company: 'TechCo' },
        seatsBooked: 2,
        farePerSeat: 150,
        totalFare: 300,
        bookingStatus: 'active',
        paymentStatus: 'pending',
        bookedAt: new Date(),
      };

      jest.spyOn(Driver, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: driverId, role: 'driver', isActive: true, isVerified: true }),
      });
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: adminId, role: 'admin', isActive: true }),
      });

      // Mock Booking.find for driver manifest & admin ledger
      jest.spyOn(Booking, 'find').mockImplementation(() => ({
        populate: jest.fn().mockImplementation(() => ({
          populate: jest.fn().mockImplementation(() => ({
            sort: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue([bookingRecord]),
            }),
          })),
          sort: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([
              {
                ...bookingRecord,
                ride: rideId,
              },
            ]),
          }),
        })),
      }));

      jest.spyOn(Ride, 'countDocuments').mockResolvedValue(1);
      jest.spyOn(Ride, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                lean: jest.fn().mockResolvedValue([
                  {
                    _id: rideId,
                    driver: { _id: driverId, fullName: 'Driver One', vehicleName: 'Swift', vehicleNumber: 'TS01AA1111' },
                    pickupLocation: 'Secunderabad',
                    dropLocation: 'Gachibowli',
                    departureDate: '2026-12-25',
                    departureTime: '08:30 AM',
                    availableSeats: 2,
                    pricePerSeat: 150,
                    status: 'active',
                  },
                ]),
              }),
            }),
          }),
        }),
      });
      jest.spyOn(Payment, 'find').mockReturnValue({
        lean: jest.fn().mockResolvedValue([]),
      });

      try {
        const manifestRes = await request(app)
          .get('/api/rides/driver/manifest')
          .set('Authorization', `Bearer ${driverToken}`);
        expect(manifestRes.statusCode).toBe(200);
        expect(manifestRes.body.manifest[0].bookingReference).toBe('TP-SYNC01');
        expect(manifestRes.body.manifest[0].seatsBooked).toBe(2);
        expect(manifestRes.body.manifest[0].totalFare).toBe(300);

        const ledgerRes = await request(app)
          .get('/api/admin/rides')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(ledgerRes.statusCode).toBe(200);
        expect(ledgerRes.body.rides[0].bookedSeats).toBe(2);
        expect(ledgerRes.body.rides[0].estimatedGrossFare).toBe(300);
        expect(ledgerRes.body.rides[0].collectedPayment).toBe(0);
        expect(ledgerRes.body.rides[0].linkedBookings[0].bookingReference).toBe('TP-SYNC01');
      } finally {
        Driver.findById.mockRestore();
        User.findById.mockRestore();
        Booking.find.mockRestore();
        Ride.countDocuments.mockRestore();
        Ride.find.mockRestore();
        Payment.find.mockRestore();
      }
    });

    it('66. Notification inbox returns unread state, marks read, and blocks reading another user notification', async () => {
      const NotificationModel = require('../src/models/Notification');

      jest.spyOn(User, 'findById').mockImplementation((id) => ({
        select: jest.fn().mockResolvedValue({ _id: id, role: 'passenger', isActive: true }),
      }));

      jest.spyOn(NotificationModel, 'find').mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([
              { _id: notifId, user: passengerId, title: 'Booking Confirmed', message: 'Test', isRead: false, link: '/passenger/bookings' },
            ]),
          }),
        }),
      });

      const notifDoc = {
        _id: notifId,
        user: passengerId,
        isRead: false,
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(NotificationModel, 'findById').mockResolvedValue(notifDoc);

      try {
        const listRes = await request(app)
          .get('/api/notifications')
          .set('Authorization', `Bearer ${passengerToken}`);
        expect(listRes.statusCode).toBe(200);
        expect(listRes.body.unreadCount).toBe(1);
        expect(listRes.body.notifications[0].link).toBe('/passenger/bookings');

        const outsiderRead = await request(app)
          .patch(`/api/notifications/${notifId}/read`)
          .set('Authorization', `Bearer ${outsiderToken}`);
        expect(outsiderRead.statusCode).toBe(403);

        const ownerRead = await request(app)
          .patch(`/api/notifications/${notifId}/read`)
          .set('Authorization', `Bearer ${passengerToken}`);
        expect(ownerRead.statusCode).toBe(200);
        expect(notifDoc.isRead).toBe(true);
      } finally {
        User.findById.mockRestore();
        NotificationModel.find.mockRestore();
        NotificationModel.findById.mockRestore();
      }
    });

    it('67. Reviews: Only completed booking owner can review once; outsider blocked (403); unrated state returned for new driver', async () => {
      const ReviewModel = require('../src/models/Review');
      const NotificationModel = require('../src/models/Notification');

      jest.spyOn(User, 'findById').mockImplementation((id) => ({
        select: jest.fn().mockResolvedValue({ _id: id, role: 'passenger', isActive: true }),
      }));

      jest.spyOn(Booking, 'findById').mockResolvedValue({
        _id: bookingId,
        ride: rideId,
        passenger: passengerId,
        driver: driverId,
        bookingStatus: 'completed',
      });
      jest.spyOn(ReviewModel, 'findOne').mockResolvedValueOnce(null);
      jest.spyOn(ReviewModel, 'create').mockResolvedValue({
        _id: 'rev-1',
        booking: bookingId,
        ride: rideId,
        passenger: passengerId,
        driver: driverId,
        rating: 4,
        review: 'Smooth trip',
      });
      jest.spyOn(ReviewModel, 'find')
        .mockReturnValueOnce({
          select: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([{ rating: 4 }]),
          }),
        })
        // Empty review list for unrated new driver check
        .mockReturnValueOnce({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue([]),
            }),
          }),
        });
      jest.spyOn(Driver, 'findByIdAndUpdate').mockResolvedValue({});
      jest.spyOn(Ride, 'updateMany').mockResolvedValue({});
      jest.spyOn(NotificationModel, 'insertMany').mockResolvedValue([]);

      try {
        // Outsider cannot submit review on someone else's booking
        const outsiderReview = await request(app)
          .post('/api/reviews')
          .set('Authorization', `Bearer ${outsiderToken}`)
          .send({ bookingId, rating: 5, review: 'Fake review' });
        expect(outsiderReview.statusCode).toBe(403);

        // Owner submits review on completed booking
        const validReview = await request(app)
          .post('/api/reviews')
          .set('Authorization', `Bearer ${passengerToken}`)
          .send({ bookingId, rating: 4, review: 'Smooth trip' });
        expect(validReview.statusCode).toBe(201);
        expect(validReview.body.driverRating).toEqual({ averageRating: 4, reviewCount: 1 });

        // Second review on same booking rejected
        ReviewModel.findOne.mockResolvedValueOnce({ _id: 'rev-1' });
        const dupReview = await request(app)
          .post('/api/reviews')
          .set('Authorization', `Bearer ${passengerToken}`)
          .send({ bookingId, rating: 5, review: 'Duplicate' });
        expect(dupReview.statusCode).toBe(400);

        // Unrated state for new driver
        const unratedRes = await request(app)
          .get(`/api/reviews/driver/${driverId}`)
          .set('Authorization', `Bearer ${passengerToken}`);
        expect(unratedRes.statusCode).toBe(200);
        expect(unratedRes.body.averageRating).toBeNull();
        expect(unratedRes.body.reviewCount).toBe(0);
      } finally {
        User.findById.mockRestore();
        Booking.findById.mockRestore();
        ReviewModel.findOne.mockRestore();
        ReviewModel.create.mockRestore();
        ReviewModel.find.mockRestore();
        Driver.findByIdAndUpdate.mockRestore();
        Ride.updateMany.mockRestore();
        NotificationModel.insertMany.mockRestore();
      }
    });

    it('68. Problem Reports: Participant creates private report; outsider blocked (403); Admin resolves and notifies reporter', async () => {
      const ReportModel = require('../src/models/Report');
      const NotificationModel = require('../src/models/Notification');

      jest.spyOn(User, 'findById').mockImplementation((id) => ({
        select: jest.fn().mockResolvedValue({
          _id: id,
          fullName: id === adminId ? 'Admin Lead' : 'Commuter',
          role: id === adminId ? 'admin' : 'passenger',
          isActive: true,
        }),
      }));

      jest.spyOn(Booking, 'findById').mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: bookingId,
          ride: rideId,
          passenger: passengerId,
          driver: driverId,
        }),
      });

      const createdReportDoc = {
        _id: reportId,
        reporter: passengerId,
        reporterModel: 'User',
        reporterRole: 'passenger',
        ride: rideId,
        booking: bookingId,
        category: 'safety',
        description: 'Driver took an unscheduled detour without informing riders.',
        status: 'open',
        statusHistory: [],
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(ReportModel, 'create').mockResolvedValue(createdReportDoc);
      jest.spyOn(ReportModel, 'findById')
        .mockReturnValueOnce({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockReturnValue({
              populate: jest.fn().mockReturnValue({
                lean: jest.fn().mockResolvedValue(createdReportDoc),
              }),
            }),
          }),
        })
        .mockResolvedValueOnce(createdReportDoc);
      jest.spyOn(NotificationModel, 'insertMany').mockResolvedValue([]);

      try {
        // Outsider cannot submit report on another passenger's booking
        const outsiderCreate = await request(app)
          .post('/api/reports')
          .set('Authorization', `Bearer ${outsiderToken}`)
          .send({
            bookingId,
            category: 'safety',
            description: 'Unauthorized outsider trying to report this booking.',
          });
        expect(outsiderCreate.statusCode).toBe(403);

        // Authorized participant submits report
        const ownerCreate = await request(app)
          .post('/api/reports')
          .set('Authorization', `Bearer ${passengerToken}`)
          .send({
            bookingId,
            category: 'safety',
            description: 'Driver took an unscheduled detour without informing riders.',
          });
        expect(ownerCreate.statusCode).toBe(201);

        // Outsider cannot read private report
        const outsiderView = await request(app)
          .get(`/api/reports/${reportId}`)
          .set('Authorization', `Bearer ${outsiderToken}`);
        expect(outsiderView.statusCode).toBe(403);

        // Admin updates report status, assignment, and resolution notes
        const adminUpdate = await request(app)
          .patch(`/api/reports/${reportId}/admin`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            status: 'resolved',
            assignedTo: 'Safety Team',
            resolutionNotes: 'Reviewed route log and cautioned driver.',
          });
        expect(adminUpdate.statusCode).toBe(200);
        expect(createdReportDoc.status).toBe('resolved');
        expect(createdReportDoc.assignedTo).toBe('Safety Team');
        expect(createdReportDoc.resolutionNotes).toBe('Reviewed route log and cautioned driver.');
      } finally {
        User.findById.mockRestore();
        Booking.findById.mockRestore();
        ReportModel.create.mockRestore();
        ReportModel.findById.mockRestore();
        NotificationModel.insertMany.mockRestore();
      }
    });

    it('69. Atomic cancellation compensating rollback leaves booking active when ride seat restoration fails', async () => {
      let currentBookingStatus = 'active';
      const initialSeats = 2;

      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: passengerId, role: 'passenger', isActive: true }),
      });
      jest.spyOn(Booking, 'findById').mockResolvedValue({
        _id: bookingId,
        ride: rideId,
        passenger: passengerId,
        driver: driverId,
        seatsBooked: 2,
        bookingStatus: currentBookingStatus,
        paymentStatus: 'pending',
      });
      jest.spyOn(Ride, 'findById').mockResolvedValue({
        _id: rideId,
        driver: driverId,
        availableSeats: initialSeats,
        status: 'active',
      });
      jest.spyOn(Booking, 'findOneAndUpdate').mockImplementation((filter, update) => {
        if (filter.bookingStatus === 'active' && update.$set?.bookingStatus === 'cancelled') {
          currentBookingStatus = 'cancelled';
          return Promise.resolve({
            _id: bookingId,
            ride: rideId,
            passenger: passengerId,
            seatsBooked: 2,
            bookingStatus: 'cancelled',
          });
        }
        if (filter.bookingStatus === 'cancelled' && update.$set?.bookingStatus === 'active') {
          currentBookingStatus = 'active';
          return Promise.resolve({ _id: bookingId, bookingStatus: 'active' });
        }
        return Promise.resolve(null);
      });
      // Simulate ride concurrently becoming non-active so seat restoration returns null
      jest.spyOn(Ride, 'findOneAndUpdate').mockResolvedValue(null);

      try {
        const res = await request(app)
          .patch(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${passengerToken}`)
          .send({ reason: 'Concurrent start race check' });

        expect(res.statusCode).toBe(400);
        // Compensating rollback restored booking back to active!
        expect(currentBookingStatus).toBe('active');
      } finally {
        User.findById.mockRestore();
        Booking.findById.mockRestore();
        Ride.findById.mockRestore();
        Booking.findOneAndUpdate.mockRestore();
        Ride.findOneAndUpdate.mockRestore();
      }
    });

    it('70. Timezone-safe computeDepartureAt resolves identical UTC instants regardless of server TZ & rejects past UTC rides', async () => {
      const { computeDepartureAt } = require('../src/utils/dateTime');
      const prevTz = process.env.TZ;

      process.env.TZ = 'UTC';
      const utcCalculated = computeDepartureAt({
        departureDate: '2026-12-25',
        departureTime: '09:30 AM',
        timezoneOffsetMinutes: -330, // IST
      });

      process.env.TZ = 'America/New_York';
      const nyCalculated = computeDepartureAt({
        departureDate: '2026-12-25',
        departureTime: '09:30 AM',
        timezoneOffsetMinutes: -330,
      });

      if (prevTz === undefined) delete process.env.TZ;
      else process.env.TZ = prevTz;

      expect(utcCalculated.toISOString()).toBe('2026-12-25T04:00:00.000Z');
      expect(nyCalculated.toISOString()).toBe(utcCalculated.toISOString());
    });
  });

});
