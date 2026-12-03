import React, { useState } from 'react';
import bookingService from '../services/bookingService';
import './BookingForm.css';

const BookingForm = ({ onBookingCreated }) => {
  const [formData, setFormData] = useState({
    customerName: '',
    numberOfGuests: 2,
    bookingDate: new Date().toISOString().split('T')[0],
    bookingTime: '19:00',
    cuisinePreference: 'Italian',
    specialRequests: '',
    seatingPreference: 'any',
    phoneNumber: '',
    email: '',
    location: 'New York'
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [showSlots, setShowSlots] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Fetch available slots when date changes
    if (name === 'bookingDate') {
      fetchAvailableSlots(value);
    }
  };

  const fetchAvailableSlots = async (date) => {
    try {
      const response = await bookingService.getAvailableSlots(date);
      setAvailableSlots(response.timeSlots || []);
      setShowSlots(true);
    } catch (err) {
      console.error('Error fetching slots:', err);
    }
  };

  const handleSlotSelect = (time) => {
    setFormData(prev => ({ ...prev, bookingTime: time }));
    setShowSlots(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await bookingService.createBooking(formData);
      
        if (response.success) {
          setSuccess(
            response.voiceResponse?.emailReceiptSent
              ? 'Booking created successfully! A receipt has been sent to your email.'
              : 'Booking created successfully!'
          );
          setFormData({
          customerName: '',
          numberOfGuests: 2,
          bookingDate: new Date().toISOString().split('T')[0],
          bookingTime: '19:00',
          cuisinePreference: 'Italian',
          specialRequests: '',
          seatingPreference: 'any',
          phoneNumber: '',
          email: '',
          location: 'New York'
        });
        
        if (onBookingCreated) {
          onBookingCreated(response.booking);
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create booking');
    } finally {
      setLoading(false);
    }
  };

  const cuisines = ['Italian', 'Chinese', 'Indian', 'Mexican', 'American', 'Japanese', 'Other'];
  const timeSlots = [
    '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
    '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
    '16:00', '16:30', '17:00', '17:30', '18:00', '18:30',
    '19:00', '19:30', '20:00', '20:30', '21:00', '21:30'
  ];

  return (
    <div className="booking-form-container">
      <div className="form-header">
        <h2>📝 Manual Booking</h2>
        <p className="form-subtitle">Fill in details to book a table</p>
      </div>

      {error && (
        <div className="error-message">
          ⚠️ {error}
        </div>
      )}

      {success && (
        <div className="success-message">
          ✅ {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="booking-form">
        <div className="form-grid">
          {/* Personal Information */}
          <div className="form-section">
            <h3 className="section-title">
              <span className="section-icon">👤</span>
              Personal Information
            </h3>
            
            <div className="form-group">
              <label htmlFor="customerName">
                <span className="label-icon">📛</span>
                Full Name *
              </label>
              <input
                type="text"
                id="customerName"
                name="customerName"
                value={formData.customerName}
                onChange={handleChange}
                required
                placeholder="Enter your full name"
                className="form-input"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="phoneNumber">
                  <span className="label-icon">📱</span>
                  Phone Number
                </label>
                <input
                  type="tel"
                  id="phoneNumber"
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  placeholder="+1 234 567 8900"
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label htmlFor="email">
                  <span className="label-icon">✉️</span>
                  Email Address
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="your@email.com"
                  className="form-input"
                />
              </div>
            </div>
          </div>

          {/* Booking Details */}
          <div className="form-section">
            <h3 className="section-title">
              <span className="section-icon">📅</span>
              Booking Details
            </h3>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="numberOfGuests">
                  <span className="label-icon">👥</span>
                  Number of Guests *
                </label>
                <select
                  id="numberOfGuests"
                  name="numberOfGuests"
                  value={formData.numberOfGuests}
                  onChange={handleChange}
                  required
                  className="form-select"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => (
                    <option key={num} value={num}>{num} {num === 1 ? 'Guest' : 'Guests'}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="bookingDate">
                  <span className="label-icon">📆</span>
                  Booking Date *
                </label>
                <input
                  type="date"
                  id="bookingDate"
                  name="bookingDate"
                  value={formData.bookingDate}
                  onChange={handleChange}
                  required
                  min={new Date().toISOString().split('T')[0]}
                  className="form-input"
                />
              </div>
            </div>

            <div className="form-group calendar-section">
              <h3 className="section-title">
                <span className="section-icon">📅</span>
                Calendar & availability
              </h3>
              <p className="section-hint">Available time slots (10:00–22:00). Booked slots are blocked to prevent double bookings.</p>
              <label htmlFor="bookingTime">
                <span className="label-icon">⏰</span>
                Booking Time *
              </label>
              <div className="time-selector">
                <select
                  id="bookingTime"
                  name="bookingTime"
                  value={formData.bookingTime}
                  onChange={handleChange}
                  required
                  className="form-select"
                >
                  {timeSlots.map(time => (
                    <option key={time} value={time}>{time}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="show-slots-btn"
                  onClick={() => fetchAvailableSlots(formData.bookingDate)}
                >
                  Show available slots
                </button>
              </div>
            </div>

            {showSlots && availableSlots.length > 0 && (
              <div className="available-slots">
                <h4>Available time slots for {formData.bookingDate}</h4>
                <div className="slot-grid">
                  {availableSlots.map(slot => (
                    <button
                      type="button"
                      key={slot.time}
                      className={`slot-btn ${slot.available ? 'available' : 'booked'} ${formData.bookingTime === slot.time ? 'selected' : ''}`}
                      onClick={() => slot.available && handleSlotSelect(slot.time)}
                      disabled={!slot.available}
                      title={slot.available ? 'Available' : 'Already booked'}
                    >
                      {slot.time}
                      {slot.available ? ' ✓' : ' ✗'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Preferences */}
          <div className="form-section">
            <h3 className="section-title">
              <span className="section-icon">⭐</span>
              Preferences
            </h3>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="cuisinePreference">
                  <span className="label-icon">🍽️</span>
                  Cuisine Preference
                </label>
                <div className="cuisine-grid">
                  {cuisines.map(cuisine => (
                    <label key={cuisine} className="cuisine-option">
                      <input
                        type="radio"
                        name="cuisinePreference"
                        value={cuisine}
                        checked={formData.cuisinePreference === cuisine}
                        onChange={handleChange}
                        className="radio-input"
                      />
                      <span className="radio-label">{cuisine}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="seatingPreference">
                  <span className="label-icon">🌳</span>
                  Seating Preference
                </label>
                <div className="seating-options">
                  {['indoor', 'outdoor', 'any'].map(option => (
                    <label key={option} className="seating-option">
                      <input
                        type="radio"
                        name="seatingPreference"
                        value={option}
                        checked={formData.seatingPreference === option}
                        onChange={handleChange}
                        className="radio-input"
                      />
                      <span className="radio-label">
                        {option === 'indoor' && '🏠 Indoor'}
                        {option === 'outdoor' && '🌿 Outdoor'}
                        {option === 'any' && '🤷 Any'}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="specialRequests">
                <span className="label-icon">📝</span>
                Special Requests
              </label>
              <textarea
                id="specialRequests"
                name="specialRequests"
                value={formData.specialRequests}
                onChange={handleChange}
                placeholder="Any dietary restrictions, birthday celebrations, window seat preference, etc."
                rows="3"
                className="form-textarea"
              />
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button
            type="submit"
            disabled={loading}
            className="submit-btn"
          >
            {loading ? (
              <>
                <span className="button-spinner"></span>
                Processing...
              </>
            ) : (
              <>
                <span className="button-icon">✅</span>
                Confirm Booking
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default BookingForm;
