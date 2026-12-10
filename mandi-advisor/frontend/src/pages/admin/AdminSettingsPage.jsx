import React, { useEffect, useState } from "react";
import { Settings } from "lucide-react";
import api from "../../services/api";
import { SUPPORTED_LANGUAGES } from "../../i18n";
import { AppLayout } from "../../components/Layout";

export default function AdminSettingsPage() {
  const [overview, setOverview] = useState(null);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    api.get("/admin/overview").then((r) => setOverview(r.data)).catch(() => {});
    api.get("/admin/audit-logs").then((r) => setLogs(r.data)).catch(() => {});
  }, []);

  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Settings className="h-6 w-6 text-agri-700" />
          <span>System Settings &amp; Audit Logs</span>
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="agri-card p-5 space-y-3">
            <h2 className="font-bold text-slate-900">Notification Providers (Environment Config)</h2>
            <div className="space-y-2 text-xs">
              {Object.entries(overview?.provider_status || {}).map(([k, v]) => (
                <div key={k} className="rounded-xl border border-slate-200 p-3 flex justify-between">
                  <span className="font-bold uppercase">{k}</span>
                  <span className={v.configured ? "text-emerald-700 font-semibold" : "text-slate-500"}>
                    {v.provider}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="agri-card p-5 space-y-3">
            <h2 className="font-bold text-slate-900">Supported Languages</h2>
            <div className="space-y-2 text-xs">
              {SUPPORTED_LANGUAGES.map((l) => (
                <div key={l.code} className="rounded-xl border border-slate-200 p-3 flex justify-between">
                  <span className="font-bold">{l.nativeLabel} ({l.label})</span>
                  <span className="text-emerald-700 font-semibold">Enabled ({l.speechLang})</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="agri-card p-5 space-y-3">
          <h2 className="font-bold text-slate-900">Recent Audit Logs</h2>
          <div className="space-y-2 text-xs max-h-80 overflow-y-auto">
            {logs.map((l) => (
              <div key={l.id} className="rounded-lg bg-slate-50 p-2.5 flex justify-between">
                <div>
                  <span className="font-bold text-slate-900">{l.action}</span>
                  {l.entity_type && <span className="text-slate-500"> ({l.entity_type} #{l.entity_id})</span>}
                </div>
                <span className="text-slate-400">{new Date(l.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
