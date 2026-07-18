import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'vidyalink_token';

export async function saveToken(t: string) {
  if (Platform.OS === 'web') {
    try { localStorage.setItem(KEY, t); } catch {}
    return;
  }
  await SecureStore.setItemAsync(KEY, t);
}

export async function getToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }
  return SecureStore.getItemAsync(KEY);
}

export async function clearToken() {
  if (Platform.OS === 'web') {
    try { localStorage.removeItem(KEY); } catch {}
    return;
  }
  await SecureStore.deleteItemAsync(KEY);
}
