import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const key = "anitracker.session";

// Web sessions survive reloads within the current tab only.
export async function readToken() {
  if (Platform.OS === "web") return sessionStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}

export async function saveToken(token: string) {
  if (Platform.OS === "web") return sessionStorage.setItem(key, token);
  await SecureStore.setItemAsync(key, token, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function clearToken() {
  if (Platform.OS === "web") return sessionStorage.removeItem(key);
  await SecureStore.deleteItemAsync(key);
}
