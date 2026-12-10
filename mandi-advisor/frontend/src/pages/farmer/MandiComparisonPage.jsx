import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Award, Calculator, Info, Truck } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { AppLayout, PublicLayout } from "../../components/Layout";
import SourceBadge from "../../components/SourceBadge";

const ORIGIN_PRESETS = [
  { name: "Belagavi", lat: 15.8497, lng: 74.4977 },
  { name: "Gokak", lat: 16.1690, lng: 74.8239 },
  { name: "Bailhongal", lat: 15.8126, lng: 74.8617 },
  { name: "Athani", lat: 16.7267, lng: 75.0642 },
  { name: "Chikodi", lat: 16.4297, lng: 74.5819 },
  { name: "Saundatti", lat: 15.7745, lng: 75.1180 },
  { name: "Dharwad", lat: 15.4589, lng: 75.0078 },
  { name: "Hubballi", lat: 15.3647, lng: 75.1240 },
];

export default function MandiComparisonPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [crops, setCrops] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [form, setForm] = useState({
    crop_id: searchParams.get("crop") || "",
    quantity_quintals: 10,
    origin_name: user?.profile?.location_name || "Belagavi",
    origin_lat: user?.profile?.latitude || 15.8497,
    origin_lng: user?.profile?.longitude || 74.4977,
    vehicle_type: user?.profile?.default_vehicle_type || "mini_truck",
    custom_transport_cost_per_km: "",
    fixed_transport_cost: "",
    expected_spoilage_pct: "",
    additional_expenses: 0,
    state_filter: "",
  });

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/market/crops").then((r) => {
      setCrops(r.data);
      if (!form.crop_id && r.data.length > 0) {
        const firstId = String(r.data[0].id);
        setForm((prev) => ({ ...prev, crop_id: firstId }));
      }
    });
    api.get("/vehicles").then((r) => setVehicles(r.data)).catch(() => {});
  }, []);

  const runComparison = async (overrideForm) => {
    const f = overrideForm || form;
    if (!f.crop_id) return;
    setLoading(true);
    setError("");
    try {
      const payload = {
        crop_id: Number(f.crop_id),
        quantity_quintals: Number(f.quantity_quintals) || 10,
        origin_name: f.origin_name,
        origin_lat: Number(f.origin_lat),
        origin_lng: Number(f.origin_lng),
        vehicle_type: f.vehicle_type,
        custom_transport_cost_per_km:
          f.custom_transport_cost_per_km !== "" ? Number(f.custom_transport_cost_per_km) : null,
        fixed_transport_cost:
          f.fixed_transport_cost !== "" ? Number(f.fixed_transport_cost) : null,
        expected_spoilage_pct:
          f.expected_spoilage_pct !== "" ? Number(f.expected_spoilage_pct) : null,
        additional_expenses: Number(f.additional_expenses) || 0,
        state_filter: f.state_filter || null,
      };
      const res = await api.post("/compare", payload);
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not calculate comparison.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (form.crop_id) {
      runComparison(form);
    }
  }, [form.crop_id]);

  const handlePresetChange = (name) => {
    const p = ORIGIN_PRESETS.find((x) => x.name === name);
    if (p) {
      setForm({ ...form, origin_name: p.name, origin_lat: p.lat, origin_lng: p.lng });
    }
  };

  const chartData = (result?.comparisons || []).slice(0, 7).map((m) => ({
    name: m.mandi_name.replace(" APMC", ""),
    Gross: m.gross_revenue,
    Deductions: m.total_deductions,
    NetReturn: m.net_return,
  }));

  const Wrapper = user ? AppLayout : PublicLayout;

  return (
    <Wrapper>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-0 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <Calculator className="h-7 w-7 text-agri-700" />
            <span>{t("compare.title")}</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1">{t("compare.subtitle")}</p>
        </div>

        {/* Inputs Card */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runComparison();
          }}
          className="agri-card p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t("compare.selectCrop")}
              </label>
              <select
                value={form.crop_id}
                onChange={(e) => setForm({ ...form, crop_id: e.target.value })}
                className="input-field font-semibold"
              >
                {crops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {(c.names_i18n && c.names_i18n[i18n.language]) || c.name} ({c.name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t("compare.quantity")}
              </label>
              <input
                type="number"
                min="0.5"
                step="0.5"
                required
                value={form.quantity_quintals}
                onChange={(e) => setForm({ ...form, quantity_quintals: e.target.value })}
                className="input-field font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t("compare.origin")}
              </label>
              <select
                value={ORIGIN_PRESETS.some((p) => p.name === form.origin_name) ? form.origin_name : ""}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="input-field"
              >
                <option value="">Custom ({form.origin_name})</option>
                {ORIGIN_PRESETS.map((p) => (
                  <option key={p.name} value={p.name}>{p.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t("compare.vehicleType")}
              </label>
              <select
                value={form.vehicle_type}
                onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                className="input-field"
              >
                {vehicles.map((v) => (
                  <option key={v.key} value={v.key}>
                    {v.label} (~₹{v.rate_per_km}/km)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Custom Fixed Transport Cost (₹, optional)
              </label>
              <input
                type="number"
                min="0"
                value={form.fixed_transport_cost}
                onChange={(e) => setForm({ ...form, fixed_transport_cost: e.target.value })}
                className="input-field"
                placeholder="Auto-calculated by road km"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t("compare.spoilagePct")} (blank = crop default)
              </label>
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={form.expected_spoilage_pct}
                onChange={(e) => setForm({ ...form, expected_spoilage_pct: e.target.value })}
                className="input-field"
                placeholder={result?.crop?.default_spoilage_pct ? `Default ${result.crop.default_spoilage_pct}%` : "Auto"}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t("compare.otherExpenses")}
              </label>
              <input
                type="number"
                min="0"
                value={form.additional_expenses}
                onChange={(e) => setForm({ ...form, additional_expenses: e.target.value })}
                className="input-field"
              />
            </div>

            <div className="flex items-end">
              <button disabled={loading} type="submit" className="btn-primary w-full">
                {loading ? "Calculating..." : t("compare.calculateBtn")}
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 font-medium">
            {error}
          </div>
        )}

        {result && (
          <>
            {/* Top Insight Banner */}
            {result.comparison_insight && (
              <div className="rounded-2xl bg-agri-800 text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
                <div className="flex items-start gap-3">
                  <Award className="h-7 w-7 text-agri-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-agri-200">
                      Recommended Decision
                    </div>
                    <div className="text-base sm:text-lg font-extrabold">
                      {result.comparison_insight.message}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-agri-200">Top Net Return</div>
                  <div className="text-2xl font-extrabold">
                    ₹{result.best_mandi?.net_return.toLocaleString()}
                  </div>
                </div>
              </div>
            )}

            {/* Chart */}
            {chartData.length > 0 && (
              <div className="agri-card p-5">
                <h2 className="font-bold text-slate-900 mb-3">
                  Gross Sale vs Deductions vs Final Net Return (Top Mandis)
                </h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="Gross" name="Gross Sale (₹)" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Deductions" name="Total Deductions (₹)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="NetReturn" name="Net Return (₹)" fill="#166534" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Ranked Mandi Breakdown Cards */}
            <div className="space-y-4">
              {result.comparisons.map((m) => (
                <div
                  key={m.mandi_id}
                  className={`agri-card p-5 space-y-4 ${
                    m.is_best ? "border-2 border-agri-700 bg-agri-50/30" : ""
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                            m.is_best ? "bg-agri-800 text-white" : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          Rank #{m.rank}
                        </span>
                        <h3 className="text-lg font-extrabold text-slate-900">{m.mandi_name}</h3>
                        {m.is_best && (
                          <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-xs font-bold">
                            {t("compare.bestChoice")}
                          </span>
                        )}
                        <SourceBadge sourceType={m.source_type} label={m.source_label} />
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap gap-3">
                        <span>{m.district}, {m.state}</span>
                        <span className="inline-flex items-center gap-1">
                          <Truck className="h-3.5 w-3.5 text-agri-700" />
                          {m.distance_km} km (~{m.duration_minutes} mins) • {m.routing_source}
                        </span>
                        <span>Modal Price: ₹{m.modal_price.toLocaleString()}/qtl</span>
                        <span>Price Date: {m.price_date}</span>
                      </div>
                    </div>

                    <div className="text-left md:text-right">
                      <div className="text-xs font-semibold text-slate-500">{t("compare.netReturn")}</div>
                      <div className="text-2xl font-extrabold text-agri-900">
                        ₹{m.net_return.toLocaleString()}
                      </div>
                      <div className="text-xs text-slate-500">
                        ₹{m.net_per_quintal.toLocaleString()} net / quintal
                      </div>
                    </div>
                  </div>

                  {/* Detailed Expense Breakdown */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <span className="text-slate-500 block">{t("compare.grossRevenue")}</span>
                      <span className="font-bold text-slate-900">₹{m.gross_revenue.toLocaleString()}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <span className="text-slate-500 block">{t("compare.transportCost")}</span>
                      <span className="font-bold text-red-700">-₹{m.transportation_cost.toLocaleString()}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <span className="text-slate-500 block">
                        Commission &amp; Fees ({m.commission_pct + m.market_fee_pct}% + hamali)
                      </span>
                      <span className="font-bold text-red-700">-₹{m.commission_and_fees.toLocaleString()}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <span className="text-slate-500 block">
                        Spoilage ({m.spoilage_pct_applied}%)
                      </span>
                      <span className="font-bold text-red-700">-₹{m.spoilage_loss.toLocaleString()}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <span className="text-slate-500 block">Other Expenses</span>
                      <span className="font-bold text-red-700">-₹{m.other_expenses.toLocaleString()}</span>
                    </div>
                    <div className="rounded-xl bg-amber-50 p-2.5">
                      <span className="text-amber-800 block">{t("compare.totalDeductions")}</span>
                      <span className="font-bold text-amber-900">₹{m.total_deductions.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Disclaimer */}
            <div className="rounded-xl bg-slate-100 border border-slate-200 p-4 flex items-start gap-2.5 text-xs text-slate-600">
              <Info className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
              <span>{result.disclaimer}</span>
            </div>
          </>
        )}
      </div>
    </Wrapper>
  );
}
