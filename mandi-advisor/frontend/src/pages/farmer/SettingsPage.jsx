import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Globe, Settings, Trash2 } from "lucide-react";
import api from "../../services/api";
import { SUPPORTED_LANGUAGES } from "../../i18n";
import { useAuth } from "../../context/AuthContext";
import { AppLayout } from "../../components/Layout";

export default function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { user, setUser, changeLanguage } = useAuth();
  const [msg, setMsg] = useState("");

  const prefs = user?.preferences || {};
  const [notif, setNotif] = useState({
    notify_in_app: prefs.notify_in_app ?? true,
    notify_browser: prefs.notify_browser ?? false,
    notify_email: prefs.notify_email ?? false,
    notify_sms: prefs.notify_sms ?? false,
    notify_whatsapp: prefs.notify_whatsapp ?? false,
  });

  const saveNotif = async () => {
    const res = await api.put("/auth/preferences", notif);
    setUser(res.data);
    setMsg("Notification preferences saved.");
  };

  const clearOfflineCache = () => {
    localStorage.removeItem("mandi_offline_cache_v1");
    setMsg("Offline cached market snapshots cleared.");
  };

  return (
    <AppLayout>
      <div className="max-w-3xl space-y-6">
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Settings className="h-6 w-6 text-agri-700" />
          <span>{t("nav.settings")}</span>
        </h1>

        {msg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-medium text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" /> {msg}
          </div>
        )}

        {/* Language Selection */}
        <div className="agri-card p-6 space-y-4">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Globe className="h-5 w-5 text-agri-700" />
            <span>Language Selection (Zero-Reload Instant Switching)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const active = i18n.language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    changeLanguage(lang.code);
                    setMsg(`Language switched to ${lang.nativeLabel}`);
                  }}
                  className={`rounded-xl border p-3.5 text-left transition-colors ${
                    active
                      ? "border-agri-800 bg-agri-800 text-white"
                      : "border-slate-200 bg-white text-slate-800 hover:bg-agri-50"
                  }`}
                >
                  <div className="text-base font-bold">{lang.nativeLabel}</div>
                  <div className={`text-xs ${active ? "text-agri-100" : "text-slate-500"}`}>{lang.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="agri-card p-6 space-y-4">
          <h2 className="font-bold text-slate-900">Notification Channels</h2>
          <div className="space-y-2.5 text-sm">
            {[
              { key: "notify_in_app", label: "In-App Alerts & Dashboard Feed" },
              { key: "notify_browser", label: "Browser Push Notifications" },
              { key: "notify_email", label: "Email Alerts (requires SMTP config)" },
              { key: "notify_sms", label: "SMS Alerts (requires Twilio config)" },
              { key: "notify_whatsapp", label: "WhatsApp Alerts (requires Twilio WhatsApp config)" },
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notif[item.key]}
                  onChange={(e) => setNotif({ ...notif, [item.key]: e.target.checked })}
                  className="rounded text-agri-700"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
          <button onClick={saveNotif} className="btn-primary">{t("common.save")}</button>
        </div>

        {/* Offline PWA Cache */}
        <div className="agri-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900">Offline PWA Storage</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mandi Advisor caches your latest viewed market prices so you can inspect them offline.
            </p>
          </div>
          <button onClick={clearOfflineCache} className="btn-secondary !py-2 text-xs text-red-700 border-red-200 shrink-0">
            <Trash2 className="h-4 w-4" /> Clear Offline Cache
          </button>
        </div>
      </div>
    </AppLayout>
  );
}
