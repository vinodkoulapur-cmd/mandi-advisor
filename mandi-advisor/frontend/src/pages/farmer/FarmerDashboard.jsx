import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Award,
  Bell,
  Bookmark,
  Clock,
  Compass,
  Database,
  IndianRupee,
  MapPin,
  Sprout,
  TrendingUp,
} from "lucide-react";
import { fetchWithOfflineFallback } from "../../services/api";
import api from "../../services/api";
import { AppLayout } from "../../components/Layout";
import SourceBadge from "../../components/SourceBadge";

export default function FarmerDashboard() {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState(null);
  const [crops, setCrops] = useState([]);
  const [selectedCropId, setSelectedCropId] = useState("");
  const [cacheInfo, setCacheInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async (cropId) => {
    setLoading(true);
    try {
      const q = cropId ? `?crop_id=${cropId}` : "";
      const res = await fetchWithOfflineFallback(`dashboard_${cropId || "default"}`, () =>
        api.get(`/market/dashboard${q}`)
      );
      setData(res.data);
      setCacheInfo(res.fromCache ? res.cachedAt : null);
      if (!cropId && res.data?.selected_crop?.id) {
        setSelectedCropId(String(res.data.selected_crop.id));
      }
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get("/market/crops").then((r) => setCrops(r.data)).catch(() => {});
    loadDashboard("");
  }, []);

  const handleCropChange = (id) => {
    setSelectedCropId(id);
    loadDashboard(id);
  };

  const kpis = data?.kpis || {};
  const best = kpis.todays_best_mandi;
  const highest = kpis.highest_modal_price;
  const move = kpis.price_movement;

  return (
    <AppLayout>
      <div className="space-y-6">
        {cacheInfo && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm font-medium text-amber-900">
            Showing offline cached market snapshot saved on {new Date(cacheInfo).toLocaleString()}. Cached prices may not reflect today&apos;s auction.
          </div>
        )}

        {/* Header Banner */}
        <div className="agri-card p-6 bg-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {t("dashboard.welcome")}, {data?.farmer_name || "Farmer"}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-agri-50 border border-agri-200 px-3 py-1 text-xs font-semibold text-agri-800">
                <MapPin className="h-3.5 w-3.5" />
                {data?.location?.location_name || "Belagavi"}, {data?.location?.district || "Belagavi"}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              Weather-independent APMC market intelligence • Net profit ranked after transport, commission &amp; spoilage
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedCropId}
              onChange={(e) => handleCropChange(e.target.value)}
              className="input-field !w-auto min-w-[160px] font-semibold"
              aria-label="Select Dashboard Crop"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {(c.names_i18n && c.names_i18n[i18n.language]) || c.name} ({c.name})
                </option>
              ))}
            </select>
            <Link
              to={`/compare${selectedCropId ? `?crop=${selectedCropId}` : ""}`}
              className="btn-primary text-sm sm:text-base shadow-md"
            >
              <Compass className="h-5 w-5" />
              {t("dashboard.findBestMandiBtn")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* 6 Required KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="agri-card p-5 space-y-2 border-l-4 border-l-agri-700">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t("dashboard.todaysBestMandi")}</span>
              <Award className="h-4 w-4 text-agri-700" />
            </div>
            <div className="text-xl font-extrabold text-slate-900">
              {best ? best.mandi_name : loading ? "..." : "No Data"}
            </div>
            <div className="text-xs text-slate-500">
              {best ? `${best.district} • ${best.distance_km} km road distance` : "Select crop to view"}
            </div>
          </div>

          <div className="agri-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t("dashboard.highestModalPrice")}</span>
              <TrendingUp className="h-4 w-4 text-agri-600" />
            </div>
            <div className="text-2xl font-extrabold text-agri-800">
              {highest ? `₹${highest.modal_price.toLocaleString()}` : "—"}
              <span className="text-xs font-medium text-slate-500 ml-1">{t("common.perQuintal")}</span>
            </div>
            <div className="text-xs text-slate-500">
              {highest ? `At ${highest.mandi_name}` : "—"}
            </div>
          </div>

          <div className="agri-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t("dashboard.estimatedNetReturn")}</span>
              <IndianRupee className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900">
              {kpis.estimated_net_return_10qtl != null
                ? `₹${kpis.estimated_net_return_10qtl.toLocaleString()}`
                : "—"}
            </div>
            <div className="text-xs text-slate-500">After transport, APMC fees &amp; spoilage</div>
          </div>

          <div className="agri-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t("dashboard.priceMovement")}</span>
              {move?.delta >= 0 ? (
                <ArrowUpRight className="h-4 w-4 text-emerald-600" />
              ) : (
                <ArrowDownRight className="h-4 w-4 text-red-600" />
              )}
            </div>
            <div
              className={`text-2xl font-extrabold ${
                move?.delta > 0 ? "text-emerald-700" : move?.delta < 0 ? "text-red-600" : "text-slate-800"
              }`}
            >
              {move ? `${move.delta >= 0 ? "+" : ""}₹${move.delta.toLocaleString()}` : "—"}
            </div>
            <div className="text-xs text-slate-500">Compared with previous trading day</div>
          </div>

          <div className="agri-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t("dashboard.usableMandis")}</span>
              <Database className="h-4 w-4 text-agri-700" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900">
              {kpis.usable_mandis_count ?? 0}
            </div>
            <div className="text-xs text-slate-500">Verified markets reporting this crop</div>
          </div>

          <div className="agri-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t("dashboard.lastUpdated")}</span>
              <Clock className="h-4 w-4 text-slate-500" />
            </div>
            <div className="text-base font-bold text-slate-900">
              {kpis.last_updated ? new Date(kpis.last_updated).toLocaleString() : "—"}
            </div>
            <div className="text-xs text-slate-500">Timestamp of latest verified market sync</div>
          </div>
        </div>

        {/* Comparison Insight Banner */}
        {data?.comparison_insight && (
          <div className="rounded-2xl bg-agri-800 text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm sm:text-base font-semibold">
              {data.comparison_insight.message}
            </div>
            <Link
              to={`/compare?crop=${selectedCropId}`}
              className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-agri-900 hover:bg-agri-50 shrink-0"
            >
              Customize Quantity &amp; Vehicle →
            </Link>
          </div>
        )}

        {/* Recommended Mandis & Available Crops */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 agri-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">{t("dashboard.recommendedMandis")}</h2>
              <Link to="/compare" className="text-xs font-semibold text-agri-700 hover:underline">
                Full Calculator →
              </Link>
            </div>
            <div className="space-y-2.5">
              {(data?.recommended_mandis || []).map((m) => (
                <div
                  key={m.mandi_id}
                  className="rounded-xl border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:border-agri-300"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900">#{m.rank} {m.mandi_name}</span>
                      <SourceBadge sourceType={m.source_type} />
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {m.district} • {m.distance_km} km • Modal ₹{m.modal_price.toLocaleString()}/qtl • Transport ₹{m.transportation_cost.toLocaleString()}
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-base font-extrabold text-agri-800">
                      ₹{m.net_return.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-500">Est. Net (10 qtl)</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 agri-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">{t("dashboard.availableCrops")}</h2>
              <Link to="/crops" className="text-xs font-semibold text-agri-700 hover:underline">
                Explore All →
              </Link>
            </div>
            <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto pr-1">
              {(data?.available_crop_prices || []).map((c) => (
                <div key={c.crop_id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {(c.names_i18n && c.names_i18n[i18n.language]) || c.crop_name}
                    </div>
                    <div className="text-xs text-slate-500">{c.mandi_name}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-sm text-slate-900">
                      ₹{c.modal_price.toLocaleString()}/qtl
                    </div>
                    <div
                      className={`text-xs font-semibold ${
                        c.delta >= 0 ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {c.delta >= 0 ? "+" : ""}₹{c.delta}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Widgets: Saved Mandis, Recently Viewed Crops, Alerts, Recommendations */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="agri-card p-4 space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <Bookmark className="h-4 w-4 text-agri-700" />
              <span>{t("dashboard.savedMandis")}</span>
            </div>
            <div className="space-y-2">
              {(data?.saved_mandis || []).length === 0 ? (
                <p className="text-xs text-slate-500">No saved mandis yet.</p>
              ) : (
                data.saved_mandis.map((m) => (
                  <div key={m.id} className="rounded-lg bg-slate-50 p-2.5 text-xs flex justify-between">
                    <span className="font-semibold text-slate-800">{m.name}</span>
                    <span className="font-bold text-agri-800">
                      {m.latest_modal_price ? `₹${m.latest_modal_price.toLocaleString()}` : "—"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="agri-card p-4 space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <Sprout className="h-4 w-4 text-agri-700" />
              <span>{t("dashboard.recentlyViewed")}</span>
            </div>
            <div className="space-y-2">
              {(data?.recently_viewed_crops || []).map((c) => (
                <Link
                  key={c.id}
                  to={`/crops?crop=${c.id}`}
                  className="rounded-lg bg-slate-50 p-2.5 text-xs flex justify-between hover:bg-agri-50"
                >
                  <span className="font-semibold text-slate-800">
                    {(c.names_i18n && c.names_i18n[i18n.language]) || c.name}
                  </span>
                  <span className="font-bold text-agri-800">
                    {c.top_modal_price ? `₹${c.top_modal_price.toLocaleString()}` : "—"}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="agri-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                <Bell className="h-4 w-4 text-amber-600" />
                <span>{t("dashboard.activeAlerts")}</span>
              </div>
              <Link to="/alerts" className="text-xs text-agri-700 font-semibold">Manage</Link>
            </div>
            <div className="space-y-2">
              {(data?.active_alerts || []).length === 0 ? (
                <p className="text-xs text-slate-500">No active alerts.</p>
              ) : (
                data.active_alerts.map((a) => (
                  <div key={a.id} className="rounded-lg bg-amber-50/70 p-2.5 text-xs">
                    <div className="font-bold text-slate-800">{a.crop_name} • {a.mandi_name}</div>
                    <div className="text-slate-600">Notify when {a.condition} ₹{a.target_price.toLocaleString()}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="agri-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                <Compass className="h-4 w-4 text-agri-700" />
                <span>{t("dashboard.recentRecommendations")}</span>
              </div>
              <Link to="/recommendations" className="text-xs text-agri-700 font-semibold">Analyze</Link>
            </div>
            <div className="space-y-2">
              {(data?.recent_recommendations || []).length === 0 ? (
                <p className="text-xs text-slate-500">Run Sell or Wait analysis to see advice here.</p>
              ) : (
                data.recent_recommendations.map((r) => (
                  <div key={r.id} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                    <span className="font-bold text-agri-800">{r.decision.replaceAll("_", " ")}</span>
                    <div className="text-slate-600 line-clamp-2 mt-0.5">{r.explanation}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
