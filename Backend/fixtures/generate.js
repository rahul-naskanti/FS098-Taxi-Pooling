const { mkdir, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { EJSON } = mongoose.mongo.BSON;

const models = Object.fromEntries(
  ['User', 'Driver', 'Ride', 'Booking', 'Payment', 'Notification', 'Review', 'Report', 'IdempotencyKey']
    .map((name) => [name, require(`../src/models/${name}`)])
);

async function generate(destination) {
  await mkdir(destination, { recursive: true });
  const password = randomBytes(18).toString('base64url');
  const hash = await bcrypt.hash(password, 10);
  const now = new Date();
  const future = new Date(now.getTime() + 7 * 86400000);
  const past = new Date(now.getTime() - 86400000);
  const rows = new Map(Object.values(models).map((Model) => [Model.collection.name, []]));

  function add(Model, fields) {
    const row = new Model({ ...fields, createdAt: now, updatedAt: now });
    const error = row.validateSync();
    if (error) throw error;
    rows.get(Model.collection.name).push(row.toObject());
    return row;
  }

  const driver = add(models.Driver, {
    fullName: 'Fixture Driver', email: 'driver@taxipool.example', phone: '9000000002',
    password: hash, vehicleName: 'Test Sedan', vehicleNumber: 'TS00TEST0001',
    licenseNumber: 'TEST-LICENSE-001', availableSeats: 3,
    verificationStatus: 'verified', isVerified: true, averageRating: 4, reviewCount: 1,
  });
  function ride(status, departureAt, availableSeats) {
    const local = new Date(departureAt.getTime() + 330 * 60000).toISOString();
    return add(models.Ride, {
      driver: driver._id, pickupLocation: 'Ameerpet', dropLocation: 'Hitech City',
      departureAt, departureDate: local.slice(0, 10), departureTime: local.slice(11, 16),
      timezoneOffsetMinutes: 330, vehicleType: 'Sedan', vehicleNumber: driver.vehicleNumber,
      availableSeats, remainingSeats: availableSeats, pricePerSeat: 75, farePerSeat: 75,
      meetingInstructions: 'Meet by the station entrance.', instantBooking: true,
      isVerifiedDriver: true, status, ...(status === 'completed' ? { completedAt: past } : {}),
    });
  }
  const upcoming = ride('active', future, 1);
  const completed = ride('completed', past, 2);
  const passenger = add(models.User, {
    fullName: 'Fixture Passenger', email: 'passenger@taxipool.example', phone: '9000000001',
    password: hash, role: 'passenger', savedRides: [upcoming._id],
  });
  add(models.User, {
    fullName: 'Fixture Admin', email: 'admin@taxipool.example', phone: '9000000003',
    password: hash, role: 'admin',
  });

  for (const [trip, bookingStatus, seatsBooked] of [[upcoming, 'active', 2], [completed, 'completed', 1]]) {
    const totalFare = trip.pricePerSeat * seatsBooked;
    const booking = add(models.Booking, {
      ride: trip._id, driver: driver._id, passenger: passenger._id, bookingStatus,
      bookingReference: `FIXTURE-${bookingStatus.toUpperCase()}`, seatsBooked, totalFare,
      farePerSeat: trip.pricePerSeat, paymentStatus: 'pending',
      pickupLocation: trip.pickupLocation, dropLocation: trip.dropLocation,
      departureDate: trip.departureDate, departureTime: trip.departureTime, departureAt: trip.departureAt,
      ...(bookingStatus === 'completed' ? { completedAt: past } : {}),
    });
    rows.get(models.Ride.collection.name).find((row) => row._id.equals(trip._id)).passengers.push(passenger._id);

    add(models.Payment, {
      booking: booking._id, passenger: passenger._id, driver: driver._id,
      amount: totalFare, platformCommission: totalFare * 0.1, paymentMethod: 'wallet',
      paymentStatus: 'simulated', isSimulated: true, transactionId: `FIXTURE-${bookingStatus}`,
    });

    if (bookingStatus === 'completed') {
      add(models.Review, {
        booking: booking._id, ride: trip._id, passenger: passenger._id, driver: driver._id,
        rating: 4, review: 'Fixture review for the completed trip.',
      });
    } else {
      add(models.Notification, {
        user: passenger._id, userModel: 'User', title: 'Booking confirmed',
        message: 'Your fixture booking contains two seats.', type: 'join',
        relatedBooking: booking._id, relatedRide: trip._id, link: '/passenger/bookings',
      });
      add(models.Report, {
        reporter: passenger._id, reporterModel: 'User', reporterRole: 'passenger',
        ride: trip._id, booking: booking._id, category: 'other',
        description: 'Fixture report for testing the admin queue.',
      });
    }
  }

  for (const [collection, documents] of rows) {
    await writeFile(join(destination, `${collection}.json`), EJSON.stringify(documents, null, 2) + '\n', { flag: 'wx' });
  }
  await writeFile(join(destination, 'TEST-ACCOUNTS.txt'), [
    'Use these accounts only in an isolated development database.',
    'passenger@taxipool.example', 'driver@taxipool.example', 'admin@taxipool.example',
    `Shared generated password: ${password}`, '',
  ].join('\n'), { mode: 0o600, flag: 'wx' });
  console.log(`Wrote ${rows.size} collection files and test account instructions.`);
}

if (!process.argv[2]) {
  console.error('Usage: node fixtures/generate.js <new-output-directory>');
  process.exitCode = 1;
} else {
  generate(process.argv[2]).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
