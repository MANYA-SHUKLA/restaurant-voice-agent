/**
 * API base URL: use VITE_API_URL in production for real backend, else relative for dev proxy.
 * Free/local: no env needed (Vite proxies /api and /health to backend).
 */
export const API_BASE = import.meta.env.VITE_API_URL || '';
