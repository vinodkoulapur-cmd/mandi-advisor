import React, { useEffect, useState } from "react";
import { MapPin, Plus } from "lucide-react";
import api from "../../services/api";
import { AppLayout } from "../../components/Layout";

export default function AdminMandisPage() {
  const [mandis, setMandis] = useState([]);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    name: "",
    code: "",
    district: "Belagavi",
    state: "Karnataka",
    latitude: "15.85",
    longitude: "74.50",
    commission_pct: 2.0,
    market_fee_pct: 1.0,
    hamali_per_quintal: 15.0,
    is_enam_enabled: true,
  });

  const load = () => api.get("/market/mandis").then((r) => setMandis(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);

  const addMandi = async (e) => {
    e.preventDefault();
    setMsg("");
    try {
      await api.post("/admin/mandis", {
        ...form,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        commission_pct: Number(form.commission_pct),
        market_fee_pct: Number(form.market_fee_pct),
        hamali_per_quintal: Number(form.hamali_per_quintal),
      });
      setMsg(`Added mandi: ${form.name}`);
      setForm({ ...form, name: "", code: "" });
      load();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Could not add mandi.");
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <MapPin className="h-6 w-6 text-agri-700" />
          <span>Mandi Management</span>
        </h1>
        {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-medium text-emerald-900">{msg}</div>}

        <form onSubmit={addMandi} className="agri-card p-5 space-y-3">
          <h2 className="font-bold text-slate-900">Register New APMC Mandi</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Mandi Name (e.g. Gadag APMC)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
            <input required placeholder="Mandi Code (e.g. KA-GDG-16)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="input-field" />
            <input required placeholder="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="input-field" />
            <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input-field" />
            <input required type="number" step="0.0001" placeholder="Latitude" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} className="input-field" />
            <input required type="number" step="0.0001" placeholder="Longitude" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} className="input-field" />
          </div>
          <button type="submit" className="btn-primary"><Plus className="h-4 w-4" /> Add Mandi</button>
        </form>

        <div className="agri-card p-5 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Mandi</th>
                <th className="py-2 px-3">Code</th>
                <th className="py-2 px-3">District / State</th>
                <th className="py-2 px-3">Fees</th>
                <th className="py-2 px-3">e-NAM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mandis.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 pr-3 font-bold">{m.name}</td>
                  <td className="py-2.5 px-3 text-xs font-mono">{m.code}</td>
                  <td className="py-2.5 px-3 text-xs">{m.district}, {m.state}</td>
                  <td className="py-2.5 px-3 text-xs">{m.commission_pct}% + {m.market_fee_pct}% + ₹{m.hamali_per_quintal}/qtl</td>
                  <td className="py-2.5 px-3 text-xs">{m.is_enam_enabled ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
