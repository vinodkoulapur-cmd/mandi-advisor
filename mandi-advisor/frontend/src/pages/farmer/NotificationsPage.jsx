import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Bell, CheckCheck } from "lucide-react";
import api from "../../services/api";
import { AppLayout } from "../../components/Layout";

export default function NotificationsPage() {
  const { t } = useTranslation();
  const [data, setData] = useState({ unread_count: 0, notifications: [], provider_status: {} });

  const load = async () => {
    const res = await api.get("/notifications");
    setData(res.data);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const markRead = async (id) => {
    await api.post(`/notifications/${id}/read`);
    load();
  };

  const markAll = async () => {
    await api.post("/notifications/read-all");
    load();
  };

  const testBrowserNotify = async () => {
    if (!("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      new Notification("Mandi Advisor", {
        body: "Browser notifications are enabled for your price alerts.",
      });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 max-w-4xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <Bell className="h-6 w-6 text-agri-700" />
              <span>{t("nav.notifications")} ({data.unread_count} unread)</span>
            </h1>
          </div>
          <div className="flex gap-2">
            <button onClick={testBrowserNotify} className="btn-secondary !py-2 text-xs">
              Enable Browser Alerts
            </button>
            <button onClick={markAll} className="btn-primary !py-2 text-xs">
              <CheckCheck className="h-4 w-4" /> Mark All Read
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {data.notifications.length === 0 ? (
            <div className="agri-card p-8 text-center text-slate-500 text-sm">
              No notifications yet.
            </div>
          ) : (
            data.notifications.map((n) => (
              <div
                key={n.id}
                className={`agri-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  !n.is_read ? "border-l-4 border-l-agri-700 bg-agri-50/30" : ""
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{n.title}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {n.channel} • {n.delivery_status}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700">{n.message}</p>
                  <div className="text-[11px] text-slate-400">
                    {new Date(n.created_at).toLocaleString()}
                  </div>
                </div>
                {!n.is_read && (
                  <button onClick={() => markRead(n.id)} className="btn-secondary !py-1.5 !px-3 text-xs shrink-0">
                    Mark Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
}
