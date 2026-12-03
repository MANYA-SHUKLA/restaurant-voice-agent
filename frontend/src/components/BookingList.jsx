import React, { useState } from 'react';
import bookingService from '../services/bookingService';
import './BookingList.css';

const BookingList = ({ bookings, loading, error, onRefresh, onBookingCancelled }) => {
  const [cancellingId, setCancellingId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [sortBy, setSortBy] = useState('date');

  const handleExport = async () => {
    try {
      const res = await bookingService.exportBookings('csv');
      if (res.data instanceof Blob) {
        const url = window.URL.createObjectURL(res.data);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bookings.csv';
        a.click();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this booking?')) return;
    
    setCancellingId(bookingId);
    try {
      await bookingService.cancelBooking(bookingId);
      if (onBookingCancelled) {
        onBookingCancelled(bookingId);
      }
    } catch (err) {
      alert('Failed to cancel booking: ' + (err.response?.data?.error || err.message));
    } finally {
      setCancellingId(null);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed': return 'status-confirmed';
      case 'pending': return 'status-pending';
      case 'cancelled': return 'status-cancelled';
      default: return '';
    }
  };

  const getCuisineIcon = (cuisine) => {
    switch (cuisine) {
      case 'Italian': return '🍝';
      case 'Chinese': return '🥡';
      case 'Indian': return '🍛';
      case 'Mexican': return '🌮';
      case 'American': return '🍔';
      case 'Japanese': return '🍣';
      default: return '🍽️';
    }
  };

  const getSeatingIcon = (seating) => {
    switch (seating) {
      case 'indoor': return '🏠';
      case 'outdoor': return '🌿';
      default: return '🤷';
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatTime = (time) => {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const formattedHour = hour % 12 || 12;
    return `${formattedHour}:${minutes} ${ampm}`;
  };

  const filteredBookings = bookings
    .filter(booking => {
      if (filter === 'all') return true;
      return booking.status === filter;
    })
    .sort((a, b) => {
      if (sortBy === 'date') {
        return new Date(b.bookingDate) - new Date(a.bookingDate);
      } else if (sortBy === 'guests') {
        return b.numberOfGuests - a.numberOfGuests;
      }
      return 0;
    });

  const stats = {
    total: bookings.length,
    confirmed: bookings.filter(b => b.status === 'confirmed').length,
    pending: bookings.filter(b => b.status === 'pending').length,
    cancelled: bookings.filter(b => b.status === 'cancelled').length
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading bookings...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-container">
        <div className="error-icon">⚠️</div>
        <h3>Error Loading Bookings</h3>
        <p>{error}</p>
        <button onClick={onRefresh} className="retry-btn">
          🔄 Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="booking-list-container">
      <div className="list-header">
        <h2>📋 All Bookings</h2>
        <p className="list-subtitle">Manage and view all restaurant reservations</p>
      </div>

      {/* Statistics Cards */}
      <div className="stats-grid">
        <div className="stat-card total">
          <div className="stat-icon">📊</div>
          <div className="stat-content">
            <div className="stat-value">{stats.total}</div>
            <div className="stat-label">Total Bookings</div>
          </div>
        </div>
        
        <div className="stat-card confirmed">
          <div className="stat-icon">✅</div>
          <div className="stat-content">
            <div className="stat-value">{stats.confirmed}</div>
            <div className="stat-label">Confirmed</div>
          </div>
        </div>
        
        <div className="stat-card pending">
          <div className="stat-icon">⏳</div>
          <div className="stat-content">
            <div className="stat-value">{stats.pending}</div>
            <div className="stat-label">Pending</div>
          </div>
        </div>
        
        <div className="stat-card cancelled">
          <div className="stat-icon">❌</div>
          <div className="stat-content">
            <div className="stat-value">{stats.cancelled}</div>
            <div className="stat-label">Cancelled</div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="controls">
        <div className="filter-controls">
          <div className="control-group">
            <label>Filter by Status:</label>
            <div className="filter-buttons">
              <button 
                className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
                onClick={() => setFilter('all')}
              >
                All
              </button>
              <button 
                className={`filter-btn ${filter === 'confirmed' ? 'active' : ''}`}
                onClick={() => setFilter('confirmed')}
              >
                ✅ Confirmed
              </button>
              <button 
                className={`filter-btn ${filter === 'pending' ? 'active' : ''}`}
                onClick={() => setFilter('pending')}
              >
                ⏳ Pending
              </button>
              <button 
                className={`filter-btn ${filter === 'cancelled' ? 'active' : ''}`}
                onClick={() => setFilter('cancelled')}
              >
                ❌ Cancelled
              </button>
            </div>
          </div>

          <div className="control-group">
            <label>Sort by:</label>
            <select 
              value={sortBy} 
              onChange={(e) => setSortBy(e.target.value)}
              className="sort-select"
            >
              <option value="date">📅 Date (Newest)</option>
              <option value="guests">👥 Guests (Most)</option>
            </select>
          </div>
        </div>

        <button onClick={onRefresh} className="refresh-btn">
          🔄 Refresh List
        </button>
      </div>

      {/* Bookings Table */}
      {filteredBookings.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📭</div>
          <h3>No Bookings Found</h3>
          <p>No bookings match your current filter criteria.</p>
          {filter !== 'all' && (
            <button 
              className="clear-filter-btn"
              onClick={() => setFilter('all')}
            >
              Clear Filter
            </button>
          )}
        </div>
      ) : (
        <div className="bookings-table">
          <div className="table-header">
            <div className="table-row header-row">
              <div className="table-cell">Booking ID</div>
              <div className="table-cell">Customer</div>
              <div className="table-cell">Date & Time</div>
              <div className="table-cell">Details</div>
              <div className="table-cell">Status</div>
              <div className="table-cell">Actions</div>
            </div>
          </div>

          <div className="table-body">
            {filteredBookings.map((booking) => (
              <div key={booking._id} className="table-row booking-row">
                <div className="table-cell">
                  <div className="booking-id">
                    <span className="id-label">ID:</span>
                    <span className="id-value">{booking.bookingId}</span>
                  </div>
                  <div className="booking-date-sm">
                    {formatDate(booking.bookingDate)} • {formatTime(booking.bookingTime)}
                  </div>
                </div>

                <div className="table-cell">
                  <div className="customer-info">
                    <div className="customer-name">{booking.customerName}</div>
                    <div className="customer-guests">
                      👥 {booking.numberOfGuests} {booking.numberOfGuests === 1 ? 'Guest' : 'Guests'}
                    </div>
                    {booking.phoneNumber && (
                      <div className="customer-phone">📱 {booking.phoneNumber}</div>
                    )}
                  </div>
                </div>

                <div className="table-cell">
                  <div className="datetime-info">
                    <div className="date-display">
                      <span className="date-icon">📅</span>
                      {formatDate(booking.bookingDate)}
                    </div>
                    <div className="time-display">
                      <span className="time-icon">⏰</span>
                      {formatTime(booking.bookingTime)}
                    </div>
                  </div>
                </div>

                <div className="table-cell">
                  <div className="booking-details">
                    <div className="detail-item">
                      <span className="detail-icon">{getCuisineIcon(booking.cuisinePreference)}</span>
                      {booking.cuisinePreference}
                    </div>
                    <div className="detail-item">
                      <span className="detail-icon">{getSeatingIcon(booking.seatingPreference)}</span>
                      {booking.seatingPreference.charAt(0).toUpperCase() + booking.seatingPreference.slice(1)}
                    </div>
                    {booking.weatherInfo?.condition && (
                      <div className="detail-item">
                        <span className="detail-icon">🌤️</span>
                        {booking.weatherInfo.condition}, {booking.weatherInfo.temperature}°C
                      </div>
                    )}
                    {booking.specialRequests && (
                      <div className="detail-item requests">
                        <span className="detail-icon">📝</span>
                        <span className="requests-text" title={booking.specialRequests}>
                          {booking.specialRequests.length > 30 
                            ? booking.specialRequests.substring(0, 30) + '...' 
                            : booking.specialRequests}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="table-cell">
                  <div className={`status-badge ${getStatusColor(booking.status)}`}>
                    {booking.status === 'confirmed' && '✅ Confirmed'}
                    {booking.status === 'pending' && '⏳ Pending'}
                    {booking.status === 'cancelled' && '❌ Cancelled'}
                  </div>
                </div>

                <div className="table-cell">
                  <div className="action-buttons">
                    <button 
                      className="action-btn view-btn"
                      onClick={() => alert(`Booking Details:\n\nID: ${booking.bookingId}\nCustomer: ${booking.customerName}\nDate: ${formatDate(booking.bookingDate)}\nTime: ${formatTime(booking.bookingTime)}\nGuests: ${booking.numberOfGuests}\nCuisine: ${booking.cuisinePreference}\nStatus: ${booking.status}`)}
                    >
                      👁️ View
                    </button>
                    
                    {booking.status !== 'cancelled' && (
                      <button 
                        className="action-btn cancel-btn"
                        onClick={() => handleCancelBooking(booking.bookingId)}
                        disabled={cancellingId === booking.bookingId}
                      >
                        {cancellingId === booking.bookingId ? (
                          <>
                            <span className="button-spinner-small"></span>
                            Cancelling...
                          </>
                        ) : (
                          '❌ Cancel'
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer Summary */}
      <div className="table-footer">
        <div className="footer-summary">
          Showing {filteredBookings.length} of {bookings.length} bookings
          {filter !== 'all' && ` (filtered by ${filter})`}
        </div>
        <div className="footer-actions">
          <button className="export-btn" onClick={handleExport}>
            📥 Export CSV
          </button>
        </div>
      </div>
    </div>
  );
};

export default BookingList;
