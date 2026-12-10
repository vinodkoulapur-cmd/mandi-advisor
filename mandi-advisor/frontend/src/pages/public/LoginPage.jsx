import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { KeyRound, LogIn, Sprout } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { PublicLayout } from "../../components/Layout";

export default function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Password reset state
  const [showReset, setShowReset] = useState(false);
  const [resetIdent, setResetIdent] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetMsg, setResetMsg] = useState("");
  const [demoCode, setDemoCode] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(identifier, password);
      navigate(user.role === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err.response?.data?.detail || "Login failed. Check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (id, pw) => {
    setIdentifier(id);
    setPassword(pw);
    setError("");
    setLoading(true);
    try {
      const user = await login(id, pw);
      navigate(user.role === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err.response?.data?.detail || "Demo login failed.");
    } finally {
      setLoading(false);
    }
  };

  const requestReset = async () => {
    setResetMsg("");
    try {
      const res = await api.post("/auth/password-reset/request", { identifier: resetIdent });
      setResetMsg(res.data.message);
      if (res.data.demo_reset_code) setDemoCode(res.data.demo_reset_code);
    } catch (err) {
      setResetMsg(err.response?.data?.detail || "Could not request reset.");
    }
  };

  const confirmReset = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/auth/password-reset/confirm", {
        identifier: resetIdent,
        reset_token: resetCode,
        new_password: newPassword,
      });
      setResetMsg(res.data.message);
      setDemoCode("");
      setTimeout(() => setShowReset(false), 1500);
    } catch (err) {
      setResetMsg(err.response?.data?.detail || "Reset failed.");
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-12">
        <div className="agri-card p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-1.5">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-agri-800 text-white flex items-center justify-center">
              <Sprout className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">{t("nav.login")}</h1>
            <p className="text-sm text-slate-500">Sign in with your mobile number or email</p>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {!showReset ? (
            <>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Mobile Number or Email
                  </label>
                  <input
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="input-field"
                    placeholder="9876543210 or farmer@mandiadvisor.in"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Password
                  </label>
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field"
                    placeholder="Enter password"
                  />
                </div>
                <button disabled={loading} type="submit" className="btn-primary w-full">
                  <LogIn className="h-4 w-4" />
                  {loading ? "Signing in..." : t("nav.login")}
                </button>
              </form>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setShowReset(true)}
                  className="font-semibold text-agri-700 hover:underline flex items-center gap-1"
                >
                  <KeyRound className="h-3.5 w-3.5" /> Forgot password?
                </button>
                <Link to="/register" className="font-semibold text-agri-800 hover:underline">
                  New farmer? {t("nav.register")}
                </Link>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 text-center">
                  Quick Farmer Demo
                </div>
                <button
                  type="button"
                  onClick={() => quickLogin("9876543210", "Farmer@123")}
                  className="w-full rounded-xl border border-agri-200 bg-agri-50 px-3 py-2.5 text-xs font-bold text-agri-900 hover:bg-agri-100"
                >
                  Sign In as Demo Farmer (Ramesh Patil)
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={confirmReset} className="space-y-4">
              {resetMsg && (
                <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                  {resetMsg}
                  {demoCode && (
                    <div className="mt-1 font-mono font-bold">Demo Reset Code: {demoCode}</div>
                  )}
                </div>
              )}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Registered Mobile or Email
                </label>
                <div className="flex gap-2">
                  <input
                    required
                    value={resetIdent}
                    onChange={(e) => setResetIdent(e.target.value)}
                    className="input-field"
                    placeholder="9876543210"
                  />
                  <button type="button" onClick={requestReset} className="btn-secondary !py-2 !px-3 text-xs shrink-0">
                    Get Code
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Reset Code</label>
                <input
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  className="input-field"
                  placeholder="8-character code"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">New Password</label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field"
                />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary flex-1">Reset Password</button>
                <button type="button" onClick={() => setShowReset(false)} className="btn-secondary">Back</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
