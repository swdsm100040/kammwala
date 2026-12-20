import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { io, Socket } from 'socket.io-client';

const ENV_API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000';
const ENV_ANDROID_API_URL = process.env.EXPO_PUBLIC_ANDROID_API_URL || 'http://10.0.2.2:4000';
const ENV_SOCKET_URL = process.env.EXPO_PUBLIC_SOCKET_URL || ENV_API_URL;

const DEFAULT_BASE_URL =
  Platform.OS === 'android' ? ENV_ANDROID_API_URL : ENV_API_URL;

let apiBaseUrl = DEFAULT_BASE_URL;
let socketBaseUrl = Platform.OS === 'android' ? ENV_ANDROID_API_URL : ENV_SOCKET_URL;
let authToken: string | null = null;
let socket: Socket | null = null;

export async function initApiConfig() {
  try {
    const savedUrl = await AsyncStorage.getItem('kw_api_url');
    if (savedUrl) apiBaseUrl = savedUrl;
    const savedToken = await AsyncStorage.getItem('kw_token');
    if (savedToken) authToken = savedToken;
  } catch {
    // ignore storage errors
  }
}

export function getApiBaseUrl() {
  return apiBaseUrl;
}

export async function setApiBaseUrl(url: string) {
  apiBaseUrl = url.replace(/\/+$/, '');
  socketBaseUrl = apiBaseUrl;
  try {
    await AsyncStorage.setItem('kw_api_url', apiBaseUrl);
  } catch {
    // ignore
  }
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export async function setAuthToken(token: string | null) {
  authToken = token;
  try {
    if (token) await AsyncStorage.setItem('kw_token', token);
    else await AsyncStorage.removeItem('kw_token');
  } catch {
    // ignore
  }
}

export function getAuthToken() {
  return authToken;
}

export function getSocket(): Socket {
  if (!socket) {
    socket = io(socketBaseUrl, { transports: ['websocket', 'polling'] });
  }
  return socket;
}

export async function apiRequest<T = any>(
  path: string,
  options: { method?: string; body?: any } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(`${apiBaseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}
