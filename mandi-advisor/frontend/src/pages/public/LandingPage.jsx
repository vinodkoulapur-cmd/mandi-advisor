import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  BarChart3,
  Calculator,
  CheckCircle2,
  Compass,
  MapPin,
  Mic,
  ShieldAlert,
  Sprout,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../../services/api";
import { PublicLayout } from "../../components/Layout";
import SourceBadge from "../../components/SourceBadge";

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    api
      .get("/public/overview")
      .then((res) => setOverview(res.data))
      .catch(() => {});
  }, []);

  const previewChartData = (overview?.preview_comparison || []).map((c) => ({
    name: c.mandi_name.replace(" APMC", ""),
    gross: Math.round(c.gross_revenue),
    net: Math.round(c.net_return),
  }));

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-agri-50 border border-agri-200 px-3.5 py-1.5 text-xs font-semibold text-agri-800">
              <Sprout className="h-4 w-4 text-agri-600" />
              {t("hero.badge")}
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
              {t("hero.title")}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              {t("hero.subtitle")}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/compare" className="btn-primary text-base px-6 py-3.5">
                {t("hero.primaryBtn")}
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link to="/how-it-works" className="btn-secondary text-base px-6 py-3.5">
                {t("hero.secondaryBtn")}
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 max-w-lg">
              <div>
                <div className="text-2xl font-extrabold text-agri-800">
                  {overview?.total_mandis || 15}+
                </div>
                <div className="text-xs font-medium text-slate-500">Karnataka & Regional APMCs</div>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-agri-800">
                  {overview?.total_crops || 10}
                </div>
                <div className="text-xs font-medium text-slate-500">Key Crops Tracked</div>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-agri-800">5</div>
                <div className="text-xs font-medium text-slate-500">Indian Languages</div>
              </div>
            </div>
          </div>

          {/* Live Product Mockup Card */}
          <div className="lg:col-span-5">
            <div className="agri-card p-5 sm:p-6 bg-[#f9fbf8] border-agri-200 shadow-md space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-agri-700">
                    Live Mandi Net Profit Preview
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    Tomato (10 Quintals from Belagavi)
                  </h3>
                </div>
                <SourceBadge sourceType="sample_demo" />
              </div>

              <div className="space-y-2.5">
                {(overview?.preview_comparison || []).slice(0, 3).map((m, idx) => (
                  <div
                    key={m.mandi_id}
                    className={`rounded-xl p-3.5 border flex items-center justify-between ${
                      idx === 0
                        ? "bg-agri-800 text-white border-agri-900"
                        : "bg-white text-slate-800 border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <span>#{m.rank} {m.mandi_name}</span>
                        {idx === 0 && (
                          <span className="rounded-full bg-agri-500/30 px-2 py-0.5 text-[10px] font-bold">
                            BEST NET RETURN
                          </span>
                        )}
                      </div>
                      <div className={`text-xs mt-0.5 ${idx === 0 ? "text-agri-100" : "text-slate-500"}`}>
                        Modal ₹{m.modal_price.toLocaleString()}/qtl • {m.distance_km} km • Deductions ₹{m.total_deductions.toLocaleString()}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-extrabold">
                        ₹{m.net_return.toLocaleString()}
                      </div>
                      <div className={`text-[11px] ${idx === 0 ? "text-agri-200" : "text-slate-400"}`}>
                        Net Return
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {overview?.preview_insight && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-900">
                  {overview.preview_insight.message}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Problem Faced by Farmers */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Why Highest Headline Price Doesn&apos;t Always Mean Highest Profit
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Small and marginal farmers often lose 10–25% of expected income to hidden transport, commission, hamali, and spoilage costs.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: ShieldAlert,
              title: "Hidden Transport & Spoilage Loss",
              desc: "A distant mandi offering ₹200/qtl more can yield less net money once extra diesel, truck rent, and transit spoilage are deducted.",
            },
            {
              icon: TrendingUp,
              title: "Uncertain Sell-or-Wait Timing",
              desc: "Without historical price context and storage-cost math, farmers struggle to know whether to sell today or wait a few days.",
            },
            {
              icon: Mic,
              title: "Language & Complexity Barriers",
              desc: "Complex English portals are hard to use on smartphones. Farmers need simple local-language insights in Kannada, Hindi, Marathi, and Telugu.",
            },
          ].map((item) => (
            <div key={item.title} className="agri-card p-6 space-y-3">
              <div className="h-11 w-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <item.icon className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How Mandi Advisor Works */}
      <section className="bg-white border-y border-slate-200 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              How Mandi Advisor Works in 4 Simple Steps
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { step: "1", title: "Select Crop & Quantity", desc: "Choose from Tomato, Onion, Chilli, Soybean, Maize, and more in your language." },
              { step: "2", title: "Add Location & Vehicle", desc: "Auto-estimate road distance via OpenStreetMap routing and freight charges." },
              { step: "3", title: "Compare Real Net Profit", desc: "Backend deducts transport, APMC fees, hamali, and spoilage to rank mandis." },
              { step: "4", title: "Check AI Forecast & Sell/Wait", desc: "Review ML trend estimates, risk factors, or join a local selling group." },
            ].map((s) => (
              <div key={s.step} className="rounded-2xl border border-slate-200 bg-[#f9fbf8] p-5">
                <div className="h-9 w-9 rounded-full bg-agri-800 text-white font-bold flex items-center justify-center text-sm mb-3">
                  {s.step}
                </div>
                <h3 className="font-bold text-slate-900">{s.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Features + Analytics Preview */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-5">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Complete Decision Support Built for Real Mandis
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: Calculator, title: "Net Profit Engine", desc: "Exact breakdown of gross revenue vs transport, commission & spoilage." },
              { icon: MapPin, title: "OSM Road Routing", desc: "Road distance & travel time across Belagavi, Gokak, Hubballi & more." },
              { icon: BarChart3, title: "ML Price Forecasting", desc: "Moving Average, Linear Regression, Random Forest & XGBoost with MAPE." },
              { icon: Compass, title: "Sell or Wait Engine", desc: "Perishability-aware advice weighing storage costs vs projected gain." },
              { icon: Users, title: "Group Selling Pools", desc: "Combine loads with nearby farmers to cut per-quintal freight cost." },
              { icon: CheckCircle2, title: "Offline PWA Ready", desc: "Access cached mandi prices on low-connectivity farm roads." },
            ].map((f) => (
              <div key={f.title} className="agri-card p-4 flex gap-3 items-start">
                <div className="rounded-lg bg-agri-50 p-2 text-agri-700 shrink-0">
                  <f.icon className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">{f.title}</h4>
                  <p className="text-xs text-slate-600 mt-0.5">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recharts Preview */}
        <div className="lg:col-span-6 agri-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900">Gross Sale vs Net Return Comparison</h3>
              <p className="text-xs text-slate-500">10 Quintals Tomato • Belagavi Origin (₹)</p>
            </div>
            <Link to="/analytics" className="text-xs font-semibold text-agri-700 hover:underline">
              Open Analytics →
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={previewChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="gross" name="Gross Sale (₹)" fill="#8ec89e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="net" name="Net Return (₹)" fill="#166534" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Kannada & Multilingual Voice Assistant Highlight */}
      <section className="bg-agri-900 text-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-agri-800 px-3 py-1 text-xs font-semibold text-agri-200">
              <Mic className="h-3.5 w-3.5" />
              Kannada • Hindi • Marathi • Telugu • English
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Ask in Your Own Language — Get Verified Mandi Answers
            </h2>
            <p className="text-agri-100 text-sm sm:text-base leading-relaxed">
              No typing needed. Tap the microphone button, ask about today&apos;s crop rates or best nearby mandi in Kannada or Hindi, and hear spoken profit guidance powered by real market data.
            </p>
            <Link
              to="/voice"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-agri-900 hover:bg-agri-50"
            >
              <Mic className="h-4 w-4" />
              Try Voice Assistant Now
            </Link>
          </div>
          <div className="rounded-2xl bg-agri-800/80 border border-agri-700 p-6 space-y-4">
            <div className="rounded-xl bg-white/10 p-4">
              <div className="text-xs text-agri-200 font-semibold mb-1">Farmer Voice Query (ಕನ್ನಡ):</div>
              <p className="text-base font-bold">
                &ldquo;ಇವತ್ತು ಟೊಮೇಟೊಗೆ ಯಾವ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಹೆಚ್ಚು ಬೆಲೆ ಇದೆ?&rdquo;
              </p>
            </div>
            <div className="rounded-xl bg-white text-slate-900 p-4">
              <div className="text-xs text-agri-700 font-bold mb-1">Mandi Advisor Spoken Reply:</div>
              <p className="text-sm font-medium leading-relaxed">
                &ldquo;ನಿಮ್ಮ ಹತ್ತಿರದ ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ ಹೋಲಿಸಿದಾಗ, ಸಾರಿಗೆ ವೆಚ್ಚ ಕಡಿತಗೊಳಿಸಿದ ನಂತರ ಹುಬ್ಬಳ್ಳಿ / ಬೆಂಗಳೂರು ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಹೆಚ್ಚಿನ ಲಾಭ ಸಿಗಬಹುದು.&rdquo;
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Crops */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Supported Crops Across Karnataka &amp; India
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Includes live comparison, historical charts, spoilage profiles, and forecasting.
            </p>
          </div>
          <Link to="/crops-info" className="text-sm font-semibold text-agri-800 hover:underline">
            View All Crops →
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
          {(overview?.crops || []).slice(0, 10).map((c) => (
            <Link
              key={c.id}
              to={`/compare?crop=${c.id}`}
              className="agri-card-hover p-4 text-center space-y-1.5"
            >
              <div className="mx-auto h-10 w-10 rounded-full bg-agri-50 text-agri-700 flex items-center justify-center font-bold">
                <Sprout className="h-5 w-5" />
              </div>
              <div className="font-bold text-slate-900 text-sm">
                {(c.names_i18n && c.names_i18n[i18n.language]) || c.name}
              </div>
              <div className="text-xs text-slate-500">{c.name} • {c.category}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <div className="rounded-3xl bg-agri-800 text-white p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Ready to Find Your Most Profitable Mandi Today?
            </h2>
            <p className="mt-2 text-agri-100 text-sm sm:text-base max-w-xl">
              Register free as a farmer to save your mandis, set price alerts, join local transport groups, and track net profit.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/register" className="rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-agri-900 hover:bg-agri-50">
              Create Free Farmer Account
            </Link>
            <Link to="/login" className="rounded-xl border border-agri-400 px-6 py-3.5 text-sm font-bold text-white hover:bg-agri-700">
              {t("nav.login")}
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
