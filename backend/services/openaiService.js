/**
 * OpenAI service for NLP: conversation and booking intent extraction.
 * English only.
 */
const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || ''
});

const BOOKING_EXTRACT_SCHEMA = {
  customerName: 'string or null',
  numberOfGuests: 'number or null',
  bookingDate: 'YYYY-MM-DD or null',
  bookingTime: 'HH:MM in 24h or null',
  cuisinePreference: 'Italian|Chinese|Indian|Mexican|American|Japanese|Other or null',
  specialRequests: 'string or null',
  seatingPreference: 'indoor|outdoor|any or null',
  phoneNumber: 'string or null',
  email: 'string or null',
  intent: 'book_table|greeting|provide_info|confirm|cancel|unknown',
  nextMissingField: 'customerName|numberOfGuests|bookingDate|bookingTime|cuisinePreference|specialRequests|none'
};

const SYSTEM_PROMPT = `You are a friendly restaurant booking voice agent. English only.

NATURAL LANGUAGE UNDERSTANDING - Handle these variations correctly:
- Booking intent: "I want to book a table", "I'd like to reserve", "Can I book?", "Table please" → intent: book_table; ask for the next missing field (e.g. name or number of guests).
- Combined intent + slots: "Table for 2" or "Table for 4" → extract numberOfGuests (2 or 4), reply asking for date or name. "I want to book a table for 3 tomorrow" → extract numberOfGuests: 3, bookingDate: tomorrow, ask for time.
- Guests: "2 people", "three guests", "table for 5" → extract numberOfGuests.
- Dates: "today", "tomorrow", day names → extract bookingDate as YYYY-MM-DD.
- Times: "7 PM", "19:00" → extract bookingTime in HH:MM (24h). Slots: 10:00–22:00, 30-min intervals.
- Cuisine: "Italian", "Chinese", "Indian", etc. → extract cuisinePreference.
- Names: Any short phrase that is clearly a name when you don't have customerName yet → extract customerName.

Respond in English only. Keep responses short and voice-friendly (1-2 sentences).
Always return valid JSON only, no markdown. Use the exact format: REPLY: <text> then JSON: { ... }.`;

/**
 * Chat with the agent and get response + extracted booking data.
 * @param {string} userMessage - User transcript
 * @param {object} context - { conversationHistory[], bookingDataSoFar, availableSlots[], language }
 * @returns {Promise<{ reply: string, extracted: object }>}
 */
async function chatAndExtract(userMessage, context = {}) {
  if (!process.env.OPENAI_API_KEY) {
    return fallbackResponse(userMessage, context);
  }

  const { conversationHistory = [], bookingDataSoFar = {}, availableSlots = [] } = context;
  const langHint = 'Respond in English only.';

  const userBlock = conversationHistory
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n');
  const currentContext = [
    'Current booking data collected so far:',
    JSON.stringify(bookingDataSoFar, null, 0),
    availableSlots.length ? `Available time slots for selected date: ${availableSlots.filter((s) => s.available).map((s) => s.time).join(', ')}` : '',
    'User message: ' + userMessage
  ].filter(Boolean).join('\n');

  const prompt = `${currentContext}\n\n${langHint}\nRespond with a short, natural reply (1-2 sentences) AND a JSON object with extracted/updated booking fields. Use this exact format:\nREPLY: <your reply text>\nJSON: {"customerName":null,"numberOfGuests":null,"bookingDate":null,"bookingTime":null,"cuisinePreference":null,"specialRequests":null,"seatingPreference":null,"phoneNumber":null,"email":null,"intent":"book_table|greeting|provide_info|confirm|cancel|unknown","nextMissingField":"..."}`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        ...conversationHistory.slice(-10).map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: m.content
        })),
        { role: 'user', content: prompt }
      ],
      temperature: 0.3,
      max_tokens: 400
    });

    const content = completion.choices[0]?.message?.content?.trim() || '';
    const replyMatch = content.match(/REPLY:\s*(.+?)(?=\n|JSON:|$)/is);
    const jsonMatch = content.match(/JSON:\s*(\{[\s\S]*?\})/);
    let reply = (replyMatch && replyMatch[1].trim()) || 'Could you repeat that, please?';
    let extracted = { intent: 'unknown', nextMissingField: 'none' };

    if (jsonMatch) {
      try {
        extracted = { ...extracted, ...JSON.parse(jsonMatch[1]) };
      } catch (_) {}
    }

    return { reply, extracted };
  } catch (err) {
    console.error('OpenAI chat error:', err.message);
    return fallbackResponse(userMessage, context);
  }
}

function parseTimeFromText(text) {
  const lower = (text || '').toLowerCase();
  const match = lower.match(/(\d{1,2})\s*(?::|\.)?\s*(\d{0,2})?\s*(am|pm|o\'clock)?/i);
  if (!match) return null;
  let h = parseInt(match[1], 10);
  let m = match[2] ? parseInt(match[2], 10) : 0;
  const period = (match[3] || '').toLowerCase();
  if (period === 'pm' && h < 12) h += 12;
  if (period === 'am' && h === 12) h = 0;
  if (period === "o'clock" && h <= 12 && h >= 1) h = h === 12 ? 12 : h + 12;
  h = Math.max(10, Math.min(22, h));
  m = m >= 30 ? 30 : 0;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

function fallbackResponse(userMessage, context) {
  const lower = (userMessage || '').toLowerCase();
  const { bookingDataSoFar = {} } = context;
  let reply = "I'd be happy to help you book a table. How many guests will be dining?";
  const extracted = { intent: 'book_table', nextMissingField: 'numberOfGuests' };

  if (!bookingDataSoFar.customerName && userMessage && userMessage.trim().length >= 2 && !/\d+/.test(userMessage.trim()) &&
      !lower.includes('tomorrow') && !lower.includes('today') &&
      !/^\d{1,2}\s*(:|\.|am|pm)/i.test(lower)) {
    extracted.customerName = userMessage.trim();
    extracted.nextMissingField = 'numberOfGuests';
    reply = `Nice to meet you, ${extracted.customerName}. How many guests will be dining?`;
  } else if (/\d+/.test(lower) && (lower.includes('guest') || lower.includes('people') || lower.includes('person'))) {
    const n = lower.match(/\d+/)[0];
    reply = `Great, ${n} guests. What date would you like to book for?`;
    extracted.numberOfGuests = parseInt(n, 10);
    extracted.nextMissingField = 'bookingDate';
  } else if (lower.includes('tomorrow')) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    extracted.bookingDate = d.toISOString().split('T')[0];
    reply = 'What time would you prefer? We have slots from 10 AM to 10 PM.';
    extracted.nextMissingField = 'bookingTime';
  } else if (lower.includes('today')) {
    extracted.bookingDate = new Date().toISOString().split('T')[0];
    reply = 'What time would you prefer?';
    extracted.nextMissingField = 'bookingTime';
  } else if (/\d{1,2}\s*(:|\.)?\s*\d{0,2}\s*(am|pm)?/i.test(lower)) {
    const t = parseTimeFromText(lower);
    if (t) {
      extracted.bookingTime = t;
      reply = 'Any cuisine preference? We have Italian, Chinese, Indian, Mexican, American, Japanese.';
      extracted.nextMissingField = 'cuisinePreference';
    } else {
      reply = 'We have slots every 30 minutes from 10:00 to 22:00. Which time works for you?';
    }
  } else if (/italian|chinese|indian|mexican|american|japanese/i.test(lower)) {
    const cuisines = ['Italian', 'Chinese', 'Indian', 'Mexican', 'American', 'Japanese'];
    const found = cuisines.find((c) => lower.includes(c.toLowerCase()));
    if (found) extracted.cuisinePreference = found;
    reply = 'Any special requests—birthday, anniversary, dietary restrictions?';
    extracted.nextMissingField = 'specialRequests';
  } else if (lower.includes('hello') || lower.includes('hi')) {
    reply = "Hello! I can help you book a table. How many guests will be joining?";
    extracted.intent = 'greeting';
  } else if (/table for \d+|^\d+\s*(guest|people|person)/i.test(lower) || (/\d+/.test(lower) && lower.includes('for') && (lower.includes('table') || lower.includes('people') || lower.includes('guest')))) {
    const nMatch = lower.match(/\d+/);
    if (nMatch) {
      const n = parseInt(nMatch[0], 10);
      if (n >= 1 && n <= 20) {
        extracted.numberOfGuests = n;
        extracted.nextMissingField = 'bookingDate';
        reply = `Great, table for ${n}. What date would you like to book for?`;
      }
    }
  } else if (/want to book|like to book|book a table|reserve a table|table please|reservation/i.test(lower) ||
      (lower.includes('book') && (lower.includes('table') || lower.includes('reservation')))) {
    reply = "I'd be happy to help you book a table. May I have your name?";
    extracted.intent = 'book_table';
    extracted.nextMissingField = bookingDataSoFar.customerName ? 'numberOfGuests' : 'customerName';
  }

  return { reply, extracted };
}

module.exports = {
  chatAndExtract,
  BOOKING_EXTRACT_SCHEMA,
  parseTimeFromText
};
