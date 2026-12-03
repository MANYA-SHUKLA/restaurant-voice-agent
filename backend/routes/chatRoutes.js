const express = require('express');
const router = express.Router();
const openaiService = require('../services/openaiService');

/**
 * POST /api/chat
 * Body: { message, conversationHistory, bookingDataSoFar, availableSlots, language }
 * Returns: { reply, extracted }
 */
router.post('/chat', async (req, res) => {
  try {
    const { message, conversationHistory = [], bookingDataSoFar = {}, availableSlots = [], language = 'en' } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'message is required' });
    }
    const { reply, extracted } = await openaiService.chatAndExtract(message.trim(), {
      conversationHistory,
      bookingDataSoFar,
      availableSlots,
      language
    });
    res.json({ success: true, reply, extracted });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
