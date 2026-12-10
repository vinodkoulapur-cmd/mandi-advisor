import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { UserPlus } from "lucide-react";
import { SUPPORTED_LANGUAGES } from "../../i18n";
import { useAuth } from "../../context/AuthContext";
import { PublicLayout } from "../../components/Layout";

const CROP_OPTS = ["Tomato", "Onion", "Chilli", "Soybean", "Maize", "Sugarcane", "Cotton", "Groundnut", "Turmeric", "Potato"];

export default function RegisterPage() {
  const { t } = useTranslation();
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    mobile_number: "",
    email: "",
    password: "",
    location_name: "Belagavi",
    district: "Belagavi",
    state: "Karnataka",
    preferred_language: "en",
    land_size_acres: "",
    crop_preferences: ["Tomato", "Onion"],
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const toggleCrop = (name) => {
    setForm((prev) => ({
      ...prev,
      crop_preferences: prev.crop_preferences.includes(name)
        ? prev.crop_preferences.filter((c) => c !== name)
        : [...prev.crop_preferences, name],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = {
        ...form,
        email: form.email.trim() || null,
        mobile_number: form.mobile_number.trim() || null,
        land_size_acres: form.land_size_acres ? Number(form.land_size_acres) : null,
      };
      await register(payload);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.detail || "Registration failed. Please verify your details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-xl px-4 py-10">
        <div className="agri-card p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Farmer Registration</h1>
            <p className="text-sm text-slate-500 mt-1">
              Create your free account to get personalized mandi recommendations and price alerts.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="input-field"
                placeholder="e.g., Ramesh Patil"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Mobile Number</label>
                <input
                  value={form.mobile_number}
                  onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
                  className="input-field"
                  placeholder="9876543210"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Email (optional)</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-field"
                  placeholder="farmer@example.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Village / Town</label>
                <input
                  value={form.location_name}
                  onChange={(e) => setForm({ ...form, location_name: e.target.value })}
                  className="input-field"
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
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">State</label>
                <input
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Preferred Language</label>
                <select
                  value={form.preferred_language}
                  onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                  className="input-field"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeLabel} ({l.label})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Land Size (Acres, optional)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={form.land_size_acres}
                  onChange={(e) => setForm({ ...form, land_size_acres: e.target.value })}
                  className="input-field"
                  placeholder="e.g., 4.5"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Crops You Grow</label>
              <div className="flex flex-wrap gap-2">
                {CROP_OPTS.map((c) => {
                  const active = form.crop_preferences.includes(c);
                  return (
                    <button
                      type="button"
                      key={c}
                      onClick={() => toggleCrop(c)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                        active
                          ? "bg-agri-800 text-white border-agri-800"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Password * (min 6 chars)</label>
              <input
                required
                minLength={6}
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="input-field"
              />
            </div>

            <button disabled={loading} type="submit" className="btn-primary w-full">
              <UserPlus className="h-4 w-4" />
              {loading ? "Creating Account..." : t("nav.register")}
            </button>
          </form>

          <p className="text-center text-xs text-slate-500">
            Already registered?{" "}
            <Link to="/login" className="font-semibold text-agri-800 hover:underline">
              {t("nav.login")}
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
