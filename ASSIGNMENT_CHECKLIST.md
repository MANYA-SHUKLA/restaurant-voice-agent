# Assignment Checklist: Restaurant Booking Voice Agent

This document maps the assignment evaluation criteria and use-case requirements to the codebase.

---

## Evaluation Criteria → Codebase

### 1. Full-stack development skills (MERN stack)

| Layer | Technology | Where in codebase |
|-------|------------|-------------------|
| **M**ongoDB | Mongoose, Atlas | `backend/models/Booking.js` – schema; `backend/server.js` – connection; `.env` – `MONGODB_URI` |
| **E**xpress | REST API, routes, middleware | `backend/server.js`, `backend/routes/bookingRoutes.js`, `backend/routes/chatRoutes.js`, CORS, Swagger |
| **R**eact | Components, hooks, state | `frontend/src/App.jsx`, `frontend/src/components/VoiceInterface.jsx`, `BookingForm.jsx`, `BookingList.jsx`, Admin |
| **N**ode.js | Runtime, env, services | `backend/server.js`, `backend/services/*.js`, `npm run dev` |

- **CRUD**: Create booking (`POST /api/bookings`), list all (`GET /api/bookings`), get one by id (`GET /api/bookings/:id` – accepts MongoDB `_id` or `bookingId`), delete (`DELETE /api/bookings/:id`). Weather: `GET /api/weather?date=YYYY-MM-DD&location=...` returns real forecast and seating suggestion.
- **Real integration**: Frontend uses proxy/API base to hit backend; backend reads/writes MongoDB (no mocks for core flow).

### 2. Ability to integrate third-party APIs

| API | Purpose | Where |
|-----|---------|--------|
| **OpenWeatherMap** | Weather for booking date; indoor/outdoor suggestion | `backend/services/weatherService.js` – `getWeatherForDate()`, `buildSuggestion()`; used in `bookingRoutes.js` on create and by `GET /api/weather` for voice |
| **OpenAI (optional)** | NLP: intent + booking extraction from voice | `backend/services/openaiService.js` – `chatAndExtract()`; used by `POST /api/chat` |
| **Web Speech API** | Browser speech-to-text and text-to-speech | `frontend/src/services/voiceService.js` – SpeechRecognition, SpeechSynthesis |
| **Nodemailer (optional)** | Email confirmation | `backend/services/notificationService.js`; called after booking save |

- Weather is **required** for the flow (key in `.env`); OpenAI and email are optional with fallbacks.

### 3. Problem-solving and code quality

- **Slot conflict**: `bookingRoutes.js` checks existing bookings for same date/time before save; returns 409 if slot taken.
- **Fallback when OpenAI missing**: `openaiService.js` uses rule-based `fallbackResponse()` so the voice agent works without an API key.
- **Error handling**: Try/catch in routes and services; frontend shows “Something went wrong” / voice error messages; backend returns appropriate status codes (400, 409, 500).
- **Structure**: Separation of routes, services, models; frontend services for API calls (`bookingService`, `chatService`, `voiceService`).
- **Docs**: README with setup and env vars; Swagger at `/api-docs` for API exploration.

### 4. Understanding of voice/conversational AI concepts

- **Intent + slots**: NLP extracts intent (e.g. `book_table`, `greeting`) and slot values (guests, date, time, cuisine, special requests) from free-form speech – `openaiService.chatAndExtract()` and schema in `BOOKING_EXTRACT_SCHEMA` / system prompt.
- **Conversation context**: Chat API receives `conversationHistory`, `bookingDataSoFar`, `availableSlots`, `language` so the agent can ask for the next missing field and confirm.
- **Voice-in, voice-out**: User speaks → Web Speech API (STT) → transcript sent to `/api/chat` → reply + extracted data → reply spoken via SpeechSynthesis (TTS). See `VoiceInterface.jsx` and `voiceService.js`.
- **Confirmation turn**: When all required fields are collected, agent asks “Shall I confirm the booking?”; user says “yes”/“confirm” → `createBooking` → confirmation message (including weather suggestion) spoken.

---

## Use-Case Requirements → Implementation

### 1. Greet the user and understand their booking intent

- **Greeting**: On load and language switch, the agent speaks a greeting and asks for name (e.g. “Hello! I’m your restaurant booking assistant. You can speak in English or Hindi. May I have your name?”).  
  **Code**: `frontend/src/components/VoiceInterface.jsx` – `useEffect` that sets conversation and calls `speak(greeting)`; greeting text for `en` and `hi`.
- **Intent**: Backend infers intent (e.g. `greeting`, `book_table`) and next missing field.  
  **Code**: `backend/services/openaiService.js` – `chatAndExtract()` returns `extracted.intent` and `extracted.nextMissingField`; fallback handles “hello”/“hi”/“namaste” as greeting.

### 2. Collect booking information through voice

| Field | How it’s collected | Where |
|-------|---------------------|--------|
| **Name** | User says name; NLP or fallback extracts `customerName` | `openaiService` – system prompt + extraction; fallback treats non-date/non-number phrase as name when `customerName` missing |
| **Number of guests** | “Table for 2”, “3 guests”, etc. | `openaiService` – prompt + regex in fallback for “guest”/“people” + number |
| **Preferred date and time** | “Tomorrow”, “today”, “7 PM”, “19:00”, “kal”, “7 baje” | `openaiService` – date/time parsing; `parseTimeFromText()`; slots 10:00–22:00, 30-min |
| **Cuisine preference** | Italian, Chinese, Indian, etc. | `openaiService` – prompt and fallback keywords |
| **Special requests** | Birthday, anniversary, dietary | `openaiService` – prompt; fallback asks after cuisine |

- **Slots**: Frontend fetches `GET /api/available-slots?date=...` when date is set; that list is sent in chat context so the agent can suggest only available times.  
  **Code**: `VoiceInterface.jsx` – `fetchSlotsForDate()`, passed into `chatService.chat(..., { availableSlots })`.

### 3. Fetch real-time weather for the booking date and suggest indoor/outdoor seating

- **When user provides date (voice)**: Frontend calls `GET /api/weather?date=...&location=...` (backend uses `weatherService.getWeatherForDate()` – real OpenWeatherMap data). The returned `suggestion` is appended to the agent’s spoken reply, e.g. “On [date], The weather looks great! Would you prefer outdoor seating?”  
  **Code**: `frontend/src/services/bookingService.js` – `getWeather(date, location)`; `VoiceInterface.jsx` – after chat reply, if `next.bookingDate` is set, fetches weather and speaks `reply + date + suggestion`.
- **When booking is created**: Backend fetches weather before save and includes it in the confirmation.  
  **Code**: `backend/routes/bookingRoutes.js` – `weatherService.getWeatherForDate(bookingDate, location)` before creating the booking.
- **Weather service**: Uses OpenWeatherMap 5-day forecast for the booking date when within range; otherwise current weather.  
  **Code**: `backend/services/weatherService.js` – `getWeatherForDate()`, `getForecastByCity()`, `buildSuggestion()`.
- **Indoor/outdoor suggestion**: `buildSuggestion()` returns short text (e.g. “It might rain. I’d recommend our cozy indoor area.” / “The weather looks great! Would you prefer outdoor seating?”).  
  **Code**: `weatherService.js` – `buildSuggestion(condition, temp)`; result stored in `booking.weatherInfo.suggestion` and in `voiceResponse.weatherSuggestion` and `voiceResponse.message`.

- **Spoken to user**: (1) When date is provided mid-conversation, agent speaks reply + weather suggestion from `GET /api/weather`. (2) Confirmation message after “yes” includes weather: `voiceResponse.message = "Booking confirmed for ${customerName}! ${weatherInfo.suggestion}"`.  
  **Code**: `VoiceInterface.jsx` (reply + weather); `bookingRoutes.js`; frontend speaks `response.voiceResponse?.message` after `createBooking`.

### 4. Confirm booking details via voice

- **Summary turn**: When required fields (name, guests, date, time) are present and NLP says `nextMissingField === 'none'` or `intent === 'confirm'`, the agent speaks a summary (e.g. “So that’s John, Sat, 1 Feb at 19:00, 2 guests. Shall I confirm the booking?”).  
  **Code**: `VoiceInterface.jsx` – `readyToConfirm` / `confirmMsg` / `setPendingConfirm(true)`.
- **Confirmation turn**: User says “yes”, “confirm”, “book”, “haan”, etc. → frontend calls `bookingService.createBooking(payload)` → backend creates booking and returns `voiceResponse`.  
  **Code**: `VoiceInterface.jsx` – `pendingConfirm` branch with confirmation regex; `createBooking`; then `speak(msg)` with `response.voiceResponse?.message` (includes weather suggestion).

### 5. Store booking in a database

- **Model**: `backend/models/Booking.js` – Mongoose schema with bookingId, customerName, numberOfGuests, bookingDate, bookingTime, cuisinePreference, specialRequests, seatingPreference, weatherInfo, status, timestamps (createdAt/updatedAt), etc.
- **Save**: `bookingRoutes.js` – after slot check and weather fetch, `new Booking({...})` and `await booking.save()`.
- **MongoDB**: Connection in `server.js`; `MONGODB_URI` in `.env`. List: `Booking.find()`; get one: `GET /api/bookings/:id` uses `Booking.findById(id)` or `Booking.findOne({ bookingId: id })`; delete: `Booking.findOneAndDelete({ bookingId: id })`.

---

## Quick verification

1. **Voice flow**: Open Voice tab → Start Speaking → say name, guests, date, time, cuisine/special requests → hear summary → say “yes” → hear “Booking confirmed for …! [weather suggestion]”.
2. **Weather**: Say a date in the voice flow → agent speaks reply + weather suggestion (from `GET /api/weather`). Create a booking (voice or form); response includes `voiceResponse.weatherSuggestion`; confirmation message includes it; booking in DB has `weatherInfo.suggestion`.
3. **Database**: Check MongoDB (or list bookings in UI); each booking has the above fields and `weatherInfo`.
4. **APIs**: Backend `.env`: `MONGODB_URI`, `OPENWEATHER_API_KEY` (required); `OPENAI_API_KEY` optional (rule-based fallback used if missing).
