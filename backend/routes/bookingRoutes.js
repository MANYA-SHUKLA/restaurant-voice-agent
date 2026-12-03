const express = require('express');
const router = express.Router();
const Booking = require('../models/Booking');
const weatherService = require('../services/weatherService');
const notificationService = require('../services/notificationService');

// GET /api/weather?date=YYYY-MM-DD&location=... - fetch forecast and seating suggestion (real API data for voice)
router.get('/weather', async (req, res) => {
  try {
    const { date, location } = req.query;
    if (!date) {
      return res.status(400).json({ error: 'Query parameter date (YYYY-MM-DD) is required' });
    }
    const weather = await weatherService.getWeatherForDate(date, location || 'New York');
    res.json({
      success: true,
      condition: weather.condition,
      temperature: weather.temperature,
      description: weather.description,
      suggestion: weather.suggestion,
      location: weather.location
    });
  } catch (error) {
    console.error('Weather route error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create new booking (calendar: prevent double bookings; then weather + email receipt)
router.post('/bookings', async (req, res) => {
  try {
    const {
      customerName,
      numberOfGuests,
      bookingDate,
      bookingTime,
      cuisinePreference,
      specialRequests,
      seatingPreference,
      phoneNumber,
      email,
      location = 'New York'
    } = req.body;

    if (!customerName || !numberOfGuests || !bookingDate || !bookingTime) {
      return res.status(400).json({
        error: 'Missing required fields: customerName, numberOfGuests, bookingDate, bookingTime'
      });
    }

    const dateObj = new Date(bookingDate + (bookingDate.includes('T') ? '' : 'T12:00:00'));
    const startOfDay = new Date(dateObj);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(dateObj);
    endOfDay.setHours(23, 59, 59, 999);

    const existingAtSlot = await Booking.findOne({
      bookingDate: { $gte: startOfDay, $lt: endOfDay },
      bookingTime,
      status: { $ne: 'cancelled' }
    });
    if (existingAtSlot) {
      return res.status(409).json({
        error: 'This time slot is already booked. Please choose another time.',
        slotTaken: true
      });
    }

    const weatherInfo = await weatherService.getWeatherForDate(bookingDate, location);

    const booking = new Booking({
      customerName,
      numberOfGuests,
      bookingDate: new Date(bookingDate),
      bookingTime,
      cuisinePreference: cuisinePreference || 'Other',
      specialRequests: specialRequests || '',
      seatingPreference: seatingPreference || 'any',
      weatherInfo,
      phoneNumber,
      email,
      status: 'confirmed'
    });

    await booking.save();

    const notificationResult = await notificationService.sendBookingConfirmation(booking).catch((err) => {
      console.error('Notification error:', err);
      return { email: { success: false, error: err.message } };
    });

    const voiceResponse = {
      message: `Booking confirmed for ${customerName}! ${weatherInfo.suggestion}`,
      bookingId: booking.bookingId,
      weatherSuggestion: weatherInfo.suggestion,
      details: {
        date: booking.bookingDate.toDateString(),
        time: bookingTime,
        guests: numberOfGuests,
        cuisine: booking.cuisinePreference
      },
      emailReceiptSent: !!(email && notificationResult?.email?.success),
      emailReceiptError: notificationResult?.email?.success === false ? notificationResult.email.error : undefined
    };

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      booking,
      voiceResponse
    });
  } catch (error) {
    console.error('Booking error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get all bookings
router.get('/bookings', async (req, res) => {
  try {
    const bookings = await Booking.find().sort({ createdAt: -1 });
    res.json({
      success: true,
      count: bookings.length,
      bookings
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Export bookings (CSV or JSON) - must be before /:id
router.get('/bookings/export/analytics', async (req, res) => {
  try {
    const bookings = await Booking.find().sort({ createdAt: -1 }).lean();
    const peakByHour = {};
    const cuisineCount = {};
    for (const b of bookings) {
      if (b.status === 'cancelled') continue;
      const hour = (b.bookingTime || '').split(':')[0] || '12';
      peakByHour[hour] = (peakByHour[hour] || 0) + 1;
      const cuisine = b.cuisinePreference || 'Other';
      cuisineCount[cuisine] = (cuisineCount[cuisine] || 0) + 1;
    }
    res.json({
      success: true,
      analytics: { peakByHour, cuisineCount },
      totalBookings: bookings.filter((b) => b.status !== 'cancelled').length
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/bookings/export', async (req, res) => {
  try {
    const format = (req.query.format || 'json').toLowerCase();
    const bookings = await Booking.find().sort({ createdAt: -1 }).lean();
    if (format === 'csv') {
      const headers = ['bookingId', 'customerName', 'numberOfGuests', 'bookingDate', 'bookingTime', 'cuisinePreference', 'seatingPreference', 'status', 'createdAt'];
      const rows = bookings.map((b) => headers.map((h) => (b[h] != null ? String(b[h]) : '')).join(','));
      const csv = [headers.join(','), ...rows].join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=bookings.csv');
      return res.send(csv);
    }
    res.json({ success: true, count: bookings.length, bookings });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get single booking (by MongoDB _id or bookingId)
router.get('/bookings/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let booking = null;
    if (id.length === 24 && /^[a-f0-9]{24}$/i.test(id)) {
      booking = await Booking.findById(id);
    }
    if (!booking) {
      booking = await Booking.findOne({ bookingId: id });
    }
    if (!booking) {
      return res.status(404).json({
        success: false,
        error: 'Booking not found'
      });
    }
    res.json({
      success: true,
      booking
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Delete booking
router.delete('/bookings/:id', async (req, res) => {
  try {
    const booking = await Booking.findOneAndDelete({ bookingId: req.params.id });
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        error: 'Booking not found'
      });
    }

    res.json({
      success: true,
      message: 'Booking cancelled successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get available time slots (calendar integration: 10:00–22:00, 30-min; prevents double-booking by marking taken slots)
router.get('/available-slots', async (req, res) => {
  try {
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ error: 'Date parameter is required (YYYY-MM-DD)' });
    }

    const d = new Date(date + 'T12:00:00');
    if (isNaN(d.getTime())) {
      return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD.' });
    }
    const startOfDay = new Date(d);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(d);
    endOfDay.setHours(23, 59, 59, 999);

    const existingBookings = await Booking.find({
      bookingDate: { $gte: startOfDay, $lt: endOfDay },
      status: { $ne: 'cancelled' }
    });

    const timeSlots = [];
    for (let hour = 10; hour <= 22; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const time = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        const isBooked = existingBookings.some((b) => b.bookingTime === time);
        timeSlots.push({ time, available: !isBooked });
      }
    }

    res.json({
      success: true,
      date: startOfDay.toISOString().slice(0, 10),
      dateLabel: startOfDay.toDateString(),
      timeSlots
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
