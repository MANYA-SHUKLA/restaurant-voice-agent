import React, { useState, useEffect, useRef } from 'react';
import './App.css';
import VoiceService from './services/voiceService';
import bookingService from './services/bookingService';
import VoiceInterface from './components/VoiceInterface';
import BookingForm from './components/BookingForm';
import BookingList from './components/BookingList';
import AdminDashboard from './components/AdminDashboard';

function App() {
  const [voiceService, setVoiceService] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('voice');
  const [health, setHealth] = useState({ status: 'unknown', database: 'unknown' });

  useEffect(() => {
    const vs = new VoiceService();
    setVoiceService(vs);
    fetchBookings();
    return () => {
      if (vs) vs.stopListening();
    };
  }, []);

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const data = await bookingService.getHealthStatus();
        setHealth({ status: data.status || 'unknown', database: data.database || 'unknown' });
      } catch {
        setHealth({ status: 'ERROR', database: 'Disconnected' });
      }
    };
    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const response = await bookingService.getAllBookings();
      setBookings(response.bookings || []);
      setError(null);
    } catch (err) {
      setError('Failed to load bookings');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleBookingCreated = (newBooking) => {
    setBookings([newBooking, ...bookings]);
    fetchBookings(); // Refresh list
  };

  const handleBookingCancelled = (bookingId) => {
    setBookings(bookings.filter(booking => booking.bookingId !== bookingId));
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'voice':
        return voiceService ? (
          <VoiceInterface 
            voiceService={voiceService} 
            onBookingCreated={handleBookingCreated}
          />
        ) : (
          <div className="error-message">
            Voice service not available. Please use Chrome or Edge browser.
          </div>
        );
      
      case 'manual':
        return (
          <BookingForm 
            onBookingCreated={handleBookingCreated}
          />
        );
      
      case 'bookings':
        return (
          <BookingList 
            bookings={bookings}
            loading={loading}
            error={error}
            onRefresh={fetchBookings}
            onBookingCancelled={handleBookingCancelled}
          />
        );

      case 'admin':
        return (
          <AdminDashboard 
            bookings={bookings}
            onRefresh={fetchBookings}
          />
        );
      
      default:
        return null;
    }
  };

  return (
    <div className="app-wrapper">
      <div className="hero-bg" aria-hidden="true" />
      <div className="app-container">
        <header className="app-header">
          <h1>Restaurant Booking Voice Agent</h1>
          <p className="subtitle">Book tables with natural voice in English</p>
        </header>

      <nav className="tabs">
        <button 
          className={`tab ${activeTab === 'voice' ? 'active' : ''}`}
          onClick={() => setActiveTab('voice')}
        >
          🎤 Voice Booking
        </button>
        <button 
          className={`tab ${activeTab === 'manual' ? 'active' : ''}`}
          onClick={() => setActiveTab('manual')}
        >
          ✍️ Manual Booking
        </button>
        <button 
          className={`tab ${activeTab === 'bookings' ? 'active' : ''}`}
          onClick={() => setActiveTab('bookings')}
        >
          📋 View Bookings
        </button>
        <button 
          className={`tab ${activeTab === 'admin' ? 'active' : ''}`}
          onClick={() => setActiveTab('admin')}
        >
          📊 Admin
        </button>
      </nav>

      <main className="main-content">
        {renderContent()}
      </main>

      <footer className="app-footer">
        <p>Vaiu AI Software Developer Internship Assignment</p>
        <div className="status-indicators">
          <div className="status-item">
            <span className="status-label">Backend:</span>
            <span className={`status-value ${health.status === 'OK' ? 'connected' : 'disconnected'}`}>
              ● {health.status === 'OK' ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <div className="status-item">
            <span className="status-label">Database:</span>
            <span className={`status-value ${health.database === 'Connected' ? 'connected' : 'disconnected'}`}>
              ● {health.database}
            </span>
          </div>
          <div className="status-item">
            <span className="status-label">Voice:</span>
            <span className={`status-value ${voiceService?.isSupported() ? 'connected' : 'disconnected'}`}>
              ● {voiceService?.isSupported() ? 'Supported' : 'Not Supported'}
            </span>
          </div>
        </div>
        <div className="signature">
          <p className="made-with-love">
            Made with <span className="heart">❤️</span> by 
            <span className="name"> Manya Shukla</span> • 
            <span className="year"> 2026</span>
          </p>
        </div>
      </footer>
      </div>
    </div>
  );
}

export default App;
