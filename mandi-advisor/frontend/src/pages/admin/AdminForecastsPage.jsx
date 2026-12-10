import React, { useEffect, useState } from "react";
import { RefreshCw, TrendingUp } from "lucide-react";
import api from "../../services/api";
import { AppLayout } from "../../components/Layout";

export default function AdminForecastsPage() {
  const [metrics, setMetrics] = useState([]);
  const [running, setRunning] = useState(false);

  const load = () =>
    api.get("/admin/overview").then((r) => setMetrics(r.data.forecast_metrics || [])).catch(() => {});

  useEffect(() => { load(); }, []);

  const evaluateAll = async () => {
    setRunning(true);
    try {
      await api.post("/admin/forecasts/evaluate-all");
      load();
    } finally {
      setRunning(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-agri-700" />
            <span>ML Forecast Performance Monitoring</span>
          </h1>
          <button disabled={running} onClick={evaluateAll} className="btn-primary !py-2 text-xs">
            <RefreshCw className={`h-4 w-4 ${running ? "animate-spin" : ""}`} />
            {running ? "Evaluating..." : "Run Batch Forecast Evaluation"}
          </button>
        </div>

        <div className="agri-card p-5 overflow-x-auto">
          {metrics.length === 0 ? (
            <p className="text-sm text-slate-500">Click &ldquo;Run Batch Forecast Evaluation&rdquo; to compute MAPE metrics across crops and mandis.</p>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Crop</th>
                  <th className="py-2 px-3">Mandi</th>
                  <th className="py-2 px-3">Selected Model</th>
                  <th className="py-2 px-3">Holdout MAPE</th>
                  <th className="py-2 px-3">RMSE (₹)</th>
                  <th className="py-2 pl-3">Horizon</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.map((m, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 pr-3 font-bold">{m.crop_name}</td>
                    <td className="py-2.5 px-3">{m.mandi_name}</td>
                    <td className="py-2.5 px-3">{m.model_name}</td>
                    <td className="py-2.5 px-3 font-bold text-agri-800">{m.mape}%</td>
                    <td className="py-2.5 px-3">₹{m.rmse}</td>
                    <td className="py-2.5 pl-3">{m.horizon_days} days</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
