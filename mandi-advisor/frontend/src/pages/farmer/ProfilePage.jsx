import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Shield, User } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { AppLayout } from "../../components/Layout";

const CROP_LIST = ["Tomato", "Onion", "Chilli", "Soybean", "Maize", "Sugarcane", "Cotton", "Groundnut", "Turmeric", "Potato"];

export default function ProfilePage() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();

  const [form, setForm] = useState({
    full_name: user?.full_name || "",
    location_name: user?.profile?.location_name || "Belagavi",
    taluk: user?.profile?.taluk || "",
    district: user?.profile?.district || "Belagavi",
    state: user?.profile?.state || "Karnataka",
    latitude: user?.profile?.latitude || 15.8497,
    longitude: user?.profile?.longitude || 74.4977,
    land_size_acres: user?.profile?.land_size_acres ?? "",
    default_vehicle_type: user?.profile?.default_vehicle_type || "mini_truck",
    crop_preferences: user?.profile?.crop_preferences || [],
  });
  const [savedMsg, setSavedMsg] = useState("");

  const toggleCrop = (c) => {
    setForm((p) => ({
      ...p,
      crop_preferences: p.crop_preferences.includes(c)
        ? p.crop_preferences.filter((x) => x !== c)
        : [...p.crop_preferences, c],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSavedMsg("");
    const res = await api.put("/auth/profile", {
      ...form,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      land_size_acres: form.land_size_acres !== "" ? Number(form.land_size_acres) : null,
    });
    setUser(res.data);
    setSavedMsg("Profile updated successfully.");
  };

  return (
    <AppLayout>
      <div className="max-w-3xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <User className="h-6 w-6 text-agri-700" />
            <span>{t("nav.profile")}</span>
          </h1>
          <div className="agri-card px-4 py-2 flex items-center gap-2 text-xs bg-agri-50 border-agri-200">
            <Shield className="h-4 w-4 text-agri-700" />
            <span>
              Trust Score: <strong>{user?.trust_score?.score ?? 50}/100</strong> ({user?.trust_score?.tier})
            </span>
          </div>
        </div>

        {savedMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-medium text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" /> {savedMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="agri-card p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-500">Full Name</label>
              <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-field mt-1" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Mobile / Email</label>
              <input disabled value={user?.mobile_number || user?.email || ""} className="input-field mt-1 bg-slate-50 text-slate-500" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Village / Town</label>
              <input value={form.location_name} onChange={(e) => setForm({ ...form, location_name: e.target.value })} className="input-field mt-1" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Taluk</label>
              <input value={form.taluk} onChange={(e) => setForm({ ...form, taluk: e.target.value })} className="input-field mt-1" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">District</label>
              <input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="input-field mt-1" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">State</label>
              <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input-field mt-1" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Land Size (Acres)</label>
              <input type="number" step="0.5" value={form.land_size_acres} onChange={(e) => setForm({ ...form, land_size_acres: e.target.value })} className="input-field mt-1" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Default Vehicle</label>
              <select value={form.default_vehicle_type} onChange={(e) => setForm({ ...form, default_vehicle_type: e.target.value })} className="input-field mt-1">
                <option value="tractor">Tractor Trolley</option>
                <option value="pickup_van">Pickup Van</option>
                <option value="mini_truck">Mini Truck</option>
                <option value="truck_10t">10-Ton Truck</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-500 block mb-2">Preferred Crops</label>
            <div className="flex flex-wrap gap-2">
              {CROP_LIST.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => toggleCrop(c)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                    form.crop_preferences.includes(c)
                      ? "bg-agri-800 text-white border-agri-800"
                      : "bg-white text-slate-700 border-slate-300"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="btn-primary">{t("common.save")}</button>
        </form>
      </div>
    </AppLayout>
  );
}
