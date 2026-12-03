import axios from 'axios';
import { API_BASE } from '../config';

const API_BASE_URL = `${API_BASE}/api`;

const bookingService = {
  async createBooking(bookingData) {
    const response = await axios.post(`${API_BASE_URL}/bookings`, bookingData);
    return response.data;
  },

  async getAllBookings() {
    const response = await axios.get(`${API_BASE_URL}/bookings`);
    return response.data;
  },

  async getBookingById(bookingId) {
    const response = await axios.get(`${API_BASE_URL}/bookings/${bookingId}`);
    return response.data;
  },

  async cancelBooking(bookingId) {
    const response = await axios.delete(`${API_BASE_URL}/bookings/${bookingId}`);
    return response.data;
  },

  async getAvailableSlots(date) {
    const response = await axios.get(`${API_BASE_URL}/available-slots`, { params: { date } });
    return response.data;
  },

  async getWeather(date, location = 'New York') {
    try {
      const response = await axios.get(`${API_BASE_URL}/weather`, {
        params: { date, location }
      });
      return response.data;
    } catch (err) {
      return null;
    }
  },

  async getAnalytics() {
    const response = await axios.get(`${API_BASE_URL}/bookings/export/analytics`);
    return response.data;
  },

  async exportBookings(format = 'csv') {
    const response = await axios.get(`${API_BASE_URL}/bookings/export`, {
      params: { format },
      responseType: format === 'csv' ? 'blob' : 'json'
    });
    return response;
  },

  async getHealthStatus() {
    try {
      const response = await axios.get(`${API_BASE}/health`);
      return response.data;
    } catch (error) {
      return { status: 'ERROR', database: 'Disconnected' };
    }
  }
};

export default bookingService;
