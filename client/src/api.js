import axios from 'axios';
import { getAdminToken } from './lib/api';

const rawBase = import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || '/api';
const normalizedBase = rawBase.startsWith('/')
  ? rawBase
  : rawBase.endsWith('/api')
  ? rawBase
  : `${rawBase.replace(/\/+$/, '')}/api`;

export const Api = axios.create({
  baseURL: normalizedBase,
  withCredentials: true
});

// Automatically inject Bearer authentication token into outgoing requests
Api.interceptors.request.use(
  (config) => {
    const token = getAdminToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default Api;
