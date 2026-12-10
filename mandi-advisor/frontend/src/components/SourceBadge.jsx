import React from "react";
import { useTranslation } from "react-i18next";

const STYLES = {
  official: "bg-emerald-50 text-emerald-800 border-emerald-200",
  crowdsourced: "bg-sky-50 text-sky-800 border-sky-200",
  unverified: "bg-amber-50 text-amber-800 border-amber-200",
  sample_demo: "bg-slate-100 text-slate-700 border-slate-300",
  predicted: "bg-purple-50 text-purple-800 border-purple-200",
};

export default function SourceBadge({ sourceType = "sample_demo", label }) {
  const { t } = useTranslation();
  const cls = STYLES[sourceType] || STYLES.sample_demo;
  const text = label || t(`sources.${sourceType}`, sourceType);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {text}
    </span>
  );
}
