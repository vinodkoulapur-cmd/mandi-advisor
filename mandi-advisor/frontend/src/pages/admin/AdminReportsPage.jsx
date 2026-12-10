import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, CheckSquare, XCircle } from "lucide-react";
import api from "../../services/api";
import { AppLayout } from "../../components/Layout";

export default function AdminReportsPage() {
  const [reports, setReports] = useState([]);
  const [msg, setMsg] = useState("");

  const load = () => api.get("/reports").then((r) => setReports(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);

  const review = async (id, status) => {
    const res = await api.post(`/admin/reports/${id}/review`, {
      status,
      review_notes: status === "approved" ? "Verified by admin" : "Rejected due to discrepancy",
    });
    setMsg(`Report #${id} ${status}. Reporter trust score updated to ${res.data.new_trust_score}.`);
    load();
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <CheckSquare className="h-6 w-6 text-agri-700" />
          <span>Crowdsource Report Approval</span>
        </h1>
        {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-medium text-emerald-900">{msg}</div>}

        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="agri-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">
                    #{r.id} • {r.crop_name} at {r.mandi_name} — ₹{r.reported_price.toLocaleString()}/qtl
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    r.status === "approved" ? "bg-emerald-50 text-emerald-800" : r.status === "rejected" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"
                  }`}>
                    {r.status.toUpperCase()}
                  </span>
                  {r.is_suspicious && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-800">
                      <AlertTriangle className="h-3 w-3" /> Suspicious
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  Reporter: {r.reporter_name} (Trust {r.reporter_trust_score}/100) • {r.notes || "No notes"}
                </div>
                {r.suspicious_reason && <div className="text-xs text-red-700 font-semibold">{r.suspicious_reason}</div>}
              </div>

              {r.status === "pending" && (
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => review(r.id, "approved")} className="btn-primary !py-2 !px-3 text-xs">
                    <CheckCircle2 className="h-4 w-4" /> Approve
                  </button>
                  <button onClick={() => review(r.id, "rejected")} className="btn-secondary !py-2 !px-3 text-xs text-red-700 border-red-300">
                    <XCircle className="h-4 w-4" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
