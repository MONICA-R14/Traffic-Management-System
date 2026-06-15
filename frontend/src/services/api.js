import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT on every outbound request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('trafficos_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// 401 → clear storage and redirect to login.
// Exclude /auth/login itself: a 401 there means wrong credentials,
// and Login.jsx must handle it — not this interceptor.
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const isLoginRequest = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem('trafficos_token');
      localStorage.removeItem('trafficos_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
