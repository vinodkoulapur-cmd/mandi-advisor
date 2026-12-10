import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, CheckCircle2, Info, TrendingUp } from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { AppLayout, PublicLayout } from "../../components/Layout";
import SourceBadge from "../../components/SourceBadge";

export default function ForecastingPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();

  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [cropId, setCropId] = useState("");
  const [mandiId, setMandiId] = useState("");
  const [horizon, setHorizon] = useState(7);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get("/market/crops").then((r) => {
      setCrops(r.data);
      if (r.data.length > 0) setCropId(String(r.data[0].id));
    });
    api.get("/market/mandis").then((r) => {
      setMandis(r.data);
      if (r.data.length > 0) setMandiId(String(r.data[0].id));
    });
  }, []);

  useEffect(() => {
    if (!cropId || !mandiId) return;
    setLoading(true);
    api
      .get(`/forecast?crop_id=${cropId}&mandi_id=${mandiId}&horizon_days=${horizon}`)
      .then((r) => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [cropId, mandiId, horizon]);

  const combinedSeries =
    data?.status === "ok"
      ? [
          ...(data.historical || []).map((h) => ({
            date: h.date,
            actual: h.actual_price,
            predicted: null,
            range: null,
          })),
          ...(data.forecast || []).map((f) => ({
            date: f.date,
            actual: null,
            predicted: f.predicted_price,
            lower: f.lower_bound,
            upper: f.upper_bound,
            range: [f.lower_bound, f.upper_bound],
          })),
        ]
      : [];

  const Wrapper = user ? AppLayout : PublicLayout;

  return (
    <Wrapper>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-0 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <TrendingUp className="h-6 w-6 text-agri-700" />
              <span>{t("forecast.title")}</span>
            </h1>
            <p className="text-sm text-slate-600">{t("forecast.subtitle")}</p>
          </div>
          <SourceBadge sourceType="predicted" />
        </div>

        <div className="agri-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-500">Crop</label>
            <select value={cropId} onChange={(e) => setCropId(e.target.value)} className="input-field mt-1">
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {(c.names_i18n && c.names_i18n[i18n.language]) || c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Mandi</label>
            <select value={mandiId} onChange={(e) => setMandiId(e.target.value)} className="input-field mt-1">
              {mandis.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.district})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Forecast Horizon</label>
            <div className="grid grid-cols-3 gap-2 mt-1">
              {[
                { days: 3, label: t("forecast.horizon3") },
                { days: 7, label: t("forecast.horizon7") },
                { days: 14, label: t("forecast.horizon14") },
              ].map((h) => (
                <button
                  key={h.days}
                  type="button"
                  onClick={() => setHorizon(h.days)}
                  className={`rounded-xl py-2 text-xs font-bold border ${
                    horizon === h.days
                      ? "bg-agri-800 text-white border-agri-800"
                      : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {h.days} Days
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading && (
          <div className="agri-card p-8 text-center text-slate-500">Training &amp; evaluating ML models...</div>
        )}

        {!loading && data?.status === "insufficient_data" && (
          <div className="agri-card p-6 bg-amber-50 border-amber-200 flex items-start gap-3">
            <AlertCircle className="h-6 w-6 text-amber-700 shrink-0" />
            <div>
              <h3 className="font-bold text-amber-900">{t("forecast.insufficientData")}</h3>
              <p className="text-sm text-amber-800 mt-1">{data.message}</p>
            </div>
          </div>
        )}

        {!loading && data?.status === "ok" && (
          <>
            {/* Summary Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="agri-card p-4">
                <div className="text-xs text-slate-500">Latest Actual Modal</div>
                <div className="text-xl font-extrabold text-slate-900">
                  ₹{data.latest_actual_price.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400">{data.latest_actual_date}</div>
              </div>
              <div className="agri-card p-4">
                <div className="text-xs text-slate-500">Avg {horizon}-Day Predicted</div>
                <div className="text-xl font-extrabold text-purple-800">
                  ₹{data.avg_forecast_price.toLocaleString()}
                </div>
                <div className={`text-xs font-bold ${data.expected_change_pct >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                  {data.expected_change_pct >= 0 ? "+" : ""}{data.expected_change_pct}% est. shift
                </div>
              </div>
              <div className="agri-card p-4">
                <div className="text-xs text-slate-500">Selected Model</div>
                <div className="text-base font-extrabold text-agri-800">{data.best_model.label}</div>
                <div className="text-[11px] text-slate-500">{data.training_observations} trading days trained</div>
              </div>
              <div className="agri-card p-4">
                <div className="text-xs text-slate-500">Holdout Backtest MAPE</div>
                <div className="text-xl font-extrabold text-slate-900">{data.best_model.mape}%</div>
                <div className="text-[11px] text-slate-500">RMSE: ₹{data.best_model.rmse}</div>
              </div>
            </div>

            {/* Chart */}
            <div className="agri-card p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-slate-900">
                  Historical Actual Prices vs {horizon}-Day Forecast (with Confidence Interval)
                </h2>
                <span className="text-xs text-slate-500">{data.evaluation_split}</span>
              </div>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={combinedSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="range"
                      name="Confidence Interval"
                      fill="#e9d5ff"
                      stroke="none"
                    />
                    <Line
                      type="monotone"
                      dataKey="actual"
                      name="Actual Historical Price (₹)"
                      stroke="#166534"
                      strokeWidth={3}
                      dot={{ r: 2 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="predicted"
                      name="Predicted Forecast (₹)"
                      stroke="#7e22ce"
                      strokeWidth={3}
                      strokeDasharray="6 4"
                      dot={{ r: 4 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Model Comparison Table */}
            <div className="agri-card p-5 overflow-x-auto">
              <h2 className="font-bold text-slate-900 mb-3">Chronological Backtest Model Comparison</h2>
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Model</th>
                    <th className="py-2.5 px-4">Holdout MAPE (%)</th>
                    <th className="py-2.5 px-4">RMSE (₹/qtl)</th>
                    <th className="py-2.5 pl-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.model_comparison.map((m) => (
                    <tr key={m.model_name} className={m.is_selected ? "bg-agri-50/60" : ""}>
                      <td className="py-3 pr-4 font-bold text-slate-900">{m.label}</td>
                      <td className="py-3 px-4 font-semibold">{m.mape}%</td>
                      <td className="py-3 px-4">₹{m.rmse}</td>
                      <td className="py-3 pl-4">
                        {m.is_selected ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-agri-800 text-white px-2.5 py-0.5 text-xs font-bold">
                            <CheckCircle2 className="h-3 w-3" /> Selected Best
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Evaluated</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-2.5 text-xs text-amber-900 font-medium">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{t("forecast.disclaimer")}</span>
        </div>
      </div>
    </Wrapper>
  );
}
