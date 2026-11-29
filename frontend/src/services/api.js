import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

let accessTokenMemory = null;

export function setAccessToken(token) {
  accessTokenMemory = token;
}

export function getAccessToken() {
  return accessTokenMemory;
}

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  timeout: 45000,
});

api.interceptors.request.use((config) => {
  if (accessTokenMemory) {
    config.headers.Authorization = `Bearer ${accessTokenMemory}`;
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original?._retry &&
      !original?.url?.includes('/auth/login') &&
      !original?.url?.includes('/auth/refresh')
    ) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_BASE}/auth/refresh`, {}, { withCredentials: true })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const res = await refreshPromise;
        const newToken = res.data?.data?.accessToken;
        if (newToken) {
          setAccessToken(newToken);
          original.headers.Authorization = `Bearer ${newToken}`;
          return api(original);
        }
      } catch (_refreshErr) {
        setAccessToken(null);
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'An unexpected error occurred.') {
  return (
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

export default api;
