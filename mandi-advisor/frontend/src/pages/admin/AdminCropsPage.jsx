import React, { useEffect, useState } from "react";
import { Plus, Sprout } from "lucide-react";
import api from "../../services/api";
import { AppLayout } from "../../components/Layout";

export default function AdminCropsPage() {
  const [crops, setCrops] = useState([]);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    name: "",
    category: "Vegetable",
    kn: "",
    hi: "",
    perishability: "medium",
    shelf_life_days: 14,
    default_spoilage_pct: 3.0,
    storage_cost_per_quintal_day: 15.0,
    description: "",
  });

  const load = () => api.get("/market/crops").then((r) => setCrops(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);

  const addCrop = async (e) => {
    e.preventDefault();
    setMsg("");
    try {
      await api.post("/admin/crops", {
        name: form.name,
        category: form.category,
        names_i18n: { kn: form.kn || form.name, hi: form.hi || form.name },
        perishability: form.perishability,
        shelf_life_days: Number(form.shelf_life_days),
        default_spoilage_pct: Number(form.default_spoilage_pct),
        storage_cost_per_quintal_day: Number(form.storage_cost_per_quintal_day),
        description: form.description,
      });
      setMsg(`Added crop: ${form.name}`);
      setForm({ name: "", category: "Vegetable", kn: "", hi: "", perishability: "medium", shelf_life_days: 14, default_spoilage_pct: 3.0, storage_cost_per_quintal_day: 15.0, description: "" });
      load();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Could not add crop.");
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Sprout className="h-6 w-6 text-agri-700" />
          <span>Crop Management</span>
        </h1>

        {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-medium text-emerald-900">{msg}</div>}

        <form onSubmit={addCrop} className="agri-card p-5 space-y-3">
          <h2 className="font-bold text-slate-900">Add New Crop</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Crop Name (English)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
            <input placeholder="Kannada Name (ಕನ್ನಡ)" value={form.kn} onChange={(e) => setForm({ ...form, kn: e.target.value })} className="input-field" />
            <input placeholder="Hindi Name (हिन्दी)" value={form.hi} onChange={(e) => setForm({ ...form, hi: e.target.value })} className="input-field" />
            <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-field" />
            <select value={form.perishability} onChange={(e) => setForm({ ...form, perishability: e.target.value })} className="input-field">
              <option value="high">High Perishability</option>
              <option value="medium">Medium Perishability</option>
              <option value="low">Low Perishability</option>
            </select>
            <input type="number" placeholder="Shelf life (days)" value={form.shelf_life_days} onChange={(e) => setForm({ ...form, shelf_life_days: e.target.value })} className="input-field" />
          </div>
          <button type="submit" className="btn-primary"><Plus className="h-4 w-4" /> Add Crop</button>
        </form>

        <div className="agri-card p-5 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Crop</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">Perishability</th>
                <th className="py-2 px-3">Shelf Life</th>
                <th className="py-2 px-3">Spoilage %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {crops.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-3 font-bold">{c.name}</td>
                  <td className="py-2.5 px-3">{c.category}</td>
                  <td className="py-2.5 px-3 capitalize">{c.perishability}</td>
                  <td className="py-2.5 px-3">{c.shelf_life_days} days</td>
                  <td className="py-2.5 px-3">{c.default_spoilage_pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
