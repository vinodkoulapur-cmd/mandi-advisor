import React, { createContext, useContext, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { i18n } = useTranslation();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const applyLanguage = (lang) => {
    if (lang && i18n.language !== lang) {
      i18n.changeLanguage(lang);
      localStorage.setItem("mandi_lang", lang);
    }
  };

  const fetchMe = async () => {
    const token = localStorage.getItem("mandi_token");
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get("/auth/me");
      setUser(res.data);
      localStorage.setItem("mandi_user_snapshot", JSON.stringify(res.data));
      if (res.data?.preferences?.preferred_language) {
        applyLanguage(res.data.preferences.preferred_language);
      }
      setLastSyncedAt(new Date().toISOString());
    } catch {
      const snap = localStorage.getItem("mandi_user_snapshot");
      if (!navigator.onLine && snap) {
        setUser(JSON.parse(snap));
      } else {
        localStorage.removeItem("mandi_token");
        localStorage.removeItem("mandi_user_snapshot");
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMe();
    const onOnline = () => {
      setIsOnline(true);
      fetchMe();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const login = async (identifier, password) => {
    const res = await api.post("/auth/login", { identifier, password });
    localStorage.setItem("mandi_token", res.data.access_token);
    localStorage.setItem("mandi_user_snapshot", JSON.stringify(res.data.user));
    setUser(res.data.user);
    if (res.data.user?.preferences?.preferred_language) {
      applyLanguage(res.data.user.preferences.preferred_language);
    }
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await api.post("/auth/register", payload);
    localStorage.setItem("mandi_token", res.data.access_token);
    localStorage.setItem("mandi_user_snapshot", JSON.stringify(res.data.user));
    setUser(res.data.user);
    if (res.data.user?.preferences?.preferred_language) {
      applyLanguage(res.data.user.preferences.preferred_language);
    }
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem("mandi_token");
    localStorage.removeItem("mandi_user_snapshot");
    setUser(null);
  };

  const changeLanguage = async (langCode) => {
    applyLanguage(langCode);
    localStorage.setItem("mandi_lang", langCode);
    if (localStorage.getItem("mandi_token")) {
      try {
        const res = await api.put("/auth/preferences", { preferred_language: langCode });
        setUser(res.data);
      } catch {
        // Offline or transient error: language still updates immediately in UI
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        isOnline,
        lastSyncedAt,
        login,
        register,
        logout,
        refreshUser: fetchMe,
        changeLanguage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
