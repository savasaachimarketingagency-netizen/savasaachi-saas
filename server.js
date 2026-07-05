const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
require('dotenv').config();

const db = require('./db');

const roadmapRoutes = require('./routes/roadmap');

const app = express();
const PORT = process.env.PORT || 3000;

// Global Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Log HTTP requests in dev environment
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Health Check Route
app.get('/health', async (req, res) => {
  try {
    // Check database connection status
    const dbCheck = await db.query("SELECT datetime('now') AS now");
    return res.status(200).json({
      status: 'UP',
      timestamp: new Date(),
      database: {
        status: 'CONNECTED',
        time: dbCheck.rows[0].now
      },
      env: process.env.NODE_ENV || 'development'
    });
  } catch (error) {
    return res.status(500).json({
      status: 'DEGRADED',
      timestamp: new Date(),
      database: {
        status: 'DISCONNECTED',
        error: error.message
      },
      env: process.env.NODE_ENV || 'development'
    });
  }
});

// Map API Routes
app.use('/api/roadmap', roadmapRoutes);

// Fallback Route for Undefined Enpoints
app.use('*', (req, res, next) => {
  const err = new Error(`Route ${req.originalUrl} not found`);
  err.status = 404;
  next(err);
});

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  const statusCode = err.status || 500;
  console.error(`[Error Handler] status: ${statusCode}, message: ${err.message}`);
  if (err.stack) {
    console.error(err.stack);
  }
  
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    error: process.env.NODE_ENV === 'production' ? {} : err
  });
});

// Start the server (bind to 0.0.0.0 for cloud deployment compatibility)
const HOST = '0.0.0.0';
const server = app.listen(PORT, HOST, () => {
  console.log(`================================================`);
  console.log(` SISAAS Agency Management API Server running`);
  console.log(` Host: ${HOST} | Port: ${PORT}`);
  console.log(` Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(` Press Ctrl+C to stop`);
  console.log(`================================================`);
});

// Handle grace shutdowns
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received. Shutting down gracefully...');
  server.close(async () => {
    console.log('HTTP server closed.');
    await db.close();
    console.log('Database pool closed.');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received. Shutting down gracefully...');
  server.close(async () => {
    console.log('HTTP server closed.');
    await db.close();
    console.log('Database pool closed.');
    process.exit(0);
  });
});

module.exports = app; // Export for testing
