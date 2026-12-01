// VITE_API_BASE_URL -> API_BASE_URL -> REACT_APP_API_BASE_URL -> http://127.0.0.1:8000
// (resolved in vite.config.ts, without a trailing slash)
export const API_BASE_URL: string = __API_BASE_URL__

// How often the live map re-polls the API. 3 s keeps other sessions' changes under 5 s.
export const MAP_POLL_MS = 3000
