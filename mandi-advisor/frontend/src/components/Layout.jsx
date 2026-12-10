import React, { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BarChart3,
  Bell,
  Calculator,
  CheckSquare,
  Compass,
  Database,
  FileCheck2,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Mic,
  Settings,
  ShieldCheck,
  Sprout,
  TrendingUp,
  User,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import LanguageSelector from "./LanguageSelector";

export function PublicLayout({ children }) {
  const { t } = useTranslation();
  const { user, isOnline } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: "/", label: t("nav.home") },
    { to: "/about", label: t("nav.about") },
    { to: "/how-it-works", label: t("nav.howItWorks") },
    { to: "/crops-info", label: t("nav.supportedCrops") },
    { to: "/contact", label: t("nav.contact") },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8f4]">
      {!isOnline && (
        <div className="bg-amber-600 text-white px-4 py-2 text-center text-xs sm:text-sm font-medium flex items-center justify-center gap-2">
          <WifiOff className="h-4 w-4" />
          <span>{t("status.offline")} {new Date().toLocaleDateString()}</span>
        </div>
      )}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-agri-800 text-white shadow-sm">
              <Sprout className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-lg font-extrabold tracking-tight text-agri-900">
                {t("brand")}
              </span>
              <span className="hidden sm:block text-[11px] font-medium text-slate-500">
                {t("tagline")}
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-sm font-semibold transition-colors ${
                    isActive ? "text-agri-800" : "text-slate-600 hover:text-agri-800"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <LanguageSelector compact />
            {user ? (
              <Link
                to={user.role === "admin" ? "/admin" : "/dashboard"}
                className="hidden sm:inline-flex btn-primary !py-2 !px-4 text-xs sm:text-sm"
              >
                {user.role === "admin" ? t("nav.adminDashboard") : t("nav.dashboard")}
              </Link>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link to="/login" className="btn-secondary !py-2 !px-4 text-xs sm:text-sm">
                  {t("nav.login")}
                </Link>
                <Link to="/register" className="btn-primary !py-2 !px-4 text-xs sm:text-sm">
                  {t("nav.register")}
                </Link>
              </div>
            )}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-700"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-base font-semibold text-slate-700 hover:bg-agri-50"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              {user ? (
                <Link
                  to={user.role === "admin" ? "/admin" : "/dashboard"}
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary w-full"
                >
                  {t("nav.dashboard")}
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">
                    {t("nav.login")}
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                    {t("nav.register")}
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white py-10 mt-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 font-bold text-agri-900 text-lg">
              <Sprout className="h-5 w-5 text-agri-700" />
              <span>{t("brand")}</span>
            </div>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Helping farmers in Belagavi, Gokak, and across India compare mandis by real net profit after deductions.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-slate-900 mb-3 text-sm">Platform</h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><Link to="/about" className="hover:text-agri-800">{t("nav.about")}</Link></li>
              <li><Link to="/how-it-works" className="hover:text-agri-800">{t("nav.howItWorks")}</Link></li>
              <li><Link to="/crops-info" className="hover:text-agri-800">{t("nav.supportedCrops")}</Link></li>
              <li><Link to="/contact" className="hover:text-agri-800">{t("nav.contact")}</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-slate-900 mb-3 text-sm">Farmer Tools</h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><Link to="/compare" className="hover:text-agri-800">{t("nav.mandiComparison")}</Link></li>
              <li><Link to="/map" className="hover:text-agri-800">{t("nav.mandiMap")}</Link></li>
              <li><Link to="/forecast" className="hover:text-agri-800">{t("nav.forecasting")}</Link></li>
              <li><Link to="/voice" className="hover:text-agri-800">{t("nav.voiceAssistant")}</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-slate-900 mb-3 text-sm">Data Transparency</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Market prices distinguish Official Government Data (Agmarknet/data.gov.in), Verified Crowdsourced Reports, Sample Demo Datasets, and ML Estimates.
            </p>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 mt-8 pt-6 border-t border-slate-100 text-xs text-slate-500 flex flex-col sm:flex-row justify-between gap-2">
          <span>© {new Date().getFullYear()} Mandi Advisor. Built for Indian Farmers.</span>
          <span>Languages: English • ಕನ್ನಡ • हिन्दी • मराठी • తెలుగు</span>
        </div>
      </footer>
    </div>
  );
}

export function AppLayout({ children }) {
  const { t } = useTranslation();
  const { user, logout, isOnline } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAdmin = user?.role === "admin";

  const farmerLinks = [
    { to: "/dashboard", icon: LayoutDashboard, label: t("nav.dashboard") },
    { to: "/crops", icon: Sprout, label: t("nav.cropSelection") },
    { to: "/compare", icon: Calculator, label: t("nav.mandiComparison") },
    { to: "/map", icon: MapPin, label: t("nav.mandiMap") },
    { to: "/analytics", icon: BarChart3, label: t("nav.analytics") },
    { to: "/forecast", icon: TrendingUp, label: t("nav.forecasting") },
    { to: "/recommendations", icon: Compass, label: t("nav.recommendations") },
    { to: "/voice", icon: Mic, label: t("nav.voiceAssistant") },
    { to: "/alerts", icon: Bell, label: t("nav.alerts") },
    { to: "/reports", icon: FileCheck2, label: t("nav.reports") },
    { to: "/groups", icon: Users, label: t("nav.groups") },
    { to: "/notifications", icon: Bell, label: t("nav.notifications") },
    { to: "/profile", icon: User, label: t("nav.profile") },
    { to: "/settings", icon: Settings, label: t("nav.settings") },
  ];

  const adminLinks = [
    { to: "/admin", icon: ShieldCheck, label: t("nav.adminDashboard"), end: true },
    { to: "/admin/farmers", icon: Users, label: t("nav.adminFarmers") },
    { to: "/admin/crops", icon: Sprout, label: t("nav.adminCrops") },
    { to: "/admin/mandis", icon: MapPin, label: t("nav.adminMandis") },
    { to: "/admin/prices", icon: Database, label: t("nav.adminPrices") },
    { to: "/admin/reports", icon: CheckSquare, label: t("nav.adminReports") },
    { to: "/admin/forecasts", icon: TrendingUp, label: t("nav.adminForecasts") },
    { to: "/admin/settings", icon: Settings, label: t("nav.adminSettings") },
  ];

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen flex bg-[#f6f8f4]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 transform bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-agri-800 text-white">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-extrabold text-agri-900">{t("brand")}</span>
              <span className="block text-[11px] font-medium text-agri-700">
                {isAdmin ? "Admin Console" : "Farmer Portal"}
              </span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {isAdmin && (
            <>
              <div className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Administration
              </div>
              {adminLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? "bg-agri-800 text-white shadow-sm"
                        : "text-slate-700 hover:bg-agri-50 hover:text-agri-900"
                    }`
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              ))}
              <div className="px-3 pt-4 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Farmer View
              </div>
            </>
          )}

          {farmerLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-agri-800 text-white shadow-sm"
                    : "text-slate-700 hover:bg-agri-50 hover:text-agri-900"
                }`
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-100 p-3 space-y-2">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <Home className="h-4 w-4" />
            <span>Public Home</span>
          </Link>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
            <span>{t("nav.logout")}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {!isOnline && (
          <div className="bg-amber-600 text-white px-4 py-2 text-center text-xs sm:text-sm font-medium flex items-center justify-center gap-2">
            <WifiOff className="h-4 w-4" />
            <span>{t("status.offline")} {new Date().toLocaleDateString()}</span>
          </div>
        )}

        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 backdrop-blur px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-700"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-500">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                  isOnline ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
                }`}
              >
                {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                {isOnline ? t("status.online") : "Offline"}
              </span>
              {user?.profile?.district && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                  <MapPin className="h-3.5 w-3.5 text-agri-700" />
                  {user.profile.district}, {user.profile.state}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <LanguageSelector compact />
            <Link
              to="/notifications"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
              title={t("nav.notifications")}
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <User className="h-4 w-4 text-agri-700" />
              <span className="hidden md:inline max-w-[140px] truncate">{user?.full_name}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Floating Voice Assistant Quick Button */}
      <Link
        to="/voice"
        aria-label={t("nav.voiceAssistant")}
        className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-agri-700 px-4 py-3.5 text-white shadow-lg hover:bg-agri-800 transition-transform hover:scale-105"
      >
        <Mic className="h-5 w-5" />
        <span className="hidden sm:inline text-sm font-semibold">{t("nav.voiceAssistant")}</span>
      </Link>
    </div>
  );
}
