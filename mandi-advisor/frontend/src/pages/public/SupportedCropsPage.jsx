import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Sprout } from "lucide-react";
import api from "../../services/api";
import { PublicLayout } from "../../components/Layout";

export default function SupportedCropsPage() {
  const { i18n } = useTranslation();
  const [crops, setCrops] = useState([]);

  useEffect(() => {
    api.get("/market/crops").then((res) => setCrops(res.data)).catch(() => {});
  }, []);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Supported Crops &amp; Storage Profiles</h1>
          <p className="mt-2 text-slate-600 text-sm sm:text-base">
            Each crop includes multilingual names, perishability rating, typical shelf life, and spoilage defaults used by the profit engine.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {crops.map((c) => (
            <div key={c.id} className="agri-card-hover p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-agri-50 text-agri-700 flex items-center justify-center">
                      <Sprout className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">
                        {(c.names_i18n && c.names_i18n[i18n.language]) || c.name}
                      </h3>
                      <span className="text-xs text-slate-500">{c.name} • {c.category}</span>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      c.perishability === "high"
                        ? "bg-red-50 text-red-700"
                        : c.perishability === "medium"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {c.perishability} perishability
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{c.description}</p>
                <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <span className="text-slate-500 block">Shelf Life</span>
                    <span className="font-bold text-slate-800">{c.shelf_life_days} days</span>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <span className="text-slate-500 block">Default Spoilage</span>
                    <span className="font-bold text-slate-800">{c.default_spoilage_pct}%</span>
                  </div>
                </div>
              </div>
              <Link to={`/compare?crop=${c.id}`} className="btn-secondary w-full text-xs !py-2">
                Compare Mandis for {c.name}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}
