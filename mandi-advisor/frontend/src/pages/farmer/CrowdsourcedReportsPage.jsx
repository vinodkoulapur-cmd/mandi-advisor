import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, FileCheck2, Shield, Upload } from "lucide-react";
import api, { API_ORIGIN } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { AppLayout } from "../../components/Layout";
import SourceBadge from "../../components/SourceBadge";

export default function CrowdsourcedReportsPage() {
  const { t, i18n } = useTranslation();
  const { user, refreshUser } = useAuth();

  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [reports, setReports] = useState([]);
  const [form, setForm] = useState({
    crop_id: "",
    mandi_id: "",
    variety_name: "",
    reported_price: "",
    notes: "",
    receipt_photo: null,
  });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadAll = async () => {
    const [cRes, mRes, rRes] = await Promise.all([
      api.get("/market/crops"),
      api.get("/market/mandis"),
      api.get("/reports"),
    ]);
    setCrops(cRes.data);
    setMandis(mRes.data);
    setReports(rRes.data);
    if (!form.crop_id && cRes.data.length) setForm((p) => ({ ...p, crop_id: String(cRes.data[0].id) }));
    if (!form.mandi_id && mRes.data.length) setForm((p) => ({ ...p, mandi_id: String(mRes.data[0].id) }));
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("crop_id", form.crop_id);
      fd.append("mandi_id", form.mandi_id);
      fd.append("reported_price", form.reported_price);
      if (form.variety_name) fd.append("variety_name", form.variety_name);
      if (form.notes) fd.append("notes", form.notes);
      if (form.receipt_photo) fd.append("receipt_photo", form.receipt_photo);

      const res = await api.post("/reports", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setMsg(res.data.message);
      setForm((p) => ({ ...p, reported_price: "", variety_name: "", notes: "", receipt_photo: null }));
      loadAll();
      refreshUser();
    } catch (error) {
      setErr(error.response?.data?.detail || "Could not submit report.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="h-6 w-6 text-agri-700" />
              <span>{t("nav.reports")}</span>
            </h1>
            <p className="text-sm text-slate-600">
              Submit verified local auction prices. Crowdsourced quotes remain labeled <strong>Unverified</strong> until approved by an administrator.
            </p>
          </div>
          <div className="agri-card px-4 py-2.5 flex items-center gap-2.5 bg-agri-50 border-agri-200">
            <Shield className="h-5 w-5 text-agri-800" />
            <div className="text-xs">
              <span className="text-slate-500 block">Your Trust Score</span>
              <span className="font-extrabold text-agri-900">
                {user?.trust_score?.score ?? 50}/100 ({user?.trust_score?.tier || "Standard"})
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="agri-card p-5 space-y-4">
          <h2 className="font-bold text-slate-900">Submit Local Mandi Price Report</h2>
          {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-900">{msg}</div>}
          {err && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700">{err}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-500">Crop</label>
              <select value={form.crop_id} onChange={(e) => setForm({ ...form, crop_id: e.target.value })} className="input-field mt-1">
                {crops.map((c) => (
                  <option key={c.id} value={c.id}>{(c.names_i18n && c.names_i18n[i18n.language]) || c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Mandi</label>
              <select value={form.mandi_id} onChange={(e) => setForm({ ...form, mandi_id: e.target.value })} className="input-field mt-1">
                {mandis.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Variety (optional)</label>
              <input
                value={form.variety_name}
                onChange={(e) => setForm({ ...form, variety_name: e.target.value })}
                className="input-field mt-1"
                placeholder="e.g., Hybrid / Byadgi"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Observed Price (₹/quintal) *</label>
              <input
                required
                type="number"
                min="1"
                value={form.reported_price}
                onChange={(e) => setForm({ ...form, reported_price: e.target.value })}
                className="input-field mt-1"
                placeholder="e.g., 2450"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-500">Optional Receipt Photo (JPG/PNG/WEBP)</label>
              <label className="mt-1 flex items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3.5 py-2.5 text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
                <Upload className="h-4 w-4 text-agri-700" />
                <span>{form.receipt_photo ? form.receipt_photo.name : "Attach APMC slip photo (max 5 MB)"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setForm({ ...form, receipt_photo: e.target.files?.[0] || null })}
                  className="hidden"
                />
              </label>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Additional Notes</label>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="input-field mt-1"
                placeholder="Quality grade, gate number, auction time..."
              />
            </div>
          </div>

          <button disabled={submitting} type="submit" className="btn-primary">
            {submitting ? "Submitting..." : "Submit Crowdsourced Report"}
          </button>
        </form>

        {/* Reports Feed */}
        <div className="space-y-3">
          <h2 className="font-bold text-slate-900">Recent Community Price Reports</h2>
          {reports.map((r) => (
            <div key={r.id} className="agri-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">
                    {r.crop_name} {r.variety_name ? `(${r.variety_name})` : ""} — {r.mandi_name}
                  </span>
                  <SourceBadge
                    sourceType={r.status === "approved" ? "crowdsourced" : "unverified"}
                    label={r.verification_badge}
                  />
                  {r.is_suspicious && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-xs font-bold text-red-700">
                      <AlertTriangle className="h-3 w-3" /> Flagged for Review
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  By {r.reporter_name} (Trust: {r.reporter_trust_score}/100 • {r.reporter_tier}) • {new Date(r.observed_at).toLocaleString()}
                </div>
                {r.notes && <p className="text-xs text-slate-700">{r.notes}</p>}
                {r.suspicious_reason && <p className="text-xs text-red-700 font-medium">{r.suspicious_reason}</p>}
              </div>
              <div className="text-left sm:text-right shrink-0">
                <div className="text-xl font-extrabold text-agri-900">₹{r.reported_price.toLocaleString()}/qtl</div>
                {r.receipt_image_url && (
                  <a href={`${API_ORIGIN}${r.receipt_image_url}`} target="_blank" rel="noreferrer" className="text-xs font-semibold text-agri-700 hover:underline">
                    View Receipt Photo
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
