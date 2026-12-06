require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/db');
const { initRedis } = require('./utils/cache');
const { initSocket } = require('./socket');

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);

const startServer = async () => {
  await connectDB();
  const migrateDrivers = require('./utils/migrateDrivers');
  await migrateDrivers();
  initRedis();
  initSocket(server);

  server.listen(PORT, () => {
    console.log(`📡 Server with Real-Time WebSockets is running on port ${PORT}`);
  });
};

startServer().catch((error) => {
  // Connection errors may contain credentials or connection-string details.
  const reason = error.message === 'MONGO_URI is required in production'
    ? error.message
    : error.name;
  console.error(`Backend startup failed: ${reason}`);
  process.exit(1);
});

// Production Graceful Shutdown Handlers
const gracefulShutdown = async (signal) => {
  console.log(`⚠️ [Server] Received ${signal}. Starting graceful shutdown...`);
  server.close(async () => {
    console.log('✅ [Server] HTTP server & Socket.IO closed.');
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      console.log('✅ [Server] MongoDB connection closed.');
    }
    process.exit(0);
  });

  setTimeout(() => {
    console.error('💥 [Server] Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

module.exports = server;
