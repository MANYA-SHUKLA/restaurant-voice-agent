import axios from 'axios';
import { API_BASE } from '../config';

const API_BASE_URL = `${API_BASE}/api`;

/**
 * Send user message to NLP agent and get reply + extracted booking data.
 * @param {string} message - User transcript
 * @param {object} context - { conversationHistory, bookingDataSoFar, availableSlots, language }
 */
export async function chat(message, context = {}) {
  const response = await axios.post(`${API_BASE_URL}/chat`, {
    message,
    ...context
  });
  return response.data;
}

export default { chat };
