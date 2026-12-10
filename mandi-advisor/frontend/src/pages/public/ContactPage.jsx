import React, { useState } from "react";
import { CheckCircle2, Mail, MapPin, Phone } from "lucide-react";
import api from "../../services/api";
import { PublicLayout } from "../../components/Layout";

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", contact: "", district: "Belagavi", message: "" });
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const res = await api.post("/public/contact", form);
      setStatus({ type: "ok", text: res.data.message });
      setForm({ name: "", contact: "", district: "Belagavi", message: "" });
    } catch (err) {
      setStatus({ type: "err", text: err.response?.data?.detail || "Unable to send message." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-5">
          <h1 className="text-3xl font-extrabold text-slate-900">Contact Mandi Advisor</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Have questions about local APMC markets, adding your district, or farmer group onboarding? Reach out to our team.
          </p>
          <div className="space-y-3 text-sm text-slate-700">
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-agri-700" />
              <span>Belagavi &amp; Gokak Agri-Tech Hub, Karnataka 590001</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-5 w-5 text-agri-700" />
              <span>Farmer Helpline: +91-831-2405100</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-agri-700" />
              <span>support@mandiadvisor.in</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="md:col-span-7 agri-card p-6 space-y-4">
          {status && (
            <div
              className={`rounded-xl p-3 text-sm font-medium flex items-center gap-2 ${
                status.type === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"
              }`}
            >
              {status.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span>{status.text}</span>
            </div>
          )}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Your Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-field"
              placeholder="e.g., Ramesh Patil"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Mobile or Email</label>
              <input
                required
                value={form.contact}
                onChange={(e) => setForm({ ...form, contact: e.target.value })}
                className="input-field"
                placeholder="9876543210"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">District</label>
              <input
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Message</label>
            <textarea
              required
              rows={4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="input-field"
              placeholder="Tell us how we can help..."
            />
          </div>
          <button disabled={loading} type="submit" className="btn-primary w-full">
            {loading ? "Sending..." : "Send Message"}
          </button>
        </form>
      </div>
    </PublicLayout>
  );
}
