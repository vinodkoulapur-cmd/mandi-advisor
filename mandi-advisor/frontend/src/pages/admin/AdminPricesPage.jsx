import React, { useEffect, useState } from "react";
import { Database, RefreshCw, Upload } from "lucide-react";
import api from "../../services/api";
import { AppLayout } from "../../components/Layout";

export default function AdminPricesPage() {
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [syncLogs, setSyncLogs] = useState([]);
  const [msg, setMsg] = useState("");
  const [csvFile, setCsvFile] = useState(null);
  const [form, setForm] = useState({
    crop_id: "",
    mandi_id: "",
    price_date: new Date().toISOString().slice(0, 10),
    min_price: "",
    modal_price: "",
    max_price: "",
    arrivals_tonnes: "",
    source_type: "official",
  });

  const load = async () => {
    const [cRes, mRes, oRes] = await Promise.all([
      api.get("/market/crops"),
      api.get("/market/mandis"),
      api.get("/admin/overview"),
    ]);
    setCrops(cRes.data);
    setMandis(mRes.data);
    setSyncLogs(oRes.data.recent_sync_logs || []);
    if (!form.crop_id && cRes.data.length) setForm((p) => ({ ...p, crop_id: String(cRes.data[0].id) }));
    if (!form.mandi_id && mRes.data.length) setForm((p) => ({ ...p, mandi_id: String(mRes.data[0].id) }));
  };

  useEffect(() => { load().catch(() => {}); }, []);

  const addPrice = async (e) => {
    e.preventDefault();
    setMsg("");
    try {
      await api.post("/admin/prices", {
        ...form,
        crop_id: Number(form.crop_id),
        mandi_id: Number(form.mandi_id),
        min_price: Number(form.min_price),
        modal_price: Number(form.modal_price),
        max_price: Number(form.max_price),
        arrivals_tonnes: form.arrivals_tonnes ? Number(form.arrivals_tonnes) : null,
      });
      setMsg("Market price record saved.");
    } catch (err) {
      setMsg(err.response?.data?.detail || "Error saving price.");
    }
  };

  const uploadCsv = async (e) => {
    e.preventDefault();
    if (!csvFile) return;
    const fd = new FormData();
    fd.append("file", csvFile);
    const res = await api.post("/admin/prices/import-csv", fd);
    setMsg(`CSV import ${res.data.status}: ${res.data.inserted || 0} inserted, ${res.data.skipped || 0} skipped.`);
    load();
  };

  const triggerSync = async () => {
    const res = await api.post("/admin/sync/datagov?state=Karnataka");
    setMsg(res.data.message || `Sync status: ${res.data.status}`);
    load();
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Database className="h-6 w-6 text-agri-700" />
            <span>Price Data Management &amp; Sync</span>
          </h1>
          <button onClick={triggerSync} className="btn-secondary !py-2 text-xs">
            <RefreshCw className="h-4 w-4" /> Sync data.gov.in (Karnataka)
          </button>
        </div>

        {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-medium text-emerald-900">{msg}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={addPrice} className="agri-card p-5 space-y-3">
            <h2 className="font-bold text-slate-900">Record Verified Price Entry</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select value={form.crop_id} onChange={(e) => setForm({ ...form, crop_id: e.target.value })} className="input-field">
                {crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={form.mandi_id} onChange={(e) => setForm({ ...form, mandi_id: e.target.value })} className="input-field">
                {mandis.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <input type="date" value={form.price_date} onChange={(e) => setForm({ ...form, price_date: e.target.value })} className="input-field" />
              <select value={form.source_type} onChange={(e) => setForm({ ...form, source_type: e.target.value })} className="input-field">
                <option value="official">Official Government</option>
                <option value="sample_demo">Sample Demo</option>
              </select>
              <input required type="number" placeholder="Min Price (₹)" value={form.min_price} onChange={(e) => setForm({ ...form, min_price: e.target.value })} className="input-field" />
              <input required type="number" placeholder="Modal Price (₹)" value={form.modal_price} onChange={(e) => setForm({ ...form, modal_price: e.target.value })} className="input-field" />
              <input required type="number" placeholder="Max Price (₹)" value={form.max_price} onChange={(e) => setForm({ ...form, max_price: e.target.value })} className="input-field" />
              <input type="number" placeholder="Arrivals (Tonnes)" value={form.arrivals_tonnes} onChange={(e) => setForm({ ...form, arrivals_tonnes: e.target.value })} className="input-field" />
            </div>
            <button type="submit" className="btn-primary">Save Price</button>
          </form>

          <form onSubmit={uploadCsv} className="agri-card p-5 space-y-4">
            <h2 className="font-bold text-slate-900">Import CSV Market Dataset</h2>
            <p className="text-xs text-slate-500">
              Columns: crop, mandi, variety, price_date (YYYY-MM-DD), min_price, max_price, modal_price, arrivals_tonnes
            </p>
            <input type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] || null)} className="input-field text-xs" />
            <button type="submit" className="btn-primary"><Upload className="h-4 w-4" /> Import CSV</button>
          </form>
        </div>

        <div className="agri-card p-5 space-y-3">
          <h2 className="font-bold text-slate-900">Synchronization Logs</h2>
          <div className="space-y-2 text-xs">
            {syncLogs.map((l) => (
              <div key={l.id} className="rounded-xl border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-bold">{l.data_source_code}</span> • <span className="uppercase font-semibold">{l.status}</span>
                  {l.error_message && <div className="text-red-600 mt-0.5">{l.error_message}</div>}
                </div>
                <div className="text-slate-500">
                  Inserted: {l.records_inserted} / Fetched: {l.records_fetched} • {new Date(l.started_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
