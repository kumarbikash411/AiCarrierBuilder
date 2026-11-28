import React, { createContext, useContext, useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';
import api from '../services/api';
import { getAuthToken, setAuthToken, removeAuthToken } from '../services/authStorage';
import { clearAccountDeviceData } from '../services/accountData';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await getAuthToken();
        if (token) {
          const { data } = await api.get('/auth/me');
          setUser(data);
        }
      } catch (error) {
        if (error.response?.status === 401) {
          try {
            await removeAuthToken();
          } catch {
            Alert.alert('Session storage error', 'Could not remove the expired session. Please try again.');
          }
        } else {
          Alert.alert('Could not restore session', error.code === 'AUTH_STORAGE_ERROR' ? error.message : 'Check your connection and log in again.');
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function login(email, password) {
    const { data } = await api.post('/auth/login', { email, password });
    await setAuthToken(data.token);
    setUser(data.user);
  }

  async function register(name, email, password, referralCode) {
    const { data } = await api.post('/auth/register', { name, email, password, referralCode: referralCode || undefined });
    await setAuthToken(data.token);
    setUser(data.user);
  }

  // Phone/OTP flow: step 1 just triggers an SMS, no token yet
  async function sendOtp(phone) {
    await api.post('/auth/otp/send', { phone });
  }

  // Step 2: verifying the code logs the user in (creating the account on
  // first-ever login with this phone number)
  async function verifyOtp(phone, code, name, referralCode) {
    const { data } = await api.post('/auth/otp/verify', { phone, code, name, referralCode: referralCode || undefined });
    await setAuthToken(data.token);
    setUser(data.user);
  }

  async function logout() {
    await removeAuthToken();
    setUser(null);
  }

  async function deleteAccount() {
    await api.delete('/auth/me');
    const results = await Promise.allSettled([removeAuthToken(), clearAccountDeviceData()]);
    setUser(null);
    const message = results.some((result) => result.status === 'rejected')
      ? 'Your account was deleted, but some session data or reminders could not be removed from this device. Reopen the app to retry session cleanup; remove the app to clear its local data and reminders.'
      : 'Your account and its saved server data have been deleted.';
    if (Platform.OS === 'web') globalThis.alert(`Account deleted\n\n${message}`);
    else Alert.alert('Account deleted', message);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, sendOtp, verifyOtp, logout, deleteAccount }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
