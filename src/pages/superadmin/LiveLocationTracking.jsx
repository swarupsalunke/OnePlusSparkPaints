import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import L from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import {
  Activity,
  Clock3,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
  Search,
  Users,
} from "lucide-react";
import { API_BASE_URL } from "../../config/api";
import "../../css/superadmin/liveLocationTracking.css";
import "leaflet/dist/leaflet.css";

const LIVE_API = `${API_BASE_URL}/api/sales-executive/tracking/live`;
const REPORT_API = `${API_BASE_URL}/api/sales-executive/tracking/report`;
const MAP_TILE_URL = import.meta.env.VITE_MAP_TILE_URL?.trim() ||
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const MAP_TILE_ATTRIBUTION = import.meta.env.VITE_MAP_TILE_ATTRIBUTION?.trim() ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const auth = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}` },
});

const getLocalDate = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const formatTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
};

const formatDuration = (seconds) => {
  const totalMinutes = Math.max(0, Math.floor(Number(seconds || 0) / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
};

const coordinate = (point) => {
  if (point?.latitude == null || point?.longitude == null) return null;
  return { lat: Number(point.latitude), lng: Number(point.longitude) };
};

const toLeafletPosition = (point) => point ? [point.lat, point.lng] : null;

const createMapIcon = (label, color, size = 28) => {
  const marker = document.createElement("span");
  marker.className = "live-tracking-leaflet-marker";
  marker.textContent = label;
  marker.style.backgroundColor = color;

  return L.divIcon({
    html: marker,
    className: "live-tracking-leaflet-icon",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

const getRouteSegments = (attendance) => {
  const history = attendance?.locationHistory || [];
  if (!history.length) return [];

  const segments = new Map();
  const addPoint = (segment, point) => {
    const position = toLeafletPosition(coordinate(point));
    if (!position) return;
    const points = segments.get(segment) || [];
    points.push(position);
    segments.set(segment, points);
  };

  addPoint(0, attendance.checkIn);
  history.forEach((point) => addPoint(Number(point.routeSegment || 0), point));
  addPoint(Number(attendance.currentRouteSegment || 0), attendance.checkOut);
  return Array.from(segments.values()).filter((points) => points.length > 1);
};

const FitMapBounds = ({ positions }) => {
  const map = useMap();

  useEffect(() => {
    if (positions.length) {
      map.fitBounds(L.latLngBounds(positions), {
        padding: [32, 32],
        maxZoom: 15,
      });
    }
  }, [map, positions]);

  return null;
};

const statusLabel = (status) => ({
  CHECKED_IN: "Checked-In",
  CHECKED_OUT: "Checked-Out",
  ONLINE: "Online",
  OFFLINE: "Offline",
}[status] || "Offline");

const statusClass = (status) => String(status || "offline").toLowerCase().replaceAll("_", "-");

const isGpsSignalLost = (row) => {
  if (row.attendance?.status !== "CHECKED_IN") return false;
  const lastUpdate = row.attendance.liveLocation?.updatedAt;
  return !lastUpdate || Date.now() - new Date(lastUpdate).getTime() > 120000;
};

export default function LiveLocationTracking() {
  const [rows, setRows] = useState([]);
  const [selectedExecutiveId, setSelectedExecutiveId] = useState("");
  const [filterExecutiveId, setFilterExecutiveId] = useState("");
  const [selectedDate, setSelectedDate] = useState(getLocalDate);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = selectedDate === getLocalDate()
        ? await axios.get(LIVE_API, auth())
        : await axios.get(REPORT_API, { ...auth(), params: { date: selectedDate } });

      if (Array.isArray(response.data.executives)) {
        setRows(response.data.executives);
      } else {
        setRows((response.data.attendance || []).map((attendance) => ({
          executive: attendance.salesExecutive,
          attendance,
          connected: false,
          trackingStatus: attendance.status,
        })));
      }
    } catch (loadError) {
      setError(
        loadError.response?.data?.message ||
        loadError.message ||
        "Unable to load sales executive tracking."
      );
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(), 60000);
    return () => window.clearInterval(interval);
  }, [load]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return undefined;
    const socketUrl = API_BASE_URL.replace(/\/+$/, "");
    const socket = io(socketUrl, {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    socket.on("tracking:location", (payload) => {
      if (selectedDate !== getLocalDate()) return;
      setRows((current) => current.map((row) => {
        if (String(row.executive?._id) !== String(payload.salesExecutiveId)) return row;
        const attendance = row.attendance || {};
        return {
          ...row,
          trackingStatus: payload.status || row.trackingStatus,
          attendance: {
            ...attendance,
            status: payload.status || attendance.status,
            liveLocation: payload.liveLocation || attendance.liveLocation,
            traveledDistanceKm: payload.traveledDistanceKm ?? attendance.traveledDistanceKm,
            movementTimeSeconds: payload.movementTimeSeconds ?? attendance.movementTimeSeconds,
            stoppedTimeSeconds: payload.stoppedTimeSeconds ?? attendance.stoppedTimeSeconds,
            stopHistory: payload.stopHistory || attendance.stopHistory,
            signalGaps: payload.signalGaps || attendance.signalGaps,
            currentRouteSegment: payload.currentRouteSegment ?? attendance.currentRouteSegment,
            activeStop: payload.activeStop || attendance.activeStop,
            locationHistory: payload.locationHistory
              ? [...(attendance.locationHistory || []), ...payload.locationHistory]
              : attendance.locationHistory,
          },
        };
      }));
    });

    socket.on("tracking:attendance", () => {
      if (selectedDate === getLocalDate()) void load();
    });
    socket.on("tracking:connection", ({ salesExecutiveId, connected }) => {
      if (selectedDate !== getLocalDate()) return;
      setRows((current) => current.map((row) => {
        if (String(row.executive?._id) !== String(salesExecutiveId)) return row;
        return {
          ...row,
          connected,
          trackingStatus: row.attendance?.status === "CHECKED_IN"
            ? "CHECKED_IN"
            : row.attendance?.status === "CHECKED_OUT"
              ? "CHECKED_OUT"
              : connected ? "ONLINE" : "OFFLINE",
        };
      }));
    });
    return () => socket.disconnect();
  }, [load, selectedDate]);

  const visibleRows = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return rows.filter((row) => {
      const executive = row.executive || {};
      if (filterExecutiveId && String(executive._id) !== String(filterExecutiveId)) return false;
      return !normalizedSearch || [executive.name, executive.userId, executive.mobile]
        .some((value) => String(value || "").toLowerCase().includes(normalizedSearch));
    });
  }, [filterExecutiveId, rows, search]);

  useEffect(() => {
    if (!visibleRows.length) {
      setSelectedExecutiveId("");
      return;
    }
    if (!visibleRows.some((row) => String(row.executive?._id) === selectedExecutiveId)) {
      setSelectedExecutiveId(String(visibleRows[0].executive?._id || ""));
    }
  }, [visibleRows, selectedExecutiveId]);

  const selectedRow = visibleRows.find(
    (row) => String(row.executive?._id) === selectedExecutiveId
  );

  const totals = useMemo(() => ({
    checkedIn: rows.filter((row) => row.attendance?.status === "CHECKED_IN").length,
    online: rows.filter((row) => row.connected).length,
    distance: rows.reduce((sum, row) => sum + Number(row.attendance?.traveledDistanceKm || 0), 0),
  }), [rows]);

  const selectedAttendance = selectedRow?.attendance;
  const workingSeconds = selectedAttendance?.checkIn?.timestamp
    ? Math.max(0, ((selectedAttendance.checkOut?.timestamp
      ? new Date(selectedAttendance.checkOut.timestamp)
      : new Date()).getTime() - new Date(selectedAttendance.checkIn.timestamp).getTime()) / 1000)
    : 0;
  const stoppedSeconds = Number(selectedAttendance?.stoppedTimeSeconds || 0) +
    (selectedAttendance?.activeStop?.startTime
      ? Math.max(0, (new Date().getTime() - new Date(selectedAttendance.activeStop.startTime).getTime()) / 1000)
      : 0);
  const routeSegments = useMemo(
    () => getRouteSegments(selectedAttendance),
    [selectedAttendance]
  );
  const mapPositions = useMemo(() => {
    const positions = [];
    const add = (point) => {
      const position = toLeafletPosition(coordinate(point));
      if (position) positions.push(position);
    };

    visibleRows.forEach((row) => {
      add(row.attendance?.liveLocation);
      add(row.attendance?.checkOut);
      add(row.attendance?.checkIn);
    });
    add(selectedAttendance?.checkIn);
    add(selectedAttendance?.checkOut);
    (selectedAttendance?.locationHistory || []).forEach(add);
    (selectedAttendance?.stopHistory || []).forEach(add);
    add(selectedAttendance?.activeStop);
    return positions;
  }, [selectedAttendance, visibleRows]);

  return (
    <main className="live-tracking-page">
      <header className="live-tracking-header">
        <div>
          <span>Admin / Sales Executive Tracking</span>
          <h1>Live Location Tracking</h1>
          <p>Live positions and daily travel routes for checked-in sales executives</p>
        </div>
        <button type="button" className="live-tracking-refresh" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} /> Refresh
        </button>
      </header>

      {error && <div className="live-tracking-error" role="alert">{error}</div>}

      <section className="live-tracking-stats">
        <article><Users /><div><span>Sales Executives</span><strong>{rows.length}</strong></div></article>
        <article><MapPin /><div><span>Checked-In</span><strong>{totals.checkedIn}</strong></div></article>
        <article><Activity /><div><span>Connected</span><strong>{totals.online}</strong></div></article>
        <article><Route /><div><span>Total tracked today</span><strong>{totals.distance.toFixed(2)} km</strong></div></article>
      </section>

      <section className="live-tracking-workspace">
        <aside className="live-tracking-roster">
          <div className="live-tracking-filters">
            <label>
              <span>Date</span>
              <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
            </label>
            <label className="live-tracking-search">
              <Search size={15} />
              <input
                type="search"
                placeholder="Search executive"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <label>
              <span>Sales Executive</span>
              <select value={filterExecutiveId} onChange={(event) => setFilterExecutiveId(event.target.value)}>
                <option value="">All executives</option>
                {rows.map((row) => (
                  <option key={row.executive?._id} value={row.executive?._id}>
                    {row.executive?.name || "Sales Executive"} · {row.executive?.userId || "-"}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="live-tracking-roster-heading">
            <strong>Sales Executives</strong>
            <span>{visibleRows.length}</span>
          </div>

          {loading && !rows.length ? (
            <div className="live-tracking-empty">Loading locations...</div>
          ) : visibleRows.length ? visibleRows.map((row, index) => (
            <button
              type="button"
              key={row.executive?._id || index}
              className={`live-tracking-person ${selectedExecutiveId === String(row.executive?._id) ? "selected" : ""}`}
              onClick={() => setSelectedExecutiveId(String(row.executive?._id || ""))}
            >
              <span className="live-tracking-avatar" style={{ "--marker-hue": (index * 137.508) % 360 }}>
                {String(row.executive?.name || "S").slice(0, 1).toUpperCase()}
              </span>
              <span className="live-tracking-person-data">
                <strong>{row.executive?.name || "Sales Executive"}</strong>
                <small>{row.executive?.userId || row.executive?.mobile || "ID unavailable"}</small>
                <small>{row.attendance?.liveLocation?.updatedAt
                  ? `Updated ${formatTime(row.attendance.liveLocation.updatedAt)}`
                  : "No location update today"}</small>
                {row.attendance?.liveLocation?.accuracy != null && (
                  <small>GPS accuracy ±{Math.round(row.attendance.liveLocation.accuracy)} m</small>
                )}
                {isGpsSignalLost(row) && <small className="live-tracking-gps-lost">GPS signal lost / stale</small>}
              </span>
              <span className="live-tracking-statuses">
                <span className={`live-tracking-status ${statusClass(row.trackingStatus)}`}>
                  {statusLabel(row.trackingStatus)}
                </span>
                <span className={`live-tracking-connection ${row.connected ? "online" : "offline"}`}>
                  {row.connected ? "Online" : "Offline"}
                </span>
              </span>
            </button>
          )) : (
            <div className="live-tracking-empty">No sales executives match these filters.</div>
          )}
        </aside>

        <section className="live-tracking-map-panel">
          <MapContainer
            className="live-tracking-map"
            center={[18.5204, 73.8567]}
            zoom={11}
            scrollWheelZoom
            aria-label="Sales executive map"
          >
            <TileLayer
              url={MAP_TILE_URL}
              attribution={MAP_TILE_ATTRIBUTION}
              maxZoom={19}
            />
            <FitMapBounds positions={mapPositions} />
            {visibleRows.map((row, index) => {
              const attendance = row.attendance;
              const location = coordinate(attendance?.liveLocation) ||
                coordinate(attendance?.checkOut) ||
                coordinate(attendance?.checkIn);
              const position = toLeafletPosition(location);
              if (!position) return null;
              const name = row.executive?.name || "Sales Executive";
              return (
                <Marker
                  key={row.executive?._id || index}
                  position={position}
                  icon={createMapIcon(name.slice(0, 1).toUpperCase(), `hsl(${(index * 137.508) % 360}, 72%, 42%)`)}
                  eventHandlers={{
                    click: () => setSelectedExecutiveId(String(row.executive?._id || "")),
                  }}
                >
                  <Popup>
                    <strong>{name}</strong><br />
                    ID: {row.executive?.userId || "-"}<br />
                    Status: {statusLabel(row.trackingStatus)}<br />
                    Updated: {formatTime(attendance?.liveLocation?.updatedAt)}
                  </Popup>
                </Marker>
              );
            })}
            {selectedAttendance && (
              <>
                {routeSegments.map((positions, index) => (
                  <Polyline
                    key={`route-${index}`}
                    positions={positions}
                    pathOptions={{ color: "#163f9b", opacity: 0.85, weight: 5 }}
                  />
                ))}
                {[
                  {
                    point: selectedAttendance.checkIn,
                    label: "I",
                    color: "#17834b",
                    title: "Check-in",
                  },
                  {
                    point: selectedAttendance.checkOut,
                    label: "O",
                    color: "#c63737",
                    title: "Check-out",
                  },
                ].map(({ point, label, color, title }) => {
                  const position = toLeafletPosition(coordinate(point));
                  if (!position) return null;
                  return (
                    <Marker
                      key={title}
                      position={position}
                      icon={createMapIcon(label, color, 26)}
                    >
                      <Popup>
                        <strong>{title} location</strong><br />
                        {formatTime(point.timestamp)}
                      </Popup>
                    </Marker>
                  );
                })}
                {(selectedAttendance.stopHistory || []).map((stop, index) => {
                  const position = toLeafletPosition(coordinate(stop));
                  if (!position) return null;
                  return (
                    <CircleMarker
                      key={`stop-${stop.startTime || index}`}
                      center={position}
                      radius={8}
                      pathOptions={{ color: "#fff", weight: 2, fillColor: "#e47b00", fillOpacity: 1 }}
                    >
                      <Popup>
                        <strong>Stop</strong><br />
                        {formatTime(stop.startTime)} – {formatTime(stop.endTime)}<br />
                        Duration: {formatDuration(stop.durationSeconds)}
                      </Popup>
                    </CircleMarker>
                  );
                })}
                {selectedAttendance.activeStop && (() => {
                  const position = toLeafletPosition(coordinate(selectedAttendance.activeStop));
                  if (!position) return null;
                  return (
                    <CircleMarker
                      center={position}
                      radius={9}
                      pathOptions={{ color: "#fff", weight: 2, fillColor: "#e47b00", fillOpacity: 0.7 }}
                    >
                      <Popup>
                        <strong>Current stop</strong><br />
                        Since {formatTime(selectedAttendance.activeStop.startTime)}
                      </Popup>
                    </CircleMarker>
                  );
                })()}
              </>
            )}
          </MapContainer>
          <p className="live-tracking-map-note">
            Public OpenStreetMap tiles have usage limits; avoid bulk/offline downloads and use a suitable provider or self-hosted tiles for high-volume production.
          </p>
          {selectedAttendance && (
            <div className="live-tracking-detail">
              <div className="live-tracking-detail-heading">
                <div>
                  <strong>{selectedRow?.executive?.name || "Sales Executive"}</strong>
                  <span>{selectedRow?.executive?.userId || "-"}</span>
                </div>
                <span className="live-tracking-statuses">
                  <span className={`live-tracking-status ${statusClass(selectedRow?.trackingStatus)}`}>
                    {statusLabel(selectedRow?.trackingStatus)}
                  </span>
                  <span className={`live-tracking-connection ${selectedRow?.connected ? "online" : "offline"}`}>
                    {selectedRow?.connected ? "Online" : "Offline"}
                  </span>
                </span>
              </div>
              <div className="live-tracking-metrics">
                <div><small>Check-in</small><strong>{formatTime(selectedAttendance.checkIn?.timestamp)}</strong></div>
                <div><small>Check-out</small><strong>{formatTime(selectedAttendance.checkOut?.timestamp)}</strong></div>
                <div><small>Distance</small><strong>{Number(selectedAttendance.traveledDistanceKm || 0).toFixed(2)} km</strong></div>
                <div><small>Working</small><strong>{formatDuration(workingSeconds)}</strong></div>
                <div><small>Moving</small><strong>{formatDuration(selectedAttendance.movementTimeSeconds)}</strong></div>
                <div><small>Stopped</small><strong>{formatDuration(stoppedSeconds)}</strong></div>
                <div><small>Stops</small><strong>{selectedAttendance.stopHistory?.length || 0}</strong></div>
                <div><small>GPS Points</small><strong>{selectedAttendance.locationHistory?.length || 0}</strong></div>
                <div><small>GPS Accuracy</small><strong>{selectedAttendance.liveLocation?.accuracy == null ? "-" : `±${Math.round(selectedAttendance.liveLocation.accuracy)} m`}</strong></div>
              </div>
              <div className="live-tracking-stops">
                <strong><Clock3 size={14} /> Stop history</strong>
                {(selectedAttendance.stopHistory || []).length ? selectedAttendance.stopHistory.map((stop, index) => (
                  <div key={`${stop.startTime}-${index}`}>
                    <span>{formatTime(stop.startTime)} – {formatTime(stop.endTime)}</span>
                    <span>{formatDuration(stop.durationSeconds)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const location = coordinate(stop);
                        if (location) {
                          const { lat, lng } = location;
                          window.open(
                            `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`,
                            "_blank",
                            "noopener,noreferrer"
                          );
                        }
                      }}
                    >
                      <Navigation size={13} /> Map
                    </button>
                  </div>
                )) : <small>No qualifying stops recorded.</small>}
                {!!selectedAttendance.signalGaps?.length && (
                  <div className="live-tracking-signal-gaps">
                    <strong>GPS signal gaps</strong>
                    {selectedAttendance.signalGaps.map((gap, index) => (
                      <span key={`${gap.startedAt}-${index}`}>
                        {formatTime(gap.startedAt)} – {formatTime(gap.endedAt)} · {formatDuration(gap.durationSeconds)} (not counted as a stop)
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
