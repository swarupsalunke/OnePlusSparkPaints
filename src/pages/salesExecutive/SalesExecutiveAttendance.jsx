import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import {
  Camera,
  MapPin,
  LogIn,
  LogOut,
  History,
  RefreshCw,
  CheckCircle2,
  Clock3,
} from "lucide-react";
import "../../css/salesExecutive/SalesExecutiveAttendance.css";
import { getMediaUrl } from "../../utils/mediaUrl";
import { API_BASE_URL } from "../../config/api";
import {
  isNativeAttendanceTrackingAvailable,
  startNativeAttendanceTracking,
  stopNativeAttendanceTracking,
} from "../../services/attendanceLocation";

const LOCATION_TRACKING_INTERVAL_MS = Math.max(
  10000,
  Number(import.meta.env.VITE_LOCATION_TRACKING_INTERVAL_MS) || 30000
);
const CHECK_IN_MAX_ACCURACY_METERS = 200;
const GPS_FIX_WAIT_MS = 20000;

const SalesExecutiveAttendance = () => {
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [historyFilters, setHistoryFilters] = useState({
    startDate: "",
    endDate: "",
    status: "",
  });
  const [historyError, setHistoryError] = useState("");
  const [pageError, setPageError] = useState("");
  const [todayLoading, setTodayLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);

  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [gpsAccuracy, setGpsAccuracy] = useState(null);

  const [remarks, setRemarks] = useState("");
  const [selfie, setSelfie] = useState(null);
  const [selfiePreview, setSelfiePreview] = useState("");

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraOpening, setCameraOpening] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const cameraRequestRef = useRef(0);
  const lastLocationUpdateRef = useRef(0);

  const getToken = () =>
    localStorage.getItem("token") ||
    localStorage.getItem("authToken") ||
    localStorage.getItem("accessToken");

  const fetchTodayAttendance = useCallback(async () => {
    setTodayLoading(true);
    try {
      const token = getToken();
      if (!token) throw new Error("Please sign in again to view attendance.");

      const response = await axios.get(
        `${API_BASE_URL}/api/sales-executive/attendance/today`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.data?.success || !("attendance" in response.data)) {
        throw new Error("Invalid attendance response.");
      }
      setTodayAttendance(response.data.attendance);
      setPageError("");
      return response.data.attendance;
    } catch (error) {
      console.error("Today's attendance error:", error);
      setTodayAttendance(null);
      setPageError(
        error.response?.data?.message ||
          error.message ||
          "Unable to load today's attendance."
      );
      return null;
    } finally {
      setTodayLoading(false);
    }
  }, []);

  const fetchAttendanceHistory = useCallback(async (filters = {}) => {
    setHistoryLoading(true);
    try {
      const token = getToken();
      if (!token) throw new Error("Please sign in again to view attendance.");

      const response = await axios.get(
        `${API_BASE_URL}/api/sales-executive/attendance/history`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          params: Object.fromEntries(
            Object.entries(filters).filter(([, value]) => value)
          ),
        }
      );

      if (!response.data?.success || !Array.isArray(response.data.attendance)) {
        throw new Error("Invalid attendance history response.");
      }
      setAttendanceHistory(response.data.attendance);
      setHistoryError("");
    } catch (error) {
      console.error("Attendance history error:", error);
      setAttendanceHistory([]);
      setHistoryError(
        error.response?.data?.message ||
          error.message ||
          "Unable to load attendance history."
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTodayAttendance();
    void fetchAttendanceHistory();

    return () => {
      cameraRequestRef.current += 1;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [fetchAttendanceHistory, fetchTodayAttendance]);

  useEffect(() => {
    if (todayAttendance?.status !== "CHECKED_IN") {
      if (
        todayAttendance?.status === "CHECKED_OUT" &&
        isNativeAttendanceTrackingAvailable()
      ) {
        stopNativeAttendanceTracking().catch((error) => {
          console.error("Native background tracking could not stop:", error);
        });
      }
      return undefined;
    }

    const token = getToken();
    if (!token) return undefined;

    if (isNativeAttendanceTrackingAvailable()) {
      let active = true;
      startNativeAttendanceTracking({
        token,
        apiUrl: `${API_BASE_URL}/api/sales-executive/attendance/live-location`,
        intervalMs: LOCATION_TRACKING_INTERVAL_MS,
      }).catch((error) => {
        if (active) {
          console.error("Native background tracking could not start:", error);
          setPageError("GPS tracking could not start. Keep the app open and check location permissions.");
        }
      });
      return () => { active = false; };
    }

    if (!navigator.geolocation) {
      setPageError("GPS tracking is not available in this browser.");
      return undefined;
    }

    let lastAccuracyUpdate = 0;
    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        const now = Date.now();
        if (now - lastLocationUpdateRef.current < 30000) return;
        lastLocationUpdateRef.current = now;

        try {
          await axios.put(
            `${API_BASE_URL}/api/sales-executive/attendance/live-location`,
            {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              speed: position.coords.speed,
              timestamp: position.timestamp,
            },
            { headers: { Authorization: `Bearer ${token}` } }
          );
        } catch (error) {
          if (now - lastAccuracyUpdate > 300000) {
            lastAccuracyUpdate = now;
            console.error("Automatic live location update error:", error);
          }
        }
      },
      (error) => {
        console.error("Automatic GPS tracking error:", error);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 15000,
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [todayAttendance?.status]);

  useEffect(() => {
    if (todayAttendance?.status !== "CHECKED_IN") return undefined;
    const token = getToken();
    if (!token) return undefined;
    const socket = io(API_BASE_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
    });
    return () => socket.disconnect();
  }, [todayAttendance?.status]);

  useEffect(() => {
    let active = true;
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch((error) => {
        console.error("Camera preview error:", error);
        if (active) setCameraError("Unable to start the camera preview. Please try again.");
      });
    }
    return () => { active = false; };
  }, [cameraOpen]);

  useEffect(
    () => () => {
      if (selfiePreview) URL.revokeObjectURL(selfiePreview);
    },
    [selfiePreview]
  );

  const getCurrentLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this device/browser."));
        return;
      }

      setLocationLoading(true);
      let bestPosition = null;
      let watchId = null;
      let settled = false;
      let timerId;

      const finish = (position, error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timerId);
        if (watchId != null) navigator.geolocation.clearWatch(watchId);
        setLocationLoading(false);

        if (error) {
          reject(error);
          return;
        }
        if (!position) {
          reject(new Error("Could not get a GPS fix. Enable device location and try again."));
          return;
        }

        const location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          speed: position.coords.speed,
          timestamp: position.timestamp,
        };
        if (location.accuracy > CHECK_IN_MAX_ACCURACY_METERS) {
          reject(new Error(
            `GPS accuracy is about ${Math.round(location.accuracy)} m. Move outdoors or enable precise location, then try again. Check-in needs accuracy within ${CHECK_IN_MAX_ACCURACY_METERS} m.`
          ));
          return;
        }
        resolve(location);
      };

      timerId = window.setTimeout(() => finish(bestPosition), GPS_FIX_WAIT_MS);

      try {
        watchId = navigator.geolocation.watchPosition(
          (position) => {
            if (!Number.isFinite(position.coords.accuracy) || position.coords.accuracy < 0) return;
            if (!bestPosition || position.coords.accuracy < bestPosition.coords.accuracy) {
              bestPosition = position;
              setLatitude(position.coords.latitude);
              setLongitude(position.coords.longitude);
              setGpsAccuracy(position.coords.accuracy);
            }
            if (position.coords.accuracy <= 50) finish(position);
          },
          (error) => {
            if (error.code === error.PERMISSION_DENIED) {
              finish(null, new Error("Location permission is required for attendance."));
            } else if (error.code === error.POSITION_UNAVAILABLE) {
              finish(null, new Error("Location information is unavailable. Enable device location and try again."));
            } else if (error.code === error.TIMEOUT) {
              if (!bestPosition) {
                finish(null, new Error("Location request timed out. Enable precise location and try again."));
              }
            }
          },
          {
            enableHighAccuracy: true,
            timeout: GPS_FIX_WAIT_MS + 5000,
            maximumAge: 0,
          }
        );
      } catch (error) {
        finish(null, error);
      }
    });
  };

  const startCamera = async () => {
    if (cameraOpening || cameraOpen) return;
    const requestId = ++cameraRequestRef.current;
    setCameraOpening(true);
    setCameraError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        alert("Camera is not supported by this browser/device.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
        },
        audio: false,
      });

      if (requestId !== cameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setCameraOpen(true);
    } catch (error) {
      if (requestId === cameraRequestRef.current) {
        console.error("Camera error:", error);
        alert("Camera permission is required for selfie capture.");
      }
    } finally {
      if (requestId === cameraRequestRef.current) setCameraOpening(false);
    }
  };

  const stopCamera = () => {
    cameraRequestRef.current += 1;
    setCameraOpening(false);
    setCameraError("");
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    setCameraOpen(false);
  };

  const captureSelfie = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video.videoWidth || !video.videoHeight) {
      alert("Camera is not ready yet. Please try again.");
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    if (!context) {
      alert("Unable to capture an image from the camera.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const requestId = cameraRequestRef.current;
    canvas.toBlob(
      (blob) => {
        if (requestId !== cameraRequestRef.current) return;
        if (!blob) {
          alert("Unable to capture an image from the camera.");
          return;
        }

        const file = new File(
          [blob],
          `attendance-selfie-${Date.now()}.jpg`,
          {
            type: "image/jpeg",
          }
        );

        setSelfie(file);
        setSelfiePreview(URL.createObjectURL(file));

        stopCamera();
      },
      "image/jpeg",
      0.9
    );
  };

  const handleGetLocation = async () => {
    try {
      await getCurrentLocation();
    } catch (error) {
      alert(error.message || "Unable to get your location.");
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      fetchTodayAttendance(),
      fetchAttendanceHistory(historyFilters),
    ]);
    setRefreshing(false);
  };

  const handleApplyHistoryFilters = () => {
    void fetchAttendanceHistory(historyFilters);
  };

  const handleClearHistoryFilters = () => {
    const clearedFilters = { startDate: "", endDate: "", status: "" };
    setHistoryFilters(clearedFilters);
    void fetchAttendanceHistory(clearedFilters);
  };

  const handleCheckIn = async () => {
    if (todayAttendance) {
      alert("Attendance is already marked for today.");
      return;
    }

    if (!selfie) {
      alert("Please capture your selfie before check-in.");
      return;
    }

    try {
      setLoading(true);
      const token = getToken();
      if (!token) throw new Error("Please sign in again to check in.");

      const location = await getCurrentLocation();

      const formData = new FormData();

      formData.append("latitude", location.latitude);
      formData.append("longitude", location.longitude);
      formData.append("accuracy", location.accuracy);
      if (location.speed != null) formData.append("speed", location.speed);
      formData.append("timestamp", location.timestamp);
      formData.append("remarks", remarks);
      formData.append("selfie", selfie);

      const response = await axios.post(
        `${API_BASE_URL}/api/sales-executive/attendance/check-in`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.data?.success) {
        throw new Error(response.data?.message || "Failed to check in.");
      }
      alert(response.data.message);

      setRemarks("");
      setSelfie(null);

      setSelfiePreview("");

      await Promise.all([
        fetchTodayAttendance(),
        fetchAttendanceHistory(historyFilters),
      ]);
    } catch (error) {
      console.error("Check-in error:", error);
      if (error.response?.status === 409 || !error.response) {
        const latestAttendance = await fetchTodayAttendance();
        await fetchAttendanceHistory(historyFilters);
        if (latestAttendance) {
          alert("Check-in was already completed. Your attendance has been refreshed.");
          return;
        }
      }
      alert(error.response?.data?.message || error.message || "Failed to check-in.");
    } finally {
      setLoading(false);
    }
  };

  const handleCheckOut = async () => {
    if (!todayAttendance) {
      alert("Please check-in before check-out.");
      return;
    }

    if (todayAttendance.status === "CHECKED_OUT") {
      alert("You have already checked-out for today.");
      return;
    }

    try {
      setLoading(true);
      const token = getToken();
      if (!token) throw new Error("Please sign in again to check out.");

      let location = null;
      try {
        location = await getCurrentLocation();
      } catch (locationError) {
        console.warn("Check-out location unavailable:", locationError);
        if (!window.confirm("GPS location is unavailable. Check out without saving a final location?")) {
          return;
        }
      }

      const response = await axios.post(
        `${API_BASE_URL}/api/sales-executive/attendance/check-out`,
        location || {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.data?.success) {
        throw new Error(response.data?.message || "Failed to check out.");
      }
      if (isNativeAttendanceTrackingAvailable()) {
        try {
          await stopNativeAttendanceTracking();
        } catch (trackingError) {
          console.error("Could not stop native tracking after check-out:", trackingError);
        }
      }
      alert(
        location
          ? response.data.message
          : `${response.data.message} Final GPS location was unavailable.`
      );

      await Promise.all([
        fetchTodayAttendance(),
        fetchAttendanceHistory(historyFilters),
      ]);
    } catch (error) {
      console.error("Check-out error:", error);
      if (error.response?.status === 409 || !error.response) {
        const latestAttendance = await fetchTodayAttendance();
        await fetchAttendanceHistory(historyFilters);
        if (latestAttendance?.status === "CHECKED_OUT" && isNativeAttendanceTrackingAvailable()) {
          await stopNativeAttendanceTracking().catch((trackingError) => {
            console.error("Could not stop native tracking after refreshing checkout:", trackingError);
          });
        }
        if (latestAttendance?.status === "CHECKED_OUT") {
          alert("Check-out was already completed. Your attendance has been refreshed.");
          return;
        }
      }
      alert(error.response?.data?.message || error.message || "Failed to check-out.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateLiveLocation = async () => {
    try {
      setLoading(true);
      const token = getToken();
      if (!token) throw new Error("Please sign in again to update your location.");
      const location = await getCurrentLocation();

      const response = await axios.put(
        `${API_BASE_URL}/api/sales-executive/attendance/live-location`,
        location,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!response.data?.success || !response.data.liveLocation) {
        throw new Error(response.data?.message || "Unable to update live location.");
      }
      setTodayAttendance((attendance) =>
        attendance
          ? { ...attendance, liveLocation: response.data.liveLocation }
          : attendance
      );
      alert(response.data.message);
    } catch (error) {
      console.error("Live location update error:", error);
      alert(
        error.response?.data?.message ||
          error.message ||
          "Unable to update live location."
      );
    } finally {
      setLoading(false);
    }
  };

  const formatDateTime = (value) => {
    if (!value) return "-";

    return new Date(value).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const formatDate = (value) => {
    if (!value) return "-";

    return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
      dateStyle: "medium",
    });
  };

  const formatWorkingDuration = (attendance) => {
    const startedAt = attendance.checkIn?.timestamp
      ? new Date(attendance.checkIn.timestamp).getTime()
      : null;
    if (startedAt == null || Number.isNaN(startedAt)) return "-";
    const seconds = attendance.workingTimeSeconds ||
      (attendance.status === "CHECKED_IN" ? Math.max(0, (Date.now() - startedAt) / 1000) : 0);
    const minutes = Math.floor(seconds / 60);
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  };

  const isCheckedIn =
    todayAttendance?.status === "CHECKED_IN";

  const isCheckedOut =
    todayAttendance?.status === "CHECKED_OUT";
  const hasCoordinates = (lat, lon) =>
    lat !== null && lat !== undefined && lon !== null && lon !== undefined;

  return (
    <div className="sales-executive-attendance">
      <div className="sales-executive-attendance-header">
        <div>
          <h1>Attendance Management</h1>
          <p>Manage your daily attendance and location.</p>
          {todayAttendance?.status === "CHECKED_IN" && (
            <p className="attendance-tracking-active" role="status">
              GPS tracking is active until you check out. Your location is shared with the Admin.
            </p>
          )}
        </div>

        <button
          type="button"
          className="sales-executive-attendance-refresh"
          onClick={handleRefresh}
          disabled={refreshing || todayLoading || historyLoading || loading}
        >
          <RefreshCw size={18} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {pageError && (
        <div className="attendance-error" role="alert">
          {pageError}
        </div>
      )}

      <div className="sales-executive-attendance-grid">
        <div className="sales-executive-attendance-card">
          <div className="sales-executive-attendance-card-header">
            <div>
              <h2>Today's Attendance</h2>
              <p>Check-in and check-out details</p>
            </div>

            {todayLoading ? (
              <span className="attendance-status not-marked">Loading</span>
            ) : pageError ? (
              <span className="attendance-status not-marked">Unavailable</span>
            ) : isCheckedOut ? (
              <span className="attendance-status checked-out">
                Checked Out
              </span>
            ) : isCheckedIn ? (
              <span className="attendance-status checked-in">
                Checked In
              </span>
            ) : (
              <span className="attendance-status not-marked">
                Not Marked
              </span>
            )}
          </div>

          <div className="sales-executive-attendance-details">
            <div className="attendance-detail-item">
              <Clock3 size={19} />
              <div>
                <span>Check-In</span>
                <strong>
                  {formatDateTime(todayAttendance?.checkIn?.timestamp)}
                </strong>
              </div>
            </div>

            <div className="attendance-detail-item">
              <LogOut size={19} />
              <div>
                <span>Check-Out</span>
                <strong>
                  {formatDateTime(todayAttendance?.checkOut?.timestamp)}
                </strong>
              </div>
            </div>

            <div className="attendance-detail-item">
              <MapPin size={19} />
              <div>
                <span>Check-In Location</span>
                <strong>
                  {hasCoordinates(
                    todayAttendance?.checkIn?.latitude,
                    todayAttendance?.checkIn?.longitude
                  )
                    ? `${todayAttendance.checkIn.latitude}, ${todayAttendance.checkIn.longitude}`
                    : "-"}
                </strong>
              </div>
            </div>

            <div className="attendance-detail-item">
              <MapPin size={19} />
              <div>
                <span>Check-Out Location</span>
                <strong>
                  {hasCoordinates(
                    todayAttendance?.checkOut?.latitude,
                    todayAttendance?.checkOut?.longitude
                  )
                    ? `${todayAttendance.checkOut.latitude}, ${todayAttendance.checkOut.longitude}`
                    : "-"}
                </strong>
              </div>
            </div>

            <div className="attendance-detail-item">
              <MapPin size={19} />
              <div>
                <span>Latest Live Location</span>
                <strong>
                  {hasCoordinates(
                    todayAttendance?.liveLocation?.latitude,
                    todayAttendance?.liveLocation?.longitude
                  )
                    ? `${todayAttendance.liveLocation.latitude}, ${todayAttendance.liveLocation.longitude}`
                    : "-"}
                </strong>
              </div>
            </div>

            <div className="attendance-detail-item">
              <CheckCircle2 size={19} />
              <div>
                <span>Remarks</span>
                <strong>
                  {todayAttendance?.checkIn?.remarks || "-"}
                </strong>
              </div>
            </div>
          </div>

          {todayAttendance?.checkIn?.selfie && (
            <div className="attendance-saved-selfie">
              <span>Check-In Selfie</span>

              <img
                src={getMediaUrl(todayAttendance.checkIn.selfie)}
                alt="Attendance selfie"
              />
            </div>
          )}

          {!todayAttendance && !todayLoading && !pageError && (
            <div className="sales-executive-attendance-form">
              <div className="attendance-camera-section">
                {cameraOpen ? (
                  <div className="attendance-camera-preview">
                    {cameraError && <p className="attendance-error" role="alert">{cameraError}</p>}
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                    />

                    <div className="attendance-camera-actions">
                      <button
                        type="button"
                        onClick={captureSelfie}
                        className="attendance-primary-button"
                      >
                        <Camera size={18} />
                        Capture Selfie
                      </button>

                      <button
                        type="button"
                        onClick={stopCamera}
                        className="attendance-secondary-button"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : selfiePreview ? (
                  <div className="attendance-selfie-preview">
                    <img
                      src={selfiePreview}
                      alt="Selfie preview"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        setSelfie(null);
                        setSelfiePreview("");
                      }}
                      className="attendance-secondary-button"
                    >
                      Retake Selfie
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="attendance-camera-button"
                    disabled={cameraOpening}
                  >
                    <Camera size={24} />
                    <span>{cameraOpening ? "Opening camera..." : "Capture Selfie"}</span>
                    <small>Selfie is mandatory for check-in</small>
                  </button>
                )}
              </div>

              <canvas
                ref={canvasRef}
                className="attendance-hidden-canvas"
              />

              <div className="attendance-location-status">
                <MapPin size={20} />

                <div>
                  <strong>GPS Location</strong>

                  <span>
                    {hasCoordinates(latitude, longitude)
                      ? `${latitude}, ${longitude}${gpsAccuracy == null ? "" : ` · accuracy ±${Math.round(gpsAccuracy)} m`}`
                      : "Location will be captured during check-in"}
                  </span>
                  {gpsAccuracy != null && gpsAccuracy > 50 && (
                    <small>GPS accuracy above 50 m is approximate; route tracking will record only better-quality points.</small>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleGetLocation}
                  disabled={locationLoading}
                >
                  {locationLoading ? "Getting..." : "Get Location"}
                </button>
              </div>

              <div className="attendance-remarks">
                <label htmlFor="attendanceRemarks">
                  Attendance Remarks
                </label>

                <textarea
                  id="attendanceRemarks"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter remarks"
                  rows="3"
                />
              </div>

              <button
                type="button"
                className="attendance-check-in-button"
                onClick={handleCheckIn}
                disabled={loading || todayLoading || locationLoading || !selfie}
              >
                <LogIn size={19} />
                {loading ? "Processing..." : "Check In"}
              </button>
            </div>
          )}

          {isCheckedIn && !pageError && (
            <div className="attendance-active-actions">
              <button
                type="button"
                className="attendance-live-location-button"
                onClick={handleUpdateLiveLocation}
                disabled={loading || todayLoading || locationLoading}
              >
                <MapPin size={18} />
                Update Live Location
              </button>
              <button
                type="button"
                className="attendance-check-out-button"
                onClick={handleCheckOut}
                disabled={loading || todayLoading || locationLoading}
              >
                <LogOut size={19} />
                {loading ? "Processing..." : "Check Out"}
              </button>
            </div>
          )}
        </div>

        <div className="sales-executive-attendance-card">
          <div className="sales-executive-attendance-card-header">
            <div>
              <h2>Attendance History</h2>
              <p>Your previous attendance records</p>
            </div>

            <History size={20} />
          </div>

          <div className="attendance-history-filters">
            <label>
              From
              <input
                type="date"
                value={historyFilters.startDate}
                onChange={(event) =>
                  setHistoryFilters((filters) => ({
                    ...filters,
                    startDate: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={historyFilters.endDate}
                onChange={(event) =>
                  setHistoryFilters((filters) => ({
                    ...filters,
                    endDate: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              Status
              <select
                value={historyFilters.status}
                onChange={(event) =>
                  setHistoryFilters((filters) => ({
                    ...filters,
                    status: event.target.value,
                  }))
                }
              >
                <option value="">All statuses</option>
                <option value="CHECKED_IN">Checked In</option>
                <option value="CHECKED_OUT">Checked Out</option>
              </select>
            </label>
            <div className="attendance-history-filter-actions">
              <button type="button" onClick={handleApplyHistoryFilters} disabled={historyLoading || refreshing}>
                Apply
              </button>
              <button type="button" onClick={handleClearHistoryFilters} disabled={historyLoading || refreshing}>
                Clear
              </button>
            </div>
          </div>

          {historyError && (
            <div className="attendance-error" role="alert">
              {historyError}
            </div>
          )}

          <div className="attendance-history-list">
            {historyLoading && attendanceHistory.length === 0 ? (
              <div className="attendance-history-empty">
                <History size={32} />
                <p>Loading attendance history...</p>
              </div>
            ) : attendanceHistory.length === 0 && !historyError ? (
              <div className="attendance-history-empty">
                <History size={32} />
                <p>No attendance records match these filters.</p>
              </div>
            ) : (
              attendanceHistory.map((attendance) => (
                <div
                  className="attendance-history-item"
                  key={attendance._id}
                >
                  <div className="attendance-history-date">
                    <strong>{formatDate(attendance.date)}</strong>

                    <span
                      className={`attendance-status ${
                        attendance.status === "CHECKED_OUT"
                          ? "checked-out"
                          : "checked-in"
                      }`}
                    >
                      {attendance.status === "CHECKED_OUT"
                        ? "Checked Out"
                        : "Checked In"}
                    </span>
                  </div>

                  <div className="attendance-history-times">
                    <div>
                      <span>Check-In</span>
                      <strong>
                        {formatDateTime(
                          attendance.checkIn?.timestamp
                        )}
                      </strong>
                    </div>

                    <div>
                      <span>Check-Out</span>
                      <strong>
                        {formatDateTime(
                          attendance.checkOut?.timestamp
                        )}
                      </strong>
                    </div>
                    <div>
                      <span>Working Hours</span>
                      <strong>{formatWorkingDuration(attendance)}</strong>
                    </div>
                  </div>

                  <div className="attendance-history-location">
                    <MapPin size={16} />

                    <span>
                      Check-In:{" "}
                      {hasCoordinates(
                        attendance.checkIn?.latitude,
                        attendance.checkIn?.longitude
                      )
                        ? `${attendance.checkIn.latitude}, ${attendance.checkIn.longitude}`
                        : "-"}
                    </span>
                  </div>
                  {attendance.checkIn?.accuracy != null && (
                    <div className="attendance-history-location">
                      <MapPin size={16} />
                      <span>Check-In GPS accuracy: ±{Math.round(attendance.checkIn.accuracy)} m</span>
                    </div>
                  )}
                  <div className="attendance-history-location">
                    <LogOut size={16} />
                    <span>
                      Check-Out:{" "}
                      {hasCoordinates(
                        attendance.checkOut?.latitude,
                        attendance.checkOut?.longitude
                      )
                        ? `${attendance.checkOut.latitude}, ${attendance.checkOut.longitude}`
                        : "-"}
                    </span>
                  </div>
                  {attendance.checkOut?.accuracy != null && (
                    <div className="attendance-history-location">
                      <LogOut size={16} />
                      <span>Check-Out GPS accuracy: ±{Math.round(attendance.checkOut.accuracy)} m</span>
                    </div>
                  )}
                  {attendance.checkIn?.selfie && (
                    <div className="attendance-history-selfie">
                      <span>Check-in selfie</span>
                      <img src={getMediaUrl(attendance.checkIn.selfie)} alt={`Check-in selfie from ${formatDate(attendance.date)}`} loading="lazy" />
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SalesExecutiveAttendance;