import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { MapPin, Navigation, Route, Truck } from "lucide-react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, CircleMarker } from "react-leaflet";
import L from "leaflet";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { AppLayout, PublicLayout } from "../../components/Layout";

// Fix default Leaflet marker icon paths in Vite bundles
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const MANUAL_LOCATIONS = [
  { name: "Belagavi City", lat: 15.8497, lng: 74.4977 },
  { name: "Gokak", lat: 16.1690, lng: 74.8239 },
  { name: "Bailhongal", lat: 15.8126, lng: 74.8617 },
  { name: "Athani", lat: 16.7267, lng: 75.0642 },
  { name: "Chikodi", lat: 16.4297, lng: 74.5819 },
  { name: "Saundatti", lat: 15.7745, lng: 75.1180 },
  { name: "Hubballi", lat: 15.3647, lng: 75.1240 },
];

export default function MandiMapPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const [origin, setOrigin] = useState({
    name: user?.profile?.location_name || "Belagavi City",
    lat: user?.profile?.latitude || 15.8497,
    lng: user?.profile?.longitude || 74.4977,
  });
  const [mandis, setMandis] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [vehicleType, setVehicleType] = useState("mini_truck");
  const [quantity, setQuantity] = useState(10);
  const [geoMsg, setGeoMsg] = useState("");

  const loadMandis = async (lat, lng) => {
    try {
      const res = await api.get(`/market/mandis?origin_lat=${lat}&origin_lng=${lng}`);
      setMandis(res.data);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadMandis(origin.lat, origin.lng);
  }, [origin.lat, origin.lng]);

  const requestGps = () => {
    setGeoMsg("");
    if (!navigator.geolocation) {
      setGeoMsg("Geolocation not supported. Please choose your location manually.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({
          name: "Your GPS Location",
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
        });
      },
      () => {
        setGeoMsg("Location permission declined. Please select your town manually below.");
      },
      { timeout: 6000 }
    );
  };

  const selectMandiRoute = async (mandiId) => {
    try {
      const res = await api.get(
        `/map/route?mandi_id=${mandiId}&origin_lat=${origin.lat}&origin_lng=${origin.lng}&quantity_quintals=${quantity}&vehicle_type=${vehicleType}`
      );
      setSelectedRoute(res.data);
    } catch {
      // ignore
    }
  };

  const Wrapper = user ? AppLayout : PublicLayout;

  return (
    <Wrapper>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-0 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <MapPin className="h-6 w-6 text-agri-700" />
              <span>{t("nav.mandiMap")}</span>
            </h1>
            <p className="text-sm text-slate-600">
              Click any mandi marker or list card to calculate OSRM road distance, travel time, and transport cost.
            </p>
          </div>
          <button onClick={requestGps} className="btn-secondary !py-2 !px-4 text-xs sm:text-sm">
            <Navigation className="h-4 w-4 text-agri-700" />
            Use My GPS Location
          </button>
        </div>

        {geoMsg && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs font-medium text-amber-800">
            {geoMsg}
          </div>
        )}

        {/* Controls */}
        <div className="agri-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-bold text-slate-500">Manual Origin Location</label>
            <select
              value={MANUAL_LOCATIONS.some((l) => l.name === origin.name) ? origin.name : ""}
              onChange={(e) => {
                const found = MANUAL_LOCATIONS.find((l) => l.name === e.target.value);
                if (found) setOrigin(found);
              }}
              className="input-field mt-1"
            >
              <option value="">{origin.name}</option>
              {MANUAL_LOCATIONS.map((l) => (
                <option key={l.name} value={l.name}>{l.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Vehicle Type</label>
            <select
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
              className="input-field mt-1"
            >
              <option value="tractor">Tractor Trolley</option>
              <option value="pickup_van">Pickup Van</option>
              <option value="mini_truck">Mini Truck</option>
              <option value="truck_10t">10-Ton Truck</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Load Quantity (Quintals)</label>
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value) || 10)}
              className="input-field mt-1"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* OpenStreetMap Container */}
          <div className="lg:col-span-8 agri-card overflow-hidden">
            <div className="h-[440px] w-full">
              <MapContainer
                center={[origin.lat, origin.lng]}
                zoom={8}
                style={{ height: "100%", width: "100%" }}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {/* Farmer Location Marker */}
                <CircleMarker
                  center={[origin.lat, origin.lng]}
                  radius={10}
                  pathOptions={{ color: "#14532d", fillColor: "#22c55e", fillOpacity: 0.9 }}
                >
                  <Popup>
                    <strong>Your Location:</strong> {origin.name}
                  </Popup>
                </CircleMarker>

                {/* Mandi Markers */}
                {mandis.map((m) => (
                  <Marker
                    key={m.id}
                    position={[m.latitude, m.longitude]}
                    eventHandlers={{
                      click: () => selectMandiRoute(m.id),
                    }}
                  >
                    <Popup>
                      <div className="space-y-1 text-xs">
                        <div className="font-bold text-sm">{m.name}</div>
                        <div>{m.district}, {m.state}</div>
                        <div>Road Dist: <strong>{m.distance_km} km</strong> (~{m.duration_minutes} mins)</div>
                        <div>Hours: {m.operating_hours}</div>
                        <button
                          onClick={() => selectMandiRoute(m.id)}
                          className="mt-1 rounded bg-agri-800 px-2 py-1 text-white font-semibold"
                        >
                          Show Route &amp; Cost
                        </button>
                      </div>
                    </Popup>
                  </Marker>
                ))}

                {/* Route Polyline */}
                {selectedRoute?.geometry?.length > 1 && (
                  <Polyline
                    positions={selectedRoute.geometry}
                    pathOptions={{ color: "#166534", weight: 4 }}
                  />
                )}
              </MapContainer>
            </div>
          </div>

          {/* Right Panel: Selected Route & Mandi Distances */}
          <div className="lg:col-span-4 space-y-4">
            {selectedRoute && (
              <div className="agri-card p-4 bg-agri-50 border-agri-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-agri-900">
                  <Route className="h-4 w-4" />
                  <span>Route to {selectedRoute.mandi.name}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-white p-2.5">
                    <span className="text-slate-500 block">Road Distance</span>
                    <span className="text-base font-extrabold text-slate-900">
                      {selectedRoute.distance_km} km
                    </span>
                  </div>
                  <div className="rounded-lg bg-white p-2.5">
                    <span className="text-slate-500 block">Est. Travel Time</span>
                    <span className="text-base font-extrabold text-slate-900">
                      {selectedRoute.duration_minutes} mins
                    </span>
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5 text-xs flex items-center justify-between">
                  <span className="text-slate-600 flex items-center gap-1">
                    <Truck className="h-3.5 w-3.5 text-agri-700" /> Est. Freight ({quantity} qtl)
                  </span>
                  <span className="font-extrabold text-agri-900 text-sm">
                    ₹{selectedRoute.estimated_transport_cost.toLocaleString()}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  Routing source: {selectedRoute.routing_source}
                </div>
              </div>
            )}

            <div className="agri-card p-4 space-y-2.5 max-h-[340px] overflow-y-auto">
              <h3 className="font-bold text-sm text-slate-900">Nearby Mandis by Distance</h3>
              {mandis.map((m) => (
                <button
                  key={m.id}
                  onClick={() => selectMandiRoute(m.id)}
                  className={`w-full text-left rounded-xl border p-3 transition-colors ${
                    selectedRoute?.mandi?.id === m.id
                      ? "border-agri-700 bg-agri-50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-xs text-slate-900">{m.name}</span>
                    <span className="text-xs font-bold text-agri-800">{m.distance_km} km</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {m.district}, {m.state} • ~{m.duration_minutes} mins
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Wrapper>
  );
}
