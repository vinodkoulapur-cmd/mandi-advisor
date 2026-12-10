import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Info, Plus, Truck, Users } from "lucide-react";
import api from "../../services/api";
import { AppLayout } from "../../components/Layout";

export default function GroupSellingPage() {
  const { t, i18n } = useTranslation();
  const [groups, setGroups] = useState([]);
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [joinQty, setJoinQty] = useState({});
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    title: "",
    crop_id: "",
    preferred_mandi_id: "",
    origin_location: "Belagavi / Gokak Belt",
    origin_district: "Belagavi",
    target_quantity_quintals: 50,
    initial_quantity_quintals: 12,
    vehicle_type: "truck_10t",
    estimated_total_transport_cost: 4800,
    departure_date: "",
    notes: "",
  });

  const loadAll = async () => {
    const [gRes, cRes, mRes] = await Promise.all([
      api.get("/groups"),
      api.get("/market/crops"),
      api.get("/market/mandis"),
    ]);
    setGroups(gRes.data);
    setCrops(cRes.data);
    setMandis(mRes.data);
    if (!form.crop_id && cRes.data.length) setForm((p) => ({ ...p, crop_id: String(cRes.data[0].id) }));
    if (!form.preferred_mandi_id && mRes.data.length) setForm((p) => ({ ...p, preferred_mandi_id: String(mRes.data[0].id) }));
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const createGroup = async (e) => {
    e.preventDefault();
    setMsg("");
    await api.post("/groups", {
      ...form,
      crop_id: Number(form.crop_id),
      preferred_mandi_id: Number(form.preferred_mandi_id),
      target_quantity_quintals: Number(form.target_quantity_quintals),
      initial_quantity_quintals: Number(form.initial_quantity_quintals),
      estimated_total_transport_cost: Number(form.estimated_total_transport_cost),
    });
    setShowCreate(false);
    setMsg("Selling group created! Nearby farmers can now join.");
    loadAll();
  };

  const joinGroup = async (groupId) => {
    const qty = Number(joinQty[groupId] || 10);
    await api.post(`/groups/${groupId}/join`, { quantity_quintals: qty });
    setMsg(`Joined group with ${qty} quintals.`);
    loadAll();
  };

  const leaveGroup = async (groupId) => {
    await api.delete(`/groups/${groupId}/leave`);
    setMsg("Left selling group.");
    loadAll();
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <Users className="h-6 w-6 text-agri-700" />
              <span>{t("nav.groups")}</span>
            </h1>
            <p className="text-sm text-slate-600">
              Pool produce with nearby farmers growing the same crop to share truck hire and reduce per-quintal freight cost.
            </p>
          </div>
          <button onClick={() => setShowCreate(!showCreate)} className="btn-primary">
            <Plus className="h-4 w-4" /> Create Selling Group
          </button>
        </div>

        {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-medium text-emerald-900">{msg}</div>}

        {showCreate && (
          <form onSubmit={createGroup} className="agri-card p-5 space-y-4">
            <h2 className="font-bold text-slate-900">Start a New Collective Transport Group</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-500">Group Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="input-field mt-1"
                  placeholder="e.g., Gokak–Hubballi Tomato Load"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">Crop</label>
                <select value={form.crop_id} onChange={(e) => setForm({ ...form, crop_id: e.target.value })} className="input-field mt-1">
                  {crops.map((c) => (
                    <option key={c.id} value={c.id}>{(c.names_i18n && c.names_i18n[i18n.language]) || c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">Preferred Mandi</label>
                <select value={form.preferred_mandi_id} onChange={(e) => setForm({ ...form, preferred_mandi_id: e.target.value })} className="input-field mt-1">
                  {mandis.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">Pickup Area</label>
                <input value={form.origin_location} onChange={(e) => setForm({ ...form, origin_location: e.target.value })} className="input-field mt-1" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">Your Quantity (qtl)</label>
                <input type="number" min="1" required value={form.initial_quantity_quintals} onChange={(e) => setForm({ ...form, initial_quantity_quintals: e.target.value })} className="input-field mt-1" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">Target Group Load (qtl)</label>
                <input type="number" min="5" required value={form.target_quantity_quintals} onChange={(e) => setForm({ ...form, target_quantity_quintals: e.target.value })} className="input-field mt-1" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">Est. Total Shared Truck Cost (₹)</label>
                <input type="number" min="500" required value={form.estimated_total_transport_cost} onChange={(e) => setForm({ ...form, estimated_total_transport_cost: e.target.value })} className="input-field mt-1" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">Departure Date</label>
                <input type="date" value={form.departure_date} onChange={(e) => setForm({ ...form, departure_date: e.target.value })} className="input-field mt-1" />
              </div>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary">Create Group</button>
              <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {groups.map((g) => (
            <div key={g.id} className="agri-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-full bg-agri-50 border border-agri-200 px-2.5 py-0.5 text-xs font-bold text-agri-800">
                    {g.crop_name} → {g.preferred_mandi_name}
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1.5">{g.title}</h3>
                  <div className="text-xs text-slate-500">
                    Pickup: {g.origin_location} ({g.origin_district}) • Departure: {g.departure_date || "Flexible"}
                  </div>
                </div>
                <span className="rounded-lg bg-emerald-100 text-emerald-900 px-2.5 py-1 text-xs font-bold uppercase">
                  {g.status}
                </span>
              </div>

              {/* Pooled Quantity Progress */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Pooled: {g.total_pooled_quintals} / {g.target_quantity_quintals} Quintals</span>
                  <span>{g.fill_pct}% filled ({g.member_count} farmers)</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-agri-700 rounded-full" style={{ width: `${g.fill_pct}%` }} />
                </div>
              </div>

              {/* Savings Box */}
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-agri-50/70 border border-agri-100 p-3 text-xs">
                <div>
                  <span className="text-slate-500 block">Shared Rate</span>
                  <span className="font-extrabold text-agri-900 text-sm">₹{g.shared_cost_per_quintal}/qtl</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Est. Solo Rate</span>
                  <span className="font-bold text-slate-700 text-sm">₹{g.solo_cost_per_quintal_est}/qtl</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Est. Savings</span>
                  <span className="font-extrabold text-emerald-700 text-sm">₹{g.estimated_savings_per_quintal}/qtl</span>
                </div>
              </div>

              {/* Member List */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-600">Participating Farmers</div>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50 px-3">
                  {g.members.map((m) => (
                    <div key={m.id} className="py-2 flex justify-between text-xs">
                      <span className="font-semibold text-slate-800">{m.farmer_name} ({m.quantity_quintals} qtl)</span>
                      <span className="font-bold text-agri-800">Est. Share: ₹{m.estimated_transport_share.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Join / Leave */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="number"
                  min="1"
                  placeholder="Your qtl"
                  value={joinQty[g.id] ?? 10}
                  onChange={(e) => setJoinQty({ ...joinQty, [g.id]: e.target.value })}
                  className="input-field !w-28 !py-2 text-xs"
                />
                <button onClick={() => joinGroup(g.id)} className="btn-primary !py-2 !px-4 text-xs">
                  {g.is_member ? "Update My Quantity" : "Join Group"}
                </button>
                {g.is_member && (
                  <button onClick={() => leaveGroup(g.id)} className="btn-secondary !py-2 !px-3 text-xs text-red-700 border-red-300">
                    Leave
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-slate-100 border border-slate-200 p-4 flex items-start gap-2.5 text-xs text-slate-600">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Group selling helps farmers coordinate shared loads and estimate per-quintal transport savings. Mandi Advisor does not automatically book transport or process payments.
          </span>
        </div>
      </div>
    </AppLayout>
  );
}
