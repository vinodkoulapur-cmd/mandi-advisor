import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Calculator, Compass, MapPin, TrendingUp } from "lucide-react";
import { PublicLayout } from "../../components/Layout";

export default function HowItWorksPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-10">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900">
            How Mandi Advisor Calculates Your Best Market
          </h1>
          <p className="mt-2 text-base text-slate-600">
            Transparent engineering behind net profit ranking, road routing, ML forecasting, and sell-or-wait guidance.
          </p>
        </div>

        <div className="agri-card p-6 sm:p-8 space-y-4 bg-agri-50/60 border-agri-200">
          <div className="flex items-center gap-2.5 text-agri-900 font-bold text-lg">
            <Calculator className="h-5 w-5" />
            <span>The Core Net Profit Formula</span>
          </div>
          <div className="rounded-xl bg-white p-4 border border-agri-200 font-mono text-xs sm:text-sm text-slate-800 space-y-1">
            <div>Gross Sale Value = Modal Price × Quantity (Quintals)</div>
            <div>Spoilage Loss = Expected Spoilage % × Gross Sale Value</div>
            <div>Commission &amp; Fees = Gross Sale Value × (Commission % + Market Fee %) + (Hamali × Quantity)</div>
            <div className="font-bold text-agri-800 pt-1">
              Net Return = Gross Sale Value − Transport Cost − Commission &amp; Fees − Spoilage Loss − Other Expenses
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: MapPin,
              title: "1. Real Road Distance (OSRM)",
              desc: "We query OpenStreetMap OSRM routing for actual road kilometres and travel duration rather than straight-line distance.",
            },
            {
              icon: TrendingUp,
              title: "2. Chronological ML Forecasting",
              desc: "Moving Average, Linear Regression, Random Forest, and XGBoost are trained on historical series with strict chronological splits and MAPE scoring.",
            },
            {
              icon: Compass,
              title: "3. Perishability-Aware Advice",
              desc: "Highly perishable produce like Tomato and Chilli factor in daily storage fees and spoilage acceleration before suggesting waiting.",
            },
          ].map((b) => (
            <div key={b.title} className="agri-card p-6 space-y-2">
              <b.icon className="h-6 w-6 text-agri-700" />
              <h3 className="font-bold text-slate-900">{b.title}</h3>
              <p className="text-sm text-slate-600">{b.desc}</p>
            </div>
          ))}
        </div>

        <div className="flex gap-3">
          <Link to="/compare" className="btn-primary">
            Try Net Profit Calculator <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/register" className="btn-secondary">
            Create Farmer Account
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
