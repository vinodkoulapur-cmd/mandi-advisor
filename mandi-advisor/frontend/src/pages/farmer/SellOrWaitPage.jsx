import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CheckCircle2, Clock, Compass, Info } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { AppLayout } from "../../components/Layout";

export default function SellOrWaitPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();

  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [form, setForm] = useState({
    crop_id: "",
    mandi_id: "",
    quantity_quintals: 10,
    storage_cost_per_quintal_day: "",
    expected_spoilage_pct: "",
    horizon_days: 7,
  });
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get("/market/crops").then((r) => {
      setCrops(r.data);
      if (r.data.length > 0) setForm((p) => ({ ...p, crop_id: String(r.data[0].id) }));
    });
    api.get("/market/mandis").then((r) => setMandis(r.data));
    api.get("/recommendations/history").then((r) => setHistory(r.data)).catch(() => {});
  }, []);

  const analyze = async (e) => {
    if (e) e.preventDefault();
    if (!form.crop_id) return;
    setLoading(true);
    try {
      const payload = {
        crop_id: Number(form.crop_id),
        mandi_id: form.mandi_id ? Number(form.mandi_id) : null,
        quantity_quintals: Number(form.quantity_quintals) || 10,
        origin_lat: user?.profile?.latitude || 15.8497,
        origin_lng: user?.profile?.longitude || 74.4977,
        vehicle_type: user?.profile?.default_vehicle_type || "mini_truck",
        storage_cost_per_quintal_day:
          form.storage_cost_per_quintal_day !== "" ? Number(form.storage_cost_per_quintal_day) : null,
        expected_spoilage_pct:
          form.expected_spoilage_pct !== "" ? Number(form.expected_spoilage_pct) : null,
        horizon_days: Number(form.horizon_days),
      };
      const res = await api.post("/recommendations/sell-or-wait", payload);
      setResult(res.data);
      api.get("/recommendations/history").then((r) => setHistory(r.data)).catch(() => {});
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (form.crop_id) analyze();
  }, [form.crop_id]);

  const badgeConfig = {
    SELL_NOW: {
      bg: "bg-emerald-50 border-emerald-300",
      pill: "bg-emerald-700 text-white",
      icon: CheckCircle2,
      label: t("decision.SELL_NOW"),
    },
    WAIT_AND_MONITOR: {
      bg: "bg-amber-50 border-amber-300",
      pill: "bg-amber-600 text-white",
      icon: Clock,
      label: t("decision.WAIT_AND_MONITOR"),
    },
    INSUFFICIENT_DATA: {
      bg: "bg-slate-100 border-slate-300",
      pill: "bg-slate-700 text-white",
      icon: AlertTriangle,
      label: t("decision.INSUFFICIENT_DATA"),
    },
  };

  const cfg = result ? badgeConfig[result.decision] || badgeConfig.INSUFFICIENT_DATA : null;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Compass className="h-6 w-6 text-agri-700" />
            <span>{t("decision.title")}</span>
          </h1>
          <p className="text-sm text-slate-600">
            Evaluates today&apos;s modal price, ML forecast, crop perishability, spoilage risk, storage expenses, and transport deductions.
          </p>
        </div>

        <form onSubmit={analyze} className="agri-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
            <label className="text-xs font-bold text-slate-500">Target Mandi</label>
            <select
              value={form.mandi_id}
              onChange={(e) => setForm({ ...form, mandi_id: e.target.value })}
              className="input-field mt-1"
            >
              <option value="">Auto-Select Best Mandi</option>
              {mandis.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Quantity (Quintals)</label>
            <input
              type="number"
              min="1"
              value={form.quantity_quintals}
              onChange={(e) => setForm({ ...form, quantity_quintals: e.target.value })}
              className="input-field mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Storage Cost (₹/qtl/day)</label>
            <input
              type="number"
              min="0"
              value={form.storage_cost_per_quintal_day}
              onChange={(e) => setForm({ ...form, storage_cost_per_quintal_day: e.target.value })}
              className="input-field mt-1"
              placeholder="Crop default"
            />
          </div>
          <div className="flex items-end">
            <button disabled={loading} type="submit" className="btn-primary w-full">
              {loading ? "Analyzing..." : t("decision.evaluateBtn")}
            </button>
          </div>
        </form>

        {result && cfg && (
          <div className={`agri-card p-6 border-2 ${cfg.bg} space-y-5`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-extrabold ${cfg.pill}`}>
                  <cfg.icon className="h-4 w-4" />
                  {cfg.label}
                </span>
                <span className="text-sm font-bold text-slate-700">
                  {result.crop?.name} {result.mandi?.name ? `• ${result.mandi.name}` : ""}
                </span>
              </div>
              {result.estimated_net_return_today != null && (
                <div className="text-right">
                  <div className="text-xs text-slate-500">Estimated Net Return Today</div>
                  <div className="text-2xl font-extrabold text-slate-900">
                    ₹{result.estimated_net_return_today.toLocaleString()}
                  </div>
                </div>
              )}
            </div>

            <p className="text-base font-medium text-slate-800 leading-relaxed bg-white/80 rounded-xl p-4 border border-slate-200">
              {result.explanation}
            </p>

            {result.estimated_net_return_waiting != null && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-white p-3 border border-slate-200">
                  <span className="text-slate-500 block">Today&apos;s Modal Price</span>
                  <span className="text-base font-extrabold text-slate-900">₹{result.current_modal_price?.toLocaleString()}/qtl</span>
                </div>
                <div className="rounded-xl bg-white p-3 border border-slate-200">
                  <span className="text-slate-500 block">Expected Avg ({result.wait_days_evaluated}d)</span>
                  <span className="text-base font-extrabold text-purple-800">₹{result.expected_future_price?.toLocaleString()}/qtl</span>
                </div>
                <div className="rounded-xl bg-white p-3 border border-slate-200">
                  <span className="text-slate-500 block">Est. Net If Waiting</span>
                  <span className="text-base font-extrabold text-slate-900">
                    ₹{result.estimated_net_return_waiting?.toLocaleString()} ({result.projected_net_difference >= 0 ? "+" : ""}₹{result.projected_net_difference?.toLocaleString()})
                  </span>
                </div>
              </div>
            )}

            <div>
              <h3 className="font-bold text-sm text-slate-900 mb-3">{t("decision.factorsTitle")}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(result.factors || []).map((f, idx) => (
                  <div key={idx} className="rounded-xl bg-white p-3.5 border border-slate-200 space-y-1">
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-bold text-xs text-slate-900">{f.name}</span>
                      {f.value && <span className="text-xs font-extrabold text-agri-800">{f.value}</span>}
                    </div>
                    <p className="text-xs text-slate-600">{f.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-2 text-xs text-slate-600">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{result.disclaimer}</span>
            </div>
          </div>
        )}

        {history.length > 0 && (
          <div className="agri-card p-5 space-y-3">
            <h2 className="font-bold text-slate-900">Recent Decision History</h2>
            <div className="divide-y divide-slate-100 text-sm">
              {history.slice(0, 5).map((h) => (
                <div key={h.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <span className="font-bold text-slate-900">{h.crop_name}</span>
                    {h.mandi_name && <span className="text-slate-500"> • {h.mandi_name}</span>}
                    <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800">
                      {h.decision.replaceAll("_", " ")}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {new Date(h.created_at).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
