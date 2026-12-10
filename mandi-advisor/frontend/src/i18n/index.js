import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en.json";
import kn from "./kn.json";
import hi from "./hi.json";
import mr from "./mr.json";
import te from "./te.json";

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English", nativeLabel: "English", speechLang: "en-IN" },
  { code: "kn", label: "Kannada", nativeLabel: "ಕನ್ನಡ", speechLang: "kn-IN" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी", speechLang: "hi-IN" },
  { code: "mr", label: "Marathi", nativeLabel: "मराठी", speechLang: "mr-IN" },
  { code: "te", label: "Telugu", nativeLabel: "తెలుగు", speechLang: "te-IN" },
];

const savedLang = localStorage.getItem("mandi_lang") || "en";

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    kn: { translation: kn },
    hi: { translation: hi },
    mr: { translation: mr },
    te: { translation: te },
  },
  lng: savedLang,
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export default i18n;
