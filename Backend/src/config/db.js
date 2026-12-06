const mongoose = require('mongoose');

const connectDB = async () => {
  const mongoURI = process.env.MONGO_URI?.trim();
  if (!mongoURI && (process.env.NODE_ENV === 'production' || process.env.RENDER === 'true')) {
    throw new Error('MONGO_URI is required in production');
  }

  const conn = await mongoose.connect(mongoURI || 'mongodb://127.0.0.1:27017/taxipooling', {
    serverSelectionTimeoutMS: 5000
  });
  console.log(`📡 MongoDB Connected: ${conn.connection.host}`);
  return conn;
};

module.exports = connectDB;
