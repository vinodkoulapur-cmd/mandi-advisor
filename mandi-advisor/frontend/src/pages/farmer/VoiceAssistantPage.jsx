import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Mic, MicOff, Send, Volume2 } from "lucide-react";
import api from "../../services/api";
import { SUPPORTED_LANGUAGES } from "../../i18n";
import { useAuth } from "../../context/AuthContext";
import { AppLayout, PublicLayout } from "../../components/Layout";

const SAMPLE_QUERIES = [
  { lang: "kn", label: "Kannada: Tomato Best Mandi", text: "ಇವತ್ತು ಟೊಮೇಟೊಗೆ ಯಾವ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಹೆಚ್ಚು ಬೆಲೆ ಇದೆ?" },
  { lang: "kn", label: "Kannada: Onion Sell or Wait", text: "ಈರುಳ್ಳಿ ಈಗ ಮಾರಾಟ ಮಾಡಬೇಕಾ ಅಥವಾ ಕಾಯಬೇಕಾ?" },
  { lang: "hi", label: "Hindi: Best Mandi for Chilli", text: "आज मिर्च के लिए सबसे ज्यादा भाव किस मंडी में है?" },
  { lang: "en", label: "English: Compare Soybean", text: "Which mandi gives highest net profit for Soybean today?" },
];

export default function VoiceAssistantPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();

  const [language, setLanguage] = useState(i18n.language || "kn");
  const [queryText, setQueryText] = useState("");
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSpeechSupported(Boolean(SpeechRec));
  }, []);

  const speakText = (text, langCode) => {
    if (!("speechSynthesis" in window) || !text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const cfg = SUPPORTED_LANGUAGES.find((l) => l.code === langCode) || SUPPORTED_LANGUAGES[0];
    utter.lang = cfg.speechLang;
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  };

  const submitQuery = async (textOverride, langOverride) => {
    const q = (textOverride ?? queryText).trim();
    const lang = langOverride || language;
    if (!q) return;

    setMessages((prev) => [...prev, { role: "user", text: q, lang }]);
    setQueryText("");
    setLoading(true);
    try {
      const res = await api.post("/voice/query", {
        query: q,
        language: lang,
        origin_lat: user?.profile?.latitude || 15.8497,
        origin_lng: user?.profile?.longitude || 74.4977,
        quantity_quintals: 10.0,
      });
      const reply = res.data.response_text;
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: reply, lang, data: res.data.data },
      ]);
      speakText(reply, lang);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: t("status.errorGeneric"), lang },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleMic = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    const cfg = SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];
    rec.lang = cfg.speechLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => setListening(true);
    rec.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setQueryText(transcript);
      submitQuery(transcript, language);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    rec.start();
  };

  const Wrapper = user ? AppLayout : PublicLayout;

  return (
    <Wrapper>
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-0 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">{t("voice.title")}</h1>
            <p className="text-sm text-slate-600">{t("voice.subtitle")}</p>
          </div>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="input-field !w-auto font-bold"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeLabel} ({l.label})
              </option>
            ))}
          </select>
        </div>

        {/* Microphone Action Card */}
        <div className="agri-card p-6 text-center space-y-4 bg-white">
          <button
            type="button"
            disabled={!speechSupported}
            onClick={toggleMic}
            className={`mx-auto h-20 w-20 rounded-full flex items-center justify-center shadow-lg transition-all ${
              listening
                ? "bg-red-600 text-white animate-pulse scale-105"
                : speechSupported
                ? "bg-agri-800 text-white hover:bg-agri-900"
                : "bg-slate-200 text-slate-500 cursor-not-allowed"
            }`}
          >
            {listening ? <MicOff className="h-9 w-9" /> : <Mic className="h-9 w-9" />}
          </button>
          <div>
            <div className="font-bold text-slate-900">
              {listening
                ? t("voice.listening")
                : speechSupported
                ? t("voice.tapToSpeak")
                : "Voice recognition unavailable in this browser — use text input below"}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              All responses are computed from verified Mandi Advisor database prices (never invented).
            </div>
          </div>

          {/* Text Input Fallback */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuery();
            }}
            className="flex gap-2 max-w-2xl mx-auto pt-2"
          >
            <input
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              className="input-field"
              placeholder={t("voice.placeholder")}
            />
            <button disabled={loading} type="submit" className="btn-primary shrink-0">
              <Send className="h-4 w-4" />
              {t("voice.send")}
            </button>
          </form>

          {/* Sample Queries */}
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {SAMPLE_QUERIES.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setLanguage(s.lang);
                  submitQuery(s.text, s.lang);
                }}
                className="rounded-full border border-agri-200 bg-agri-50 px-3 py-1.5 text-xs font-semibold text-agri-900 hover:bg-agri-100"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Conversation Transcript */}
        <div className="space-y-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-xl rounded-2xl p-4 space-y-2 ${
                  m.role === "user"
                    ? "bg-agri-800 text-white"
                    : "agri-card bg-white text-slate-800"
                }`}
              >
                <p className="text-sm sm:text-base font-medium leading-relaxed">{m.text}</p>
                {m.role === "assistant" && (
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => speakText(m.text, m.lang)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-agri-800 hover:underline"
                    >
                      <Volume2 className="h-4 w-4" />
                      {t("voice.speakReply")}
                    </button>
                    {m.data?.best && (
                      <span className="text-xs font-semibold text-slate-500">
                        {m.data.best.mandi_name} • Net ₹{m.data.best.net_return?.toLocaleString()}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Wrapper>
  );
}
