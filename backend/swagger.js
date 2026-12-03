/**
 * OpenAPI 3.0 spec for Restaurant Booking Voice Agent API.
 * Served at /api-docs when using swagger-ui-express.
 */
const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Restaurant Booking Voice Agent API',
    description: 'Voice-enabled restaurant table booking: create/list/cancel bookings, available slots, NLP chat, weather, analytics, export.',
    version: '1.0.0',
    contact: { name: 'API Support' }
  },
  servers: [
    { url: 'http://localhost:5001', description: 'Local' },
    { url: '/', description: 'Current host' }
  ],
  tags: [
    { name: 'Bookings', description: 'Create, list, get, cancel bookings' },
    { name: 'Slots', description: 'Available time slots' },
    { name: 'Chat', description: 'NLP conversation for voice agent' },
    { name: 'Analytics & Export', description: 'Analytics and CSV/JSON export' },
    { name: 'Health', description: 'Health check' }
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        description: 'Returns API and database status.',
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'OK' },
                    timestamp: { type: 'string', format: 'date-time' },
                    database: { type: 'string', enum: ['Connected', 'Disconnected'] }
                  }
                }
              }
            }
          }
        }
      }
    },
    '/api/bookings': {
      post: {
        tags: ['Bookings'],
        summary: 'Create booking',
        description: 'Create a new booking. Checks slot availability, fetches weather, optionally sends SMS/email.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['customerName', 'numberOfGuests', 'bookingDate', 'bookingTime'],
                properties: {
                  customerName: { type: 'string', example: 'John Doe' },
                  numberOfGuests: { type: 'integer', minimum: 1, example: 2 },
                  bookingDate: { type: 'string', format: 'date', example: '2026-02-15' },
                  bookingTime: { type: 'string', pattern: '^\\d{2}:\\d{2}$', example: '19:00' },
                  cuisinePreference: { type: 'string', enum: ['Italian', 'Chinese', 'Indian', 'Mexican', 'American', 'Japanese', 'Other'], default: 'Other' },
                  specialRequests: { type: 'string', default: '' },
                  seatingPreference: { type: 'string', enum: ['indoor', 'outdoor', 'any'], default: 'any' },
                  phoneNumber: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  location: { type: 'string', default: 'New York' }
                }
              }
            }
          }
        },
        responses: {
          201: {
            description: 'Booking created',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateBookingResponse' }
              }
            }
          },
          400: { description: 'Missing required fields' },
          409: { description: 'Time slot already booked' },
          500: { description: 'Server error' }
        }
      },
      get: {
        tags: ['Bookings'],
        summary: 'List all bookings',
        description: 'Returns all bookings sorted by creation date (newest first).',
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    count: { type: 'integer' },
                    bookings: { type: 'array', items: { $ref: '#/components/schemas/Booking' } }
                  }
                }
              }
            }
          },
          500: { description: 'Server error' }
        }
      }
    },
    '/api/bookings/export': {
      get: {
        tags: ['Analytics & Export'],
        summary: 'Export bookings',
        description: 'Export all bookings as JSON or CSV (query param format=csv).',
        parameters: [
          { name: 'format', in: 'query', schema: { type: 'string', enum: ['json', 'csv'], default: 'json' } }
        ],
        responses: {
          200: {
            description: 'JSON or CSV file',
            content: {
              'application/json': { schema: { type: 'object', properties: { success: { type: 'boolean' }, count: { type: 'integer' }, bookings: { type: 'array' } } } },
              'text/csv': { schema: { type: 'string', description: 'CSV file' } }
            }
          },
          500: { description: 'Server error' }
        }
      }
    },
    '/api/bookings/export/analytics': {
      get: {
        tags: ['Analytics & Export'],
        summary: 'Get analytics',
        description: 'Peak hours and popular cuisines (excludes cancelled).',
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    analytics: {
                      type: 'object',
                      properties: {
                        peakByHour: { type: 'object', additionalProperties: { type: 'integer' }, description: 'Bookings per hour (e.g. "18": 5)' },
                        cuisineCount: { type: 'object', additionalProperties: { type: 'integer' } }
                      }
                    },
                    totalBookings: { type: 'integer' }
                  }
                }
              }
            }
          },
          500: { description: 'Server error' }
        }
      }
    },
    '/api/bookings/{id}': {
      get: {
        tags: ['Bookings'],
        summary: 'Get booking by ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'bookingId' }],
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { success: { type: 'boolean' }, booking: { $ref: '#/components/schemas/Booking' } }
                }
              }
            }
          },
          404: { description: 'Booking not found' },
          500: { description: 'Server error' }
        }
      },
      delete: {
        tags: ['Bookings'],
        summary: 'Cancel booking',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'bookingId' }],
        responses: {
          200: { description: 'Booking cancelled' },
          404: { description: 'Booking not found' },
          500: { description: 'Server error' }
        }
      }
    },
    '/api/available-slots': {
      get: {
        tags: ['Slots'],
        summary: 'Get available time slots',
        description: 'Returns 30-min slots from 10:00 to 22:00 with availability for the given date.',
        parameters: [
          { name: 'date', in: 'query', required: true, schema: { type: 'string', format: 'date' }, example: '2026-02-15' }
        ],
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    date: { type: 'string' },
                    timeSlots: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          time: { type: 'string', example: '19:00' },
                          available: { type: 'boolean' }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          400: { description: 'Date parameter required' },
          500: { description: 'Server error' }
        }
      }
    },
    '/api/chat': {
      post: {
        tags: ['Chat'],
        summary: 'NLP chat (voice agent)',
        description: 'Send user message and get agent reply + extracted booking fields. English only.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['message'],
                properties: {
                  message: { type: 'string', description: 'User transcript' },
                  conversationHistory: {
                    type: 'array',
                    items: { type: 'object', properties: { role: { type: 'string' }, content: { type: 'string' } } }
                  },
                  bookingDataSoFar: { type: 'object', description: 'Collected booking fields so far' },
                  availableSlots: { type: 'array', items: { type: 'object', properties: { time: { type: 'string' }, available: { type: 'boolean' } } } },
                  language: { type: 'string', enum: ['en'], default: 'en' }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    reply: { type: 'string', description: 'Agent response text' },
                    extracted: {
                      type: 'object',
                      properties: {
                        customerName: { type: 'string' },
                        numberOfGuests: { type: 'integer' },
                        bookingDate: { type: 'string' },
                        bookingTime: { type: 'string' },
                        cuisinePreference: { type: 'string' },
                        specialRequests: { type: 'string' },
                        seatingPreference: { type: 'string' },
                        intent: { type: 'string' },
                        nextMissingField: { type: 'string' }
                      }
                    }
                  }
                }
              }
            }
          },
          400: { description: 'message required' },
          500: { description: 'Server error' }
        }
      }
    }
  },
  components: {
    schemas: {
      Booking: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          bookingId: { type: 'string' },
          customerName: { type: 'string' },
          numberOfGuests: { type: 'integer' },
          bookingDate: { type: 'string', format: 'date-time' },
          bookingTime: { type: 'string' },
          cuisinePreference: { type: 'string' },
          specialRequests: { type: 'string' },
          seatingPreference: { type: 'string' },
          status: { type: 'string', enum: ['pending', 'confirmed', 'cancelled'] },
          phoneNumber: { type: 'string' },
          email: { type: 'string' },
          weatherInfo: {
            type: 'object',
            properties: {
              condition: { type: 'string' },
              temperature: { type: 'number' },
              description: { type: 'string' },
              suggestion: { type: 'string' }
            }
          },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' }
        }
      },
      CreateBookingResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' },
          booking: { $ref: '#/components/schemas/Booking' },
          voiceResponse: {
            type: 'object',
            properties: {
              message: { type: 'string' },
              bookingId: { type: 'string' },
              weatherSuggestion: { type: 'string' },
              details: { type: 'object' }
            }
          }
        }
      }
    }
  }
};

module.exports = swaggerDocument;
