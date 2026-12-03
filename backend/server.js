const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
require('dotenv').config();

const swaggerDocument = require('./swagger');
const bookingRoutes = require('./routes/bookingRoutes');
const chatRoutes = require('./routes/chatRoutes');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Swagger UI at /api-docs
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, {
  customSiteTitle: 'Restaurant Voice Agent API',
  customCss: '.swagger-ui .topbar { display: none }'
}));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB connected successfully'))
  .catch(err => console.error('MongoDB connection error:', err));

// Routes
app.use('/api', bookingRoutes);
app.use('/api', chatRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    database: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'
  });
});

// Basic route
app.get('/', (req, res) => {
  res.json({ 
    message: 'Restaurant Voice Agent Backend API',
    version: '1.0.0',
    docs: '/api-docs',
    endpoints: {
      health: 'GET /health',
      bookings: {
        create: 'POST /api/bookings',
        getAll: 'GET /api/bookings',
        getOne: 'GET /api/bookings/:id',
        delete: 'DELETE /api/bookings/:id'
      },
      weather: 'GET /api/weather?date=YYYY-MM-DD&location=...',
      slots: 'GET /api/available-slots?date=YYYY-MM-DD',
      chat: 'POST /api/chat',
      analytics: 'GET /api/bookings/export/analytics',
      export: 'GET /api/bookings/export?format=csv|json'
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    error: 'Something went wrong!'
  });
});

// Start server
const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`API Base URL: http://localhost:${PORT}`);
});
