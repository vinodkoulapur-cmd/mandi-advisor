import React from "react";
import { Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES } from "../i18n";
import { useAuth } from "../context/AuthContext";

export default function LanguageSelector({ compact = false }) {
  const { i18n } = useTranslation();
  const { changeLanguage } = useAuth();

  return (
    <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm">
      <Globe className="h-4 w-4 text-agri-700 shrink-0" />
      <select
        aria-label="Select Language"
        value={i18n.language}
        onChange={(e) => changeLanguage(e.target.value)}
        className="bg-transparent text-sm font-medium text-slate-800 focus:outline-none cursor-pointer"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {compact ? lang.nativeLabel : `${lang.nativeLabel} (${lang.label})`}
          </option>
        ))}
      </select>
    </div>
  );
}
