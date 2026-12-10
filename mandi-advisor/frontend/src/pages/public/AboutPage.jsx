import React from "react";
import { CheckCircle2, Database, MapPin, ShieldCheck, Sprout } from "lucide-react";
import { PublicLayout } from "../../components/Layout";

export default function AboutPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-10">
        <div className="space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full bg-agri-50 px-3.5 py-1 text-xs font-bold text-agri-800 border border-agri-200">
            <Sprout className="h-4 w-4" /> About Mandi Advisor
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900">
            Empowering Small &amp; Marginal Farmers with Honest Market Intelligence
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Mandi Advisor was designed starting from Belagavi, Gokak, and North Karnataka agricultural belts to solve a fundamental problem: headline mandi prices do not tell a farmer how much money they will actually take home after diesel, truck rent, APMC commission, hamali, and transit spoilage.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              icon: Database,
              title: "Transparent Data Labeling",
              desc: "We strictly separate Official Government Data (Agmarknet / data.gov.in), Verified Crowdsourced Reports, Sample Demonstration Datasets, and ML Price Estimates—never disguising simulated or predicted numbers as live auction quotes.",
            },
            {
              icon: MapPin,
              title: "Built for Karnataka, Scalable Across India",
              desc: "Starting with Belagavi, Gokak, Hubballi, Dharwad, Bailhongal, Athani, Chikodi, and regional APMCs, the database and routing architecture scale cleanly to any Indian state.",
            },
            {
              icon: ShieldCheck,
              title: "No Exaggerated AI Claims",
              desc: "Every ML forecast includes chronological backtest MAPE scores, confidence bounds, and explicit insufficient-data safeguards for sparse markets.",
            },
            {
              icon: CheckCircle2,
              title: "Accessible in 5 Indian Languages",
              desc: "Full UI and voice support in English, ಕನ್ನಡ (Kannada), हिन्दी (Hindi), मराठी (Marathi), and తెలుగు (Telugu).",
            },
          ].map((card) => (
            <div key={card.title} className="agri-card p-6 space-y-2.5">
              <div className="h-10 w-10 rounded-xl bg-agri-50 text-agri-700 flex items-center justify-center">
                <card.icon className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-lg text-slate-900">{card.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}
