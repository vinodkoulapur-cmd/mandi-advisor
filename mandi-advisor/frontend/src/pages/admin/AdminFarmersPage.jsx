import React, { useEffect, useState } from "react";
import { Users } from "lucide-react";
import api from "../../services/api";
import { AppLayout } from "../../components/Layout";

export default function AdminFarmersPage() {
  const [users, setUsers] = useState([]);

  const load = () => api.get("/admin/farmers").then((r) => setUsers(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);

  const toggleActive = async (id) => {
    await api.patch(`/admin/farmers/${id}/toggle-active`);
    load();
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Users className="h-6 w-6 text-agri-700" />
          <span>Farmer &amp; Account Management</span>
        </h1>
        <div className="agri-card p-5 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2.5 pr-3">Name</th>
                <th className="py-2.5 px-3">Contact</th>
                <th className="py-2.5 px-3">District / State</th>
                <th className="py-2.5 px-3">Lang</th>
                <th className="py-2.5 px-3">Trust</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 pl-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-3 font-bold text-slate-900">{u.full_name}</td>
                  <td className="py-3 px-3 text-xs text-slate-600">{u.mobile_number || u.email}</td>
                  <td className="py-3 px-3 text-xs">{u.district}, {u.state}</td>
                  <td className="py-3 px-3 uppercase text-xs font-bold">{u.preferred_language}</td>
                  <td className="py-3 px-3 font-semibold">{u.trust_score}</td>
                  <td className="py-3 px-3 text-xs uppercase font-bold">{u.role}</td>
                  <td className="py-3 pl-3">
                    {u.role !== "admin" && (
                      <button
                        onClick={() => toggleActive(u.id)}
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          u.is_active ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"
                        }`}
                      >
                        {u.is_active ? "Active (Disable)" : "Disabled (Enable)"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
