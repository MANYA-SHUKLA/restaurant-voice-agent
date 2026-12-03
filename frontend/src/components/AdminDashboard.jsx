import React, { useState, useEffect } from 'react';
import bookingService from '../services/bookingService';
import './AdminDashboard.css';

const AdminDashboard = ({ bookings, onRefresh }) => {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchAnalytics() {
      try {
        const data = await bookingService.getAnalytics();
        if (!cancelled) setAnalytics(data);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchAnalytics();
    return () => { cancelled = true; };
  }, [bookings]);

  const handleExport = async (format) => {
    setExporting(true);
    try {
      const res = await bookingService.exportBookings(format);
      if (format === 'csv' && res.data instanceof Blob) {
        const url = window.URL.createObjectURL(res.data);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bookings-report.csv';
        a.click();
        window.URL.revokeObjectURL(url);
      } else if (format === 'json' && res.data) {
        const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bookings-report.json';
        a.click();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setExporting(false);
    }
  };

  const formatDate = (d) => {
    if (!d) return '—';
    const date = typeof d === 'string' ? new Date(d) : d;
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };

  const peakByHour = analytics?.analytics?.peakByHour || {};
  const cuisineCount = analytics?.analytics?.cuisineCount || {};
  const totalBookings = analytics?.totalBookings ?? 0;
  const maxPeak = Math.max(0, ...Object.values(peakByHour));
  const maxCuisine = Math.max(0, ...Object.values(cuisineCount));

  const hours = Array.from({ length: 13 }, (_, i) => (i + 10).toString().padStart(2, '0'));
  const cuisines = ['Italian', 'Chinese', 'Indian', 'Mexican', 'American', 'Japanese', 'Other'];

  if (loading) {
    return (
      <div className="admin-dashboard loading">
        <div className="spinner" />
        <p>Loading analytics...</p>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      <div className="admin-header">
        <h2>📊 Admin Dashboard</h2>
        <p className="admin-subtitle">Analytics and reports</p>
      </div>

      <div className="admin-actions">
        <button type="button" className="refresh-btn" onClick={onRefresh}>
          🔄 Refresh
        </button>
        <div className="export-buttons">
          <button
            type="button"
            className="export-btn"
            onClick={() => handleExport('csv')}
            disabled={exporting}
          >
            {exporting ? 'Exporting...' : '📥 Export CSV'}
          </button>
          <button
            type="button"
            className="export-btn"
            onClick={() => handleExport('json')}
            disabled={exporting}
          >
            {exporting ? 'Exporting...' : '📥 Export JSON'}
          </button>
        </div>
      </div>

      <div className="admin-bookings-section">
        <h3>📋 All Bookings</h3>
        <div className="admin-bookings-table-wrap">
          <table className="admin-bookings-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Date</th>
                <th>Time</th>
                <th>Guests</th>
                <th>Cuisine</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings && bookings.length > 0 ? (
                bookings.map((b) => (
                  <tr key={b.bookingId || b._id}>
                    <td>{b.customerName || '—'}</td>
                    <td>{formatDate(b.bookingDate)}</td>
                    <td>{b.bookingTime || '—'}</td>
                    <td>{b.numberOfGuests ?? '—'}</td>
                    <td>{b.cuisinePreference || 'Other'}</td>
                    <td>
                      <span className={`status-badge status-${(b.status || 'confirmed').toLowerCase()}`}>
                        {b.status || 'confirmed'}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="admin-bookings-empty">No bookings yet</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="analytics-grid">
        <div className="analytics-card total">
          <div className="card-icon">📋</div>
          <div className="card-value">{totalBookings}</div>
          <div className="card-label">Total Confirmed Bookings</div>
        </div>

        <div className="analytics-card">
          <h3>Peak Hours (by booking time)</h3>
          <div className="bar-chart">
            {hours.map((hour) => {
              const count = peakByHour[hour] || 0;
              const pct = maxPeak ? (count / maxPeak) * 100 : 0;
              const label = parseInt(hour, 10) <= 12 ? `${hour}:00` : `${parseInt(hour, 10) - 12}:00 PM`;
              return (
                <div key={hour} className="bar-row">
                  <span className="bar-label">{label}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="bar-value">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="analytics-card">
          <h3>Popular Cuisines</h3>
          <div className="bar-chart">
            {cuisines.map((name) => {
              const count = cuisineCount[name] || 0;
              const pct = maxCuisine ? (count / maxCuisine) * 100 : 0;
              return (
                <div key={name} className="bar-row">
                  <span className="bar-label">{name}</span>
                  <div className="bar-track">
                    <div className="bar-fill cuisine" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="bar-value">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
