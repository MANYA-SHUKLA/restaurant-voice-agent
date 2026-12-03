const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  bookingId: {
    type: String,
    unique: true,
    default: () => Math.random().toString(36).substr(2, 9).toUpperCase()
  },
  customerName: {
    type: String,
    required: [true, 'Customer name is required']
  },
  numberOfGuests: {
    type: Number,
    required: [true, 'Number of guests is required'],
    min: [1, 'At least 1 guest is required']
  },
  bookingDate: {
    type: Date,
    required: [true, 'Booking date is required']
  },
  bookingTime: {
    type: String,
    required: [true, 'Booking time is required']
  },
  cuisinePreference: {
    type: String,
    enum: ['Italian', 'Chinese', 'Indian', 'Mexican', 'American', 'Japanese', 'Other'],
    default: 'Other'
  },
  specialRequests: {
    type: String,
    default: ''
  },
  weatherInfo: {
    condition: String,
    temperature: Number,
    description: String,
    suggestion: String
  },
  seatingPreference: {
    type: String,
    enum: ['indoor', 'outdoor', 'any'],
    default: 'any'
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled'],
    default: 'pending'
  },
  phoneNumber: {
    type: String,
    required: false
  },
  email: {
    type: String,
    required: false
  }
}, {
  timestamps: true
});

// Create index for faster queries
bookingSchema.index({ bookingDate: 1, bookingTime: 1 });

const Booking = mongoose.model('Booking', bookingSchema);

module.exports = Booking;
