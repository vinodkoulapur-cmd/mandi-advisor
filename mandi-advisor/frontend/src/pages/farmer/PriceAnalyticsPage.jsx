import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BarChart3 } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { AppLayout, PublicLayout } from "../../components/Layout";

export default function PriceAnalyticsPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();

  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [cropId, setCropId] = useState("");
  const [mandiId, setMandiId] = useState("");
  const [granularity, setGranularity] = useState("daily");
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get("/market/crops").then((r) => {
      setCrops(r.data);
      if (r.data.length > 0) setCropId(String(r.data[0].id));
    });
    api.get("/market/mandis").then((r) => setMandis(r.data));
  }, []);

  useEffect(() => {
    if (!cropId) return;
    const params = new URLSearchParams({ crop_id: cropId, granularity, days: String(days) });
    if (mandiId) params.set("mandi_id", mandiId);
    api.get(`/analytics/trends?${params.toString()}`).then((r) => setData(r.data)).catch(() => {});
  }, [cropId, mandiId, granularity, days]);

  const Wrapper = user ? AppLayout : PublicLayout;

  return (
    <Wrapper>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-0 space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-agri-700" />
            <span>{t("nav.analytics")}</span>
          </h1>
          <p className="text-sm text-slate-600">
            Historical daily, weekly, and monthly price trends, min/max spreads, market arrivals, and cross-mandi comparison.
          </p>
        </div>

        {/* Controls */}
        <div className="agri-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
            <label className="text-xs font-bold text-slate-500">Mandi (optional)</label>
            <select value={mandiId} onChange={(e) => setMandiId(e.target.value)} className="input-field mt-1">
              <option value="">All Mandis Average</option>
              {mandis.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Granularity</label>
            <select value={granularity} onChange={(e) => setGranularity(e.target.value)} className="input-field mt-1">
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Date Range</label>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="input-field mt-1">
              <option value={14}>Last 14 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={45}>Last 45 Days</option>
              <option value={90}>Last 90 Days</option>
            </select>
          </div>
        </div>

        {data?.summary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="agri-card p-4">
              <div className="text-xs text-slate-500">Average Modal Price</div>
              <div className="text-xl font-extrabold text-agri-800">₹{data.summary.avg_modal.toLocaleString()}</div>
            </div>
            <div className="agri-card p-4">
              <div className="text-xs text-slate-500">Lowest Recorded</div>
              <div className="text-xl font-extrabold text-slate-900">₹{data.summary.min_recorded.toLocaleString()}</div>
            </div>
            <div className="agri-card p-4">
              <div className="text-xs text-slate-500">Highest Recorded</div>
              <div className="text-xl font-extrabold text-emerald-700">₹{data.summary.max_recorded.toLocaleString()}</div>
            </div>
            <div className="agri-card p-4">
              <div className="text-xs text-slate-500">Total Arrivals</div>
              <div className="text-xl font-extrabold text-slate-900">{data.summary.total_arrivals_tonnes.toLocaleString()} T</div>
            </div>
          </div>
        )}

        {/* Line Chart: Min / Modal / Max */}
        <div className="agri-card p-5">
          <h2 className="font-bold text-slate-900 mb-4">Historical Price Trend (Min / Modal / Max ₹/qtl)</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.series || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="max_price" name="Max Price" stroke="#16a34a" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="modal_price" name="Modal Price (Actual)" stroke="#14532d" strokeWidth={3} />
                <Line type="monotone" dataKey="min_price" name="Min Price" stroke="#d97706" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Arrivals & Mandi Comparison */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="agri-card p-5">
            <h2 className="font-bold text-slate-900 mb-4">Market Arrivals (Tonnes)</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.series || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="arrivals_tonnes" name="Arrivals (Tonnes)" fill="#54a86e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="agri-card p-5">
            <h2 className="font-bold text-slate-900 mb-4">Latest Modal Price Across Mandis</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={(data?.mandi_comparison || []).slice(0, 8)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="mandi_name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="modal_price" name="Modal Price (₹/qtl)" fill="#166534" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </Wrapper>
  );
}
