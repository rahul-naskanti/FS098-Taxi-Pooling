const mongoose = require('mongoose');
const User = require('../models/User');
const Driver = require('../models/Driver');

const PARTIAL_BOOKING_INDEX_KEY = { passenger: 1, ride: 1 };

const isExpectedPartialUniqueBookingIndex = (idx) =>
  idx &&
  idx.key?.passenger === 1 &&
  idx.key?.ride === 1 &&
  idx.unique === true &&
  idx.partialFilterExpression?.bookingStatus === 'active';

/**
 * Rerunnable, idempotent migration replacing any legacy unconditional unique
 * (passenger, ride) index with a partial unique index on active bookings, and
 * verifying the replacement index exists afterwards.
 */
const migrateBookingIndexes = async () => {
  if (mongoose.connection.readyState !== 1) {
    return { skipped: true, reason: 'MongoDB not connected' };
  }

  const Booking = require('../models/Booking');

  // Ensure collection exists even on clean staging/fresh deployments
  const collections = await mongoose.connection.db
    .listCollections({ name: Booking.collection.collectionName })
    .toArray();
  if (collections.length === 0) {
    await Booking.createCollection();
  }

  const existingIndexes = await Booking.collection.indexes();
  const droppedLegacyIndexes = [];

  for (const idx of existingIndexes) {
    const isSameKey = idx.key?.passenger === 1 && idx.key?.ride === 1;
    if (isSameKey && !isExpectedPartialUniqueBookingIndex(idx)) {
      await Booking.collection.dropIndex(idx.name);
      droppedLegacyIndexes.push(idx.name);
      console.log(`🗑️ Dropped legacy Booking index: ${idx.name}`);
    }
  }

  await Booking.syncIndexes();

  // Explicitly create if syncIndexes did not create it (e.g., autoIndex disabled)
  const midIndexes = await Booking.collection.indexes();
  if (!midIndexes.some(isExpectedPartialUniqueBookingIndex)) {
    await Booking.collection.createIndex(PARTIAL_BOOKING_INDEX_KEY, {
      unique: true,
      partialFilterExpression: { bookingStatus: 'active' }
    });
  }

  // Verify replacement unique index is present and active
  const verifiedIndexes = await Booking.collection.indexes();
  const verifiedIdx = verifiedIndexes.find(isExpectedPartialUniqueBookingIndex);
  if (!verifiedIdx) {
    throw new Error(
      'Booking index migration verification failed: partial unique index { passenger: 1, ride: 1 } (bookingStatus: "active") was not found.'
    );
  }

  console.log(
    `✅ Verified Booking partial unique index (${verifiedIdx.name}); dropped legacy: ${droppedLegacyIndexes.length}`
  );

  return {
    status: 'verified',
    droppedLegacyIndexes,
    verifiedIndexName: verifiedIdx.name,
    totalIndexes: verifiedIndexes.length
  };
};

const migrateDrivers = async () => {
  if (mongoose.connection.readyState !== 1) {
    return;
  }
  try {
    console.log('🔄 Checking for legacy driver accounts in users collection...');

    const legacyDrivers = await mongoose.model('User').find({ role: 'driver' });

    if (legacyDrivers.length === 0) {
      console.log('✅ No legacy driver accounts found in users collection.');
    } else {
      console.log(`📦 Found ${legacyDrivers.length} legacy drivers. Starting migration...`);
      let migratedCount = 0;
      let deletedCount = 0;

      for (const legacy of legacyDrivers) {
        const driverExists = await Driver.findOne({ email: legacy.email });

        if (!driverExists) {
          await Driver.create({
            fullName: legacy.fullName,
            email: legacy.email,
            phone: legacy.phone,
            password: legacy.password,
            vehicleName: legacy.get('vehicleName') || 'Sedan',
            vehicleNumber: legacy.get('vehicleNumber') || 'N/A',
            licenseNumber: legacy.get('licenseNumber') || 'N/A',
            availableSeats: legacy.get('availableSeats') || 0,
            company: legacy.company || '',
            sosContact: legacy.sosContact || '',
            verificationStatus: legacy.get('verificationStatus') || 'pending',
            rejectionReason: legacy.get('rejectionReason') || '',
            isVerified: legacy.get('isVerified') || false,
            isActive: legacy.isActive !== undefined ? legacy.isActive : true,
            uploadedDocuments: legacy.get('uploadedDocuments') || {
              licenseImage: '',
              rcDocument: '',
              idProof: ''
            },
            createdAt: legacy.createdAt,
            updatedAt: legacy.updatedAt
          });

          migratedCount++;
          console.log(`✅ Migrated driver: ${legacy.fullName} (${legacy.email})`);
        } else {
          console.log(
            `ℹ️ Driver ${legacy.fullName} (${legacy.email}) already exists in drivers collection.`
          );
        }

        await User.deleteOne({ _id: legacy._id });
        deletedCount++;
        console.log(`🗑️ Removed legacy driver from users collection: ${legacy.fullName}`);
      }

      console.log(`🎉 Migration completed. Migrated: ${migratedCount}, Cleaned up users: ${deletedCount}`);
    }
  } catch (error) {
    console.error('❌ Error during driver migration:', error.message);
  }

  try {
    await migrateBookingIndexes();
  } catch (idxErr) {
    console.error('❌ Booking index migration failed:', idxErr.message);
    throw idxErr;
  }
};

module.exports = migrateDrivers;
module.exports.migrateBookingIndexes = migrateBookingIndexes;
module.exports.isExpectedPartialUniqueBookingIndex = isExpectedPartialUniqueBookingIndex;
