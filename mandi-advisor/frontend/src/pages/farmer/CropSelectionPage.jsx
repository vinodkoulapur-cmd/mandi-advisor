import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Bookmark, Filter, Search, Sprout } from "lucide-react";
import api, { fetchWithOfflineFallback } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { AppLayout } from "../../components/Layout";
import SourceBadge from "../../components/SourceBadge";

export default function CropSelectionPage() {
  const { t, i18n } = useTranslation();
  const { user, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();

  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [filters, setFilters] = useState({
    crop_id: searchParams.get("crop") || "",
    state: "",
    district: "",
    mandi_id: "",
    price_date: "",
    min_price: "",
    max_price: "",
    sort_by: "modal_price_desc",
    include_unverified: false,
  });
  const [result, setResult] = useState({ count: 0, records: [], missing_data: [] });
  const [loading, setLoading] = useState(true);
  const [cacheInfo, setCacheInfo] = useState(null);

  useEffect(() => {
    api.get("/market/crops").then((r) => setCrops(r.data)).catch(() => {});
    api.get("/market/mandis").then((r) => setMandis(r.data)).catch(() => {});
  }, []);

  const loadPrices = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== "" && v !== false && v !== null) params.append(k, String(v));
    });
    if (filters.include_unverified) params.set("include_unverified", "true");
    if (user?.profile?.latitude) params.set("origin_lat", String(user.profile.latitude));
    if (user?.profile?.longitude) params.set("origin_lng", String(user.profile.longitude));

    try {
      const qs = params.toString();
      const res = await fetchWithOfflineFallback(`prices_${qs}`, () =>
        api.get(`/market/prices?${qs}`)
      );
      setResult(res.data);
      setCacheInfo(res.fromCache ? res.cachedAt : null);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPrices();
  }, [filters]);

  const toggleSaveMandi = async (mandiId) => {
    try {
      await api.post(`/market/saved-mandis/${mandiId}`);
      refreshUser();
    } catch {
      // ignore
    }
  };

  const savedIds = user?.preferences?.saved_mandi_ids || [];
  const states = [...new Set(mandis.map((m) => m.state))];
  const districts = [
    ...new Set(mandis.filter((m) => !filters.state || m.state === filters.state).map((m) => m.district)),
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">{t("nav.cropSelection")}</h1>
            <p className="text-sm text-slate-600">
              Filter by crop, state, district, mandi, date, and price range. Missing or delayed quotes are clearly flagged.
            </p>
          </div>
          <Link to="/compare" className="btn-primary !py-2.5 text-sm">
            Calculate Net Profit →
          </Link>
        </div>

        {cacheInfo && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs font-semibold text-amber-900">
            Offline Mode: Showing cached market prices saved at {new Date(cacheInfo).toLocaleString()}.
          </div>
        )}

        {/* Quick Crop Pills */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilters({ ...filters, crop_id: "" })}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold border ${
              !filters.crop_id
                ? "bg-agri-800 text-white border-agri-800"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            All Crops
          </button>
          {crops.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilters({ ...filters, crop_id: String(c.id) })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold border ${
                String(filters.crop_id) === String(c.id)
                  ? "bg-agri-800 text-white border-agri-800"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-agri-50"
              }`}
            >
              {(c.names_i18n && c.names_i18n[i18n.language]) || c.name}
            </button>
          ))}
        </div>

        {/* Filters Grid */}
        <div className="agri-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-500">State</label>
            <select
              value={filters.state}
              onChange={(e) => setFilters({ ...filters, state: e.target.value, district: "", mandi_id: "" })}
              className="input-field mt-1"
            >
              <option value="">All States</option>
              {states.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">District</label>
            <select
              value={filters.district}
              onChange={(e) => setFilters({ ...filters, district: e.target.value, mandi_id: "" })}
              className="input-field mt-1"
            >
              <option value="">All Districts</option>
              {districts.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Mandi</label>
            <select
              value={filters.mandi_id}
              onChange={(e) => setFilters({ ...filters, mandi_id: e.target.value })}
              className="input-field mt-1"
            >
              <option value="">All Mandis</option>
              {mandis
                .filter((m) => (!filters.state || m.state === filters.state) && (!filters.district || m.district === filters.district))
                .map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">{t("common.sortBy")}</label>
            <select
              value={filters.sort_by}
              onChange={(e) => setFilters({ ...filters, sort_by: e.target.value })}
              className="input-field mt-1 font-semibold"
            >
              <option value="modal_price_desc">Highest Modal Price</option>
              <option value="net_return_desc">Highest Estimated Net Return</option>
              <option value="distance_asc">Shortest Distance</option>
              <option value="transport_asc">Lowest Transport Expense</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Price Date</label>
            <input
              type="date"
              value={filters.price_date}
              onChange={(e) => setFilters({ ...filters, price_date: e.target.value })}
              className="input-field mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Min Price (₹)</label>
            <input
              type="number"
              value={filters.min_price}
              onChange={(e) => setFilters({ ...filters, min_price: e.target.value })}
              className="input-field mt-1"
              placeholder="e.g. 1500"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Max Price (₹)</label>
            <input
              type="number"
              value={filters.max_price}
              onChange={(e) => setFilters({ ...filters, max_price: e.target.value })}
              className="input-field mt-1"
              placeholder="e.g. 8000"
            />
          </div>
          <div className="flex items-end pb-1">
            <button
              onClick={() =>
                setFilters({
                  crop_id: "",
                  state: "",
                  district: "",
                  mandi_id: "",
                  price_date: "",
                  min_price: "",
                  max_price: "",
                  sort_by: "modal_price_desc",
                  include_unverified: false,
                })
              }
              className="btn-secondary w-full !py-2.5 text-xs"
            >
              Reset Filters
            </button>
          </div>
        </div>

        {/* Results */}
        {loading ? (
          <div className="agri-card p-8 text-center text-slate-500">{t("status.loading")}</div>
        ) : result.records.length === 0 ? (
          <div className="agri-card p-8 text-center text-slate-500">{t("status.noData")}</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {result.records.map((r) => {
              const isSaved = savedIds.includes(r.mandi_id);
              return (
                <div key={`${r.crop_id}-${r.mandi_id}`} className="agri-card-hover p-5 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold uppercase text-agri-700">
                          {(r.names_i18n && r.names_i18n[i18n.language]) || r.crop_name}
                          {r.variety ? ` (${r.variety})` : ""}
                        </span>
                        <h3 className="font-bold text-base text-slate-900">{r.mandi_name}</h3>
                        <div className="text-xs text-slate-500">
                          {r.district}, {r.state} • {r.distance_km} km
                        </div>
                      </div>
                      <button
                        onClick={() => toggleSaveMandi(r.mandi_id)}
                        className={`rounded-lg p-1.5 border ${
                          isSaved ? "bg-agri-50 border-agri-300 text-agri-800" : "border-slate-200 text-slate-400"
                        }`}
                        title="Save Mandi"
                      >
                        <Bookmark className="h-4 w-4" fill={isSaved ? "currentColor" : "none"} />
                      </button>
                    </div>

                    <div className="flex items-baseline justify-between pt-1">
                      <div>
                        <span className="text-2xl font-extrabold text-agri-900">
                          ₹{r.modal_price.toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">/ qtl modal</span>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          r.price_change >= 0 ? "text-emerald-700" : "text-red-600"
                        }`}
                      >
                        {r.price_change >= 0 ? "+" : ""}₹{r.price_change}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                      <div>
                        <span className="text-slate-500 block">Min</span>
                        <span className="font-bold">₹{r.min_price.toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Max</span>
                        <span className="font-bold">₹{r.max_price.toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Arrivals</span>
                        <span className="font-bold">{r.arrivals_tonnes ? `${r.arrivals_tonnes} T` : "N/A"}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <SourceBadge sourceType={r.is_verified ? r.source_type : "unverified"} label={r.source_label} />
                      {r.is_delayed && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          <AlertTriangle className="h-3 w-3" /> Delayed ({r.days_since_update}d old)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-2.5 flex items-center justify-between text-xs text-slate-500">
                    <span>Date: {r.price_date}</span>
                    <Link
                      to={`/compare?crop=${r.crop_id}`}
                      className="font-bold text-agri-800 hover:underline"
                    >
                      Est. Net: ₹{r.estimated_net_return.toLocaleString()} →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Missing Market Data Section */}
        {result.missing_data && result.missing_data.length > 0 && (
          <div className="agri-card p-5 bg-amber-50/60 border-amber-200 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-amber-900">
              <AlertTriangle className="h-4 w-4" />
              <span>Mandis With Missing Data for Current Filter ({result.missing_data.length})</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs text-amber-800">
              {result.missing_data.map((m) => (
                <div key={m.mandi_id} className="rounded-lg bg-white/80 border border-amber-200 p-2.5">
                  <span className="font-bold">{m.mandi_name}</span> ({m.district}) — {m.message}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
