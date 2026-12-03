# Restaurant Booking Voice Agent

A voice-enabled AI agent for booking restaurant tables via natural conversation (English and Hindi). **Real frontend → backend → MongoDB** integration. Uses **free tiers** where possible: Web Speech API (browser), OpenWeatherMap free tier, MongoDB Atlas free tier; optional OpenAI/SMTP.

## Features

- **Voice interaction**: Speech-to-text and text-to-speech (Web Speech API)
- **NLP**: OpenAI GPT for intent and booking extraction; handles "table for 2", "tomorrow at 7", cuisine, etc.
- **Multi-language**: English and Hindi (हिंदी) with code-switching
- **Weather**: OpenWeatherMap forecast for booking date; indoor/outdoor seating suggestions
- **Calendar**: Available time slots (10:00–22:00, 30-min); prevents double booking
- **Email**: Nodemailer email on booking confirmation (optional)
- **Admin dashboard**: Analytics (peak hours, popular cuisines), export CSV

## Tech Stack

- **Frontend**: React, Vite, Web Speech API, Axios
- **Backend**: Node.js, Express, MongoDB (Mongoose)
- **APIs**: OpenWeatherMap, OpenAI (optional), Nodemailer (optional)

## Setup

### Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your keys (see below)
npm install
npm run dev
```

Runs at `http://localhost:5001`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Runs at `http://localhost:3000`. Vite proxies `/api` and `/health` to the backend, so all requests hit the **real backend** and **real database**. Footer shows live **Backend**, **Database**, and **Voice** status.

**Production:** set `VITE_API_URL=http://your-backend-url` (e.g. `http://localhost:5001`) so the frontend talks to the real backend when not using the dev proxy.

### Environment variables (backend `.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | Yes | Server port (e.g. 5001) |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `OPENWEATHER_API_KEY` | Yes | [OpenWeatherMap](https://openweathermap.org/api) key |
| `OPENAI_API_KEY` | No | OpenAI API key for NLP; if missing, rule-based fallback is used |
| `SMTP_HOST` | No | SMTP host (e.g. smtp.gmail.com) |
| `SMTP_PORT` | No | 587 |
| `SMTP_USER` / `SMTP_PASS` | No | Email credentials for Nodemailer |
| `SMTP_FROM` | No | From address |

**Free setup:** Only `PORT`, `MONGODB_URI`, and `OPENWEATHER_API_KEY` are required. Voice uses Web Speech API (free). Without OpenAI/SMTP, the app still works: rule-based NLP fallback and no email.

## API & Swagger

**Interactive docs:** [http://localhost:5001/api-docs](http://localhost:5001/api-docs) (or `/api-docs` when using the frontend dev proxy).

- `POST /api/bookings` – Create booking (slot check, weather, optional email)
- `GET /api/bookings` – List bookings
- `GET /api/bookings/:id` – Get one booking
- `DELETE /api/bookings/:id` – Cancel booking
- `GET /api/available-slots?date=YYYY-MM-DD` – Available time slots
- `POST /api/chat` – NLP chat (message + context → reply + extracted booking)
- `GET /api/bookings/export/analytics` – Analytics (peak hours, cuisines)
- `GET /api/bookings/export?format=csv` – Export bookings CSV

## Usage

1. **Voice Booking**: Open Voice tab, choose English or हिंदी, click Start Speaking. Say name, guests, date, time, cuisine, special requests; confirm to book. Weather suggestion is read from the API.
2. **Manual Booking**: Use the form; “Check Availability” shows free slots for the chosen date.
3. **View Bookings**: List, filter, cancel; “Export CSV” downloads all bookings.
4. **Admin**: Peak hours and popular cuisines; “Export CSV” for reports.
