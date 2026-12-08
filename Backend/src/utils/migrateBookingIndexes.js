require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { migrateBookingIndexes } = require('./migrateDrivers');

const run = async () => {
  await connectDB();
  try {
    const result = await migrateBookingIndexes();
    console.log('Migration result:', JSON.stringify(result));
  } finally {
    await mongoose.connection.close();
  }
};

if (require.main === module) {
  run()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}

module.exports = run;
