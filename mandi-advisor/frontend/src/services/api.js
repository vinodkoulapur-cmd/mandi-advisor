import axios from "axios";

const rawEnv = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "")
  .trim()
  .replace(/\/+$/, "");

const normalizedOrigin = rawEnv
  ? (rawEnv.startsWith("http://") || rawEnv.startsWith("https://") ? rawEnv : `https://${rawEnv}`).replace(/\/api$/, "")
  : "";

export const API_ORIGIN = normalizedOrigin;
const API_BASE = normalizedOrigin ? `${normalizedOrigin}/api` : "/api";

const api = axios.create({
  baseURL: API_BASE,
  timeout: 25000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("mandi_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Offline cache helper for market data
const OFFLINE_CACHE_KEY = "mandi_offline_cache_v1";

export function saveOfflineSnapshot(key, data) {
  try {
    const raw = JSON.parse(localStorage.getItem(OFFLINE_CACHE_KEY) || "{}");
    raw[key] = {
      cachedAt: new Date().toISOString(),
      data,
    };
    localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(raw));
  } catch {
    // Ignore quota errors
  }
}

export function loadOfflineSnapshot(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(OFFLINE_CACHE_KEY) || "{}");
    return raw[key] || null;
  } catch {
    return null;
  }
}

export async function fetchWithOfflineFallback(cacheKey, requestFn) {
  try {
    const res = await requestFn();
    saveOfflineSnapshot(cacheKey, res.data);
    return { data: res.data, fromCache: false, cachedAt: null };
  } catch (err) {
    const snap = loadOfflineSnapshot(cacheKey);
    if (snap && (!navigator.onLine || err.code === "ERR_NETWORK" || !err.response)) {
      return { data: snap.data, fromCache: true, cachedAt: snap.cachedAt };
    }
    throw err;
  }
}

export default api;
