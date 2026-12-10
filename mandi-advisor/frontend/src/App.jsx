import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

// Public pages
import LandingPage from "./pages/public/LandingPage";
import AboutPage from "./pages/public/AboutPage";
import HowItWorksPage from "./pages/public/HowItWorksPage";
import SupportedCropsPage from "./pages/public/SupportedCropsPage";
import ContactPage from "./pages/public/ContactPage";
import LoginPage from "./pages/public/LoginPage";
import RegisterPage from "./pages/public/RegisterPage";

// Farmer pages
import FarmerDashboard from "./pages/farmer/FarmerDashboard";
import CropSelectionPage from "./pages/farmer/CropSelectionPage";
import MandiComparisonPage from "./pages/farmer/MandiComparisonPage";
import MandiMapPage from "./pages/farmer/MandiMapPage";
import PriceAnalyticsPage from "./pages/farmer/PriceAnalyticsPage";
import ForecastingPage from "./pages/farmer/ForecastingPage";
import SellOrWaitPage from "./pages/farmer/SellOrWaitPage";
import VoiceAssistantPage from "./pages/farmer/VoiceAssistantPage";
import PriceAlertsPage from "./pages/farmer/PriceAlertsPage";
import CrowdsourcedReportsPage from "./pages/farmer/CrowdsourcedReportsPage";
import GroupSellingPage from "./pages/farmer/GroupSellingPage";
import NotificationsPage from "./pages/farmer/NotificationsPage";
import ProfilePage from "./pages/farmer/ProfilePage";
import SettingsPage from "./pages/farmer/SettingsPage";

// Admin pages
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminFarmersPage from "./pages/admin/AdminFarmersPage";
import AdminCropsPage from "./pages/admin/AdminCropsPage";
import AdminMandisPage from "./pages/admin/AdminMandisPage";
import AdminPricesPage from "./pages/admin/AdminPricesPage";
import AdminReportsPage from "./pages/admin/AdminReportsPage";
import AdminForecastsPage from "./pages/admin/AdminForecastsPage";
import AdminSettingsPage from "./pages/admin/AdminSettingsPage";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/crops-info" element={<SupportedCropsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Interactive Tools accessible from Landing + Authenticated */}
          <Route path="/compare" element={<MandiComparisonPage />} />
          <Route path="/map" element={<MandiMapPage />} />
          <Route path="/analytics" element={<PriceAnalyticsPage />} />
          <Route path="/forecast" element={<ForecastingPage />} />
          <Route path="/voice" element={<VoiceAssistantPage />} />

          {/* Farmer Protected Routes */}
          <Route path="/dashboard" element={<ProtectedRoute><FarmerDashboard /></ProtectedRoute>} />
          <Route path="/crops" element={<ProtectedRoute><CropSelectionPage /></ProtectedRoute>} />
          <Route path="/recommendations" element={<ProtectedRoute><SellOrWaitPage /></ProtectedRoute>} />
          <Route path="/alerts" element={<ProtectedRoute><PriceAlertsPage /></ProtectedRoute>} />
          <Route path="/reports" element={<ProtectedRoute><CrowdsourcedReportsPage /></ProtectedRoute>} />
          <Route path="/groups" element={<ProtectedRoute><GroupSellingPage /></ProtectedRoute>} />
          <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

          {/* Admin Protected Routes */}
          <Route path="/admin" element={<ProtectedRoute requiredRole="admin"><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/farmers" element={<ProtectedRoute requiredRole="admin"><AdminFarmersPage /></ProtectedRoute>} />
          <Route path="/admin/crops" element={<ProtectedRoute requiredRole="admin"><AdminCropsPage /></ProtectedRoute>} />
          <Route path="/admin/mandis" element={<ProtectedRoute requiredRole="admin"><AdminMandisPage /></ProtectedRoute>} />
          <Route path="/admin/prices" element={<ProtectedRoute requiredRole="admin"><AdminPricesPage /></ProtectedRoute>} />
          <Route path="/admin/reports" element={<ProtectedRoute requiredRole="admin"><AdminReportsPage /></ProtectedRoute>} />
          <Route path="/admin/forecasts" element={<ProtectedRoute requiredRole="admin"><AdminForecastsPage /></ProtectedRoute>} />
          <Route path="/admin/settings" element={<ProtectedRoute requiredRole="admin"><AdminSettingsPage /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
