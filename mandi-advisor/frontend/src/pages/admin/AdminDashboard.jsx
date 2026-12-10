import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ShieldCheck } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../../services/api";
import { AppLayout } from "../../components/Layout";

const PIE_COLORS = ["#16a34a", "#d97706", "#dc2626"];

export default function AdminDashboard() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get("/admin/overview").then((r) => setData(r.data)).catch(() => {});
  }, []);

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};

  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-7 w-7 text-agri-700" />
          <span>{t("nav.adminDashboard")}</span>
        </h1>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { label: "Registered Farmers", val: kpis.total_farmers ?? 0 },
            { label: "Active Farmers", val: kpis.active_farmers ?? 0 },
            { label: "Crops", val: kpis.total_crops ?? 0 },
            { label: "Mandis", val: kpis.total_mandis ?? 0 },
            { label: "Price Records", val: kpis.total_price_records ?? 0 },
            { label: "Pending Reports", val: kpis.pending_reports ?? 0 },
          ].map((k) => (
            <div key={k.label} className="agri-card p-4">
              <div className="text-xs text-slate-500">{k.label}</div>
              <div className="text-2xl font-extrabold text-agri-900 mt-1">{k.val}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="agri-card p-5">
            <h2 className="font-bold text-slate-900 mb-3">Most Searched Crops</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.most_searched_crops || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="searches" fill="#166534" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="agri-card p-5">
            <h2 className="font-bold text-slate-900 mb-3">Most Viewed Mandis</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.most_viewed_mandis || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="views" fill="#22c55e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="agri-card p-5">
            <h2 className="font-bold text-slate-900 mb-3">Crowdsourced Price Report Submissions</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={charts.report_submissions || []} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={80} label>
                    {(charts.report_submissions || []).map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="agri-card p-5">
            <h2 className="font-bold text-slate-900 mb-3">Farmer Registrations Over Time</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.registrations_by_day || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#15803d" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Data Sources & Sync Freshness */}
        <div className="agri-card p-5 space-y-3">
          <h2 className="font-bold text-slate-900">API Data Sources &amp; Freshness</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {(data?.data_sources || []).map((s) => (
              <div key={s.id} className="rounded-xl border border-slate-200 p-3.5 space-y-1">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>{s.name}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px]">{s.last_sync_status}</span>
                </div>
                <div className="text-slate-500">
                  Type: {s.source_type} • Last Synced: {s.last_synced_at ? new Date(s.last_synced_at).toLocaleString() : "Never"}
                </div>
                {s.last_error && <div className="text-red-600 font-medium">{s.last_error}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
