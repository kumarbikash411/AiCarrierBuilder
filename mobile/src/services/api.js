import axios from 'axios';
import { getAuthToken } from './authStorage';
import Constants from 'expo-constants';

// Keep the API URL in app.json/EAS extra so production builds use the same
// backend as the test track. The fallback supports older Expo manifest shapes.
const apiBaseUrl =
  (__DEV__ && process.env.EXPO_PUBLIC_API_BASE_URL) ||
  Constants.expoConfig?.extra?.apiBaseUrl ||
  Constants.manifest?.extra?.apiBaseUrl;

const api = axios.create({
  baseURL: apiBaseUrl?.replace(/\/$/, ''),
  timeout: 20000,
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const token = await getAuthToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
