import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Bell, Plus, Trash2, Zap } from "lucide-react";
import api from "../../services/api";
import { AppLayout } from "../../components/Layout";

export default function PriceAlertsPage() {
  const { t, i18n } = useTranslation();
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [providers, setProviders] = useState({});
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    crop_id: "",
    mandi_id: "",
    target_price: "2500",
    condition: "above",
    channel_in_app: true,
    channel_browser: false,
    channel_email: false,
    channel_sms: false,
    channel_whatsapp: false,
  });

  const loadData = async () => {
    const [cRes, mRes, aRes] = await Promise.all([
      api.get("/market/crops"),
      api.get("/market/mandis"),
      api.get("/alerts"),
    ]);
    setCrops(cRes.data);
    setMandis(mRes.data);
    setAlerts(aRes.data.alerts);
    setProviders(aRes.data.provider_status || {});
    if (!form.crop_id && cRes.data.length > 0) {
      setForm((p) => ({ ...p, crop_id: String(cRes.data[0].id) }));
    }
  };

  useEffect(() => {
    loadData().catch(() => {});
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setMessage("");
    if (form.channel_browser && "Notification" in window && Notification.permission !== "granted") {
      await Notification.requestPermission();
    }
    const res = await api.post("/alerts", {
      ...form,
      crop_id: Number(form.crop_id),
      mandi_id: form.mandi_id ? Number(form.mandi_id) : null,
      target_price: Number(form.target_price),
    });
    const warn = res.data.warnings?.length ? ` (${res.data.warnings.join(" ")})` : "";
    setMessage(`Alert created successfully.${warn}`);
    loadData();
  };

  const toggleActive = async (alert) => {
    await api.patch(`/alerts/${alert.id}`, { is_active: !alert.is_active });
    loadData();
  };

  const removeAlert = async (id) => {
    await api.delete(`/alerts/${id}`);
    loadData();
  };

  const checkNow = async () => {
    const res = await api.post("/alerts/evaluate");
    setMessage(
      res.data.triggered_count > 0
        ? `${res.data.triggered_count} alert(s) triggered! Check your Notifications page.`
        : "No active alerts reached their target price right now."
    );
    loadData();
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <Bell className="h-6 w-6 text-agri-700" />
              <span>{t("nav.alerts")}</span>
            </h1>
            <p className="text-sm text-slate-600">
              Get notified when a crop&apos;s modal price reaches your target at a selected mandi.
            </p>
          </div>
          <button onClick={checkNow} className="btn-secondary !py-2 text-xs sm:text-sm">
            <Zap className="h-4 w-4 text-amber-600" /> Check Alerts Now
          </button>
        </div>

        {/* Provider Status */}
        <div className="agri-card p-4 bg-slate-50 flex flex-wrap gap-3 text-xs">
          {Object.entries(providers).map(([key, info]) => (
            <span
              key={key}
              className={`rounded-full px-3 py-1 font-semibold border ${
                info.configured
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-white border-slate-200 text-slate-500"
              }`}
            >
              {key.toUpperCase()}: {info.configured ? "Configured" : "Not Configured"}
            </span>
          ))}
        </div>

        {message && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-medium text-emerald-900">
            {message}
          </div>
        )}

        <form onSubmit={handleCreate} className="agri-card p-5 space-y-4">
          <h2 className="font-bold text-slate-900">Create Price Alert</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-500">Crop</label>
              <select
                value={form.crop_id}
                onChange={(e) => setForm({ ...form, crop_id: e.target.value })}
                className="input-field mt-1"
              >
                {crops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {(c.names_i18n && c.names_i18n[i18n.language]) || c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Mandi (optional)</label>
              <select
                value={form.mandi_id}
                onChange={(e) => setForm({ ...form, mandi_id: e.target.value })}
                className="input-field mt-1"
              >
                <option value="">Any Mandi</option>
                {mandis.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Condition</label>
              <select
                value={form.condition}
                onChange={(e) => setForm({ ...form, condition: e.target.value })}
                className="input-field mt-1"
              >
                <option value="above">Exceeds (≥)</option>
                <option value="below">Drops Below (≤)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Target Price (₹/qtl)</label>
              <input
                type="number"
                required
                min="1"
                value={form.target_price}
                onChange={(e) => setForm({ ...form, target_price: e.target.value })}
                className="input-field mt-1"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
            {[
              { key: "channel_in_app", label: "In-App Notification" },
              { key: "channel_browser", label: "Browser Notification" },
              { key: "channel_email", label: "Email (if SMTP configured)" },
              { key: "channel_sms", label: "SMS (if Twilio configured)" },
              { key: "channel_whatsapp", label: "WhatsApp (if Twilio configured)" },
            ].map((ch) => (
              <label key={ch.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form[ch.key]}
                  onChange={(e) => setForm({ ...form, [ch.key]: e.target.checked })}
                  className="rounded text-agri-700"
                />
                <span>{ch.label}</span>
              </label>
            ))}
          </div>

          <button type="submit" className="btn-primary">
            <Plus className="h-4 w-4" /> Save Price Alert
          </button>
        </form>

        <div className="space-y-3">
          {alerts.map((a) => (
            <div key={a.id} className="agri-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-bold text-slate-900">
                  {a.crop_name} • {a.mandi_name}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Notify when modal price is {a.condition} <strong>₹{a.target_price.toLocaleString()}/qtl</strong>
                  {a.last_triggered_at && ` • Last triggered: ${new Date(a.last_triggered_at).toLocaleString()}`}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleActive(a)}
                  className={`rounded-full px-3 py-1 text-xs font-bold border ${
                    a.is_active
                      ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                      : "bg-slate-100 border-slate-300 text-slate-500"
                  }`}
                >
                  {a.is_active ? "Active" : "Paused"}
                </button>
                <button
                  onClick={() => removeAlert(a.id)}
                  className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                  aria-label="Delete alert"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
