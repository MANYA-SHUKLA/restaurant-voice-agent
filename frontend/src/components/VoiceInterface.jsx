import React, { useState, useEffect, useCallback } from 'react';
import './VoiceInterface.css';
import bookingService from '../services/bookingService';
import chatService from '../services/chatService';

const DEFAULT_BOOKING = {
  customerName: '',
  numberOfGuests: 2,
  bookingDate: '',
  bookingTime: '',
  cuisinePreference: 'Other',
  specialRequests: '',
  seatingPreference: 'any',
  phoneNumber: '',
  email: '',
  location: 'New York'
};

const VoiceInterface = ({ voiceService, onBookingCreated }) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [conversation, setConversation] = useState([]);
  const [bookingData, setBookingData] = useState({ ...DEFAULT_BOOKING });
  const [availableSlots, setAvailableSlots] = useState([]);
  const [pendingConfirm, setPendingConfirm] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [voiceError, setVoiceError] = useState(null);

  const addToConversation = useCallback((speaker, message) => {
    setConversation((prev) => [
      ...prev,
      { speaker, message, timestamp: new Date().toLocaleTimeString() }
    ]);
  }, []);

  const speak = useCallback(
    (text) => {
      if (voiceService && text) voiceService.speak(text);
    },
    [voiceService]
  );

  useEffect(() => {
    const greeting = "Hello! I'm your restaurant booking assistant. May I have your name?";
    setConversation([
      { speaker: 'agent', message: greeting, timestamp: new Date().toLocaleTimeString() }
    ]);
    setBookingData({ ...DEFAULT_BOOKING });
    setAvailableSlots([]);
    setPendingConfirm(false);
    speak(greeting);
  }, [speak]);

  const fetchSlotsForDate = useCallback(async (date) => {
    if (!date) return [];
    try {
      const res = await bookingService.getAvailableSlots(date);
      return res.timeSlots || [];
    } catch (err) {
      return [];
    }
  }, []);

  const processUserInput = useCallback(
    async (input) => {
      if (!input || processing) return;
      const trimmed = input.trim();
      if (!trimmed) return;

      addToConversation('user', trimmed);
      setTranscript('');
      setProcessing(true);

      try {
        if (pendingConfirm) {
          const lower = trimmed.toLowerCase();
          const confirmed = /yes|yeah|confirm|book|ok|okay|sure/i.test(lower);
          if (confirmed) {
            const payload = {
              ...bookingData,
              customerName: bookingData.customerName || 'Guest',
              numberOfGuests: bookingData.numberOfGuests || 2,
              bookingDate: bookingData.bookingDate,
              bookingTime: bookingData.bookingTime,
              cuisinePreference: bookingData.cuisinePreference || 'Other',
              specialRequests: bookingData.specialRequests || '',
              seatingPreference: bookingData.seatingPreference || 'any',
              phoneNumber: bookingData.phoneNumber || undefined,
              email: bookingData.email || undefined,
              location: bookingData.location || 'New York'
            };
            const response = await bookingService.createBooking(payload);
            setPendingConfirm(false);
            let msg = response.voiceResponse?.message || 'Booking confirmed!';
            if (response.voiceResponse?.emailReceiptSent) {
              msg += ' A receipt has been sent to your email.';
            }
            addToConversation('agent', msg);
            speak(msg);
            if (onBookingCreated) onBookingCreated(response.booking);
            setBookingData({ ...DEFAULT_BOOKING });
            setAvailableSlots([]);
            setProcessing(false);
            return;
          } else {
            addToConversation('agent', 'No problem. Would you like to change the date or time?');
            speak('No problem. Would you like to change the date or time?');
            setPendingConfirm(false);
            setProcessing(false);
            return;
          }
        }

        const conversationHistory = conversation
          .concat([{ speaker: 'user', message: trimmed }])
          .slice(-12)
          .map((m) => ({ role: m.speaker, content: m.message }));

        let slots = availableSlots;
        const dateToFetch = bookingData.bookingDate;
        if (dateToFetch) {
          slots = await fetchSlotsForDate(dateToFetch);
          setAvailableSlots(slots);
        }

        const data = await chatService.chat(trimmed, {
          conversationHistory,
          bookingDataSoFar: bookingData,
          availableSlots: slots,
          language: 'en'
        });
        const reply = data?.reply ?? 'Could you repeat that, please?';
        const extracted = data?.extracted ?? {};

        const next = { ...bookingData };
        if (extracted.customerName) next.customerName = extracted.customerName;
        if (extracted.numberOfGuests != null) next.numberOfGuests = extracted.numberOfGuests;
        if (extracted.bookingDate) next.bookingDate = extracted.bookingDate;
        if (extracted.bookingTime) next.bookingTime = extracted.bookingTime;
        if (extracted.cuisinePreference) next.cuisinePreference = extracted.cuisinePreference;
        if (extracted.specialRequests != null) next.specialRequests = extracted.specialRequests;
        if (extracted.seatingPreference) next.seatingPreference = extracted.seatingPreference;
        if (extracted.phoneNumber) next.phoneNumber = extracted.phoneNumber;
        if (extracted.email) next.email = extracted.email;

        setBookingData(next);

        const hasRequired =
          next.customerName &&
          next.numberOfGuests &&
          next.bookingDate &&
          next.bookingTime;
        const readyToConfirm =
          hasRequired &&
          (extracted.nextMissingField === 'none' || extracted.intent === 'confirm');

        if (readyToConfirm && hasRequired) {
          const dateStr = new Date(next.bookingDate).toLocaleDateString('en-US', {
            weekday: 'short',
            day: 'numeric',
            month: 'short'
          });
          const confirmMsg = `So that's ${next.customerName}, ${dateStr} at ${next.bookingTime}, ${next.numberOfGuests} guests. Shall I confirm the booking?`;
          addToConversation('agent', confirmMsg);
          speak(confirmMsg);
          setPendingConfirm(true);
        } else {
          let messageToSpeak = reply;
          if (next.bookingDate) {
            const weatherRes = await bookingService.getWeather(next.bookingDate, next.location || 'New York');
            if (weatherRes?.suggestion) {
              const dateLabel = new Date(next.bookingDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
              messageToSpeak = `${reply} On ${dateLabel}, ${weatherRes.suggestion}`;
            }
          }
          addToConversation('agent', messageToSpeak);
          speak(messageToSpeak);
        }
      } catch (err) {
        const msg =
          err.response?.status === 409
            ? "That time slot is already booked. Please choose another time."
            : 'Something went wrong. Please try again.';
        addToConversation('agent', msg);
        speak(msg);
        if (err.response?.status === 409) setPendingConfirm(false);
      } finally {
        setProcessing(false);
      }
    },
    [
      conversation,
      bookingData,
      availableSlots,
      pendingConfirm,
      processing,
      addToConversation,
      speak,
      fetchSlotsForDate,
      onBookingCreated
    ]
  );

  const startListening = () => {
    if (!voiceService || isListening) return;
    setVoiceError(null);
    const success = voiceService.startListening(
      (result) => {
        if (result.final) {
          setTranscript(result.final);
          if (result.final.trim().length >= 2) processUserInput(result.final);
        } else if (result.interim) {
          setTranscript(result.interim);
        }
      },
      () => setIsListening(false),
      (errorCode, event) => {
        const msg =
          errorCode === 'not-allowed'
            ? 'Microphone access denied. Please allow microphone in your browser settings.'
            : errorCode === 'no-speech'
              ? 'No speech detected. Try again.'
              : errorCode === 'not-supported' || errorCode === 'start-failed'
                ? 'Speech recognition could not start. Try Chrome or Edge and allow the microphone.'
                : 'Voice error. Please check microphone and try again.';
        setVoiceError(msg);
      }
    );
    if (success) setIsListening(true);
    else if (!voiceError) setVoiceError('Could not start listening. Check microphone permission.');
  };

  const stopListening = () => {
    if (voiceService) {
      voiceService.stopListening();
      setIsListening(false);
    }
  };

  const resetConversation = () => {
    const greeting = "Hello! I'm your restaurant booking assistant. May I have your name?";
    setConversation([
      { speaker: 'agent', message: greeting, timestamp: new Date().toLocaleTimeString() }
    ]);
    setBookingData({ ...DEFAULT_BOOKING });
    setAvailableSlots([]);
    setPendingConfirm(false);
    setTranscript('');
    speak(greeting);
  };

  const steps = [
    { key: 'customerName', label: 'Name' },
    { key: 'numberOfGuests', label: 'Guests' },
    { key: 'bookingDate', label: 'Date' },
    { key: 'bookingTime', label: 'Time' },
    { key: 'cuisinePreference', label: 'Cuisine' },
    { key: 'specialRequests', label: 'Requests' }
  ];
  const completedSteps = steps.filter((s) => {
    const v = bookingData[s.key];
    return v !== '' && v != null && (s.key !== 'specialRequests' || true);
  }).length;

  return (
    <div className="voice-interface">
      <div className="voice-header">
        <h2>🎤 Voice Booking Assistant</h2>
        <p className="voice-subtitle">Speak naturally in English to book a table</p>
      </div>

      <div className="conversation-container">
        <div className="conversation-timeline">
          {conversation.map((msg, index) => (
            <div key={index} className={`message-bubble ${msg.speaker}`}>
              <div className="message-header">
                <span className="message-sender">
                  {msg.speaker === 'agent' ? '🤖 Assistant' : '👤 You'}
                </span>
                <span className="message-time">{msg.timestamp}</span>
              </div>
              <div className="message-content">{msg.message}</div>
            </div>
          ))}
        </div>

        {voiceError && (
          <div className="voice-error" role="alert">
            {voiceError}
          </div>
        )}
        <div className="current-transcript">
          <div className="transcript-header">
            <span className="transcript-label">Your Speech</span>
            <span className={`listening-indicator ${isListening ? 'listening' : ''}`}>
              ● {isListening ? 'Listening...' : 'Not Listening'}
            </span>
          </div>
          <div className="transcript-text">
            {transcript || (processing ? 'Processing...' : 'Speak to continue...')}
          </div>
        </div>

        <div className="voice-controls">
          <button
            className={`voice-button ${isListening ? 'stop' : 'start'}`}
            onClick={isListening ? stopListening : startListening}
            disabled={processing}
          >
            {isListening ? (
              <>
                <span className="button-icon">⏸️</span>
                Stop Listening
              </>
            ) : (
              <>
                <span className="button-icon">🎤</span>
                Start Speaking
              </>
            )}
          </button>
          <button type="button" className="voice-button reset" onClick={resetConversation}>
            <span className="button-icon">🔄</span>
            Reset
          </button>
        </div>

        <div className="booking-progress">
          <div className="progress-steps">
            {steps.map((step, i) => (
              <div
                key={step.key}
                className={`step ${bookingData[step.key] ? 'completed' : ''} ${i === completedSteps ? 'active' : ''}`}
              >
                <div className="step-number">{i + 1}</div>
                <div className="step-label">{step.label}</div>
              </div>
            ))}
          </div>
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${(completedSteps / steps.length) * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default VoiceInterface;
