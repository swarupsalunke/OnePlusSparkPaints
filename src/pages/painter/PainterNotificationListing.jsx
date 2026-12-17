import React, { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import "../../css/painter/PainterNotificationListing.css";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";

const PainterNotificationListing = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const openedLocationKey = useRef(null);

  const [notifications, setNotifications] = useState([]);
  const [activeTab, setActiveTab] = useState("ALL");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  useEffect(() => {
    const notificationId = location.state?.notificationId;
    if (!notificationId || loading || openedLocationKey.current === location.key) {
      return;
    }

    openedLocationKey.current = location.key;
    navigate(`/painter/notification-details/${notificationId}`, {
      replace: true,
      state: null,
    });
  }, [location, loading, navigate]);

  const fetchNotifications = async () => {
    try {
      setLoading(true);

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/api/painter/notifications`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to fetch notifications"
        );
      }

      setNotifications(data.notifications || []);
    } catch (error) {
      console.error("Fetch painter notifications error:", error);

      toast.error(
        error.message || "Failed to load notifications"
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredNotifications =
    activeTab === "ALL"
      ? notifications
      : notifications.filter((notification) => {
          const text = `${notification.title || ""} ${
            notification.message || ""
          }`.toLowerCase();

          if (activeTab === "REWARDS") {
            return (
              text.includes("reward") ||
              text.includes("point") ||
              text.includes("redemption")
            );
          }

          if (activeTab === "SCHEMES") {
            return text.includes("scheme") || text.includes("offer");
          }

          return true;
        });

  const handleNotificationClick = (id) => {
    navigate(`/painter/notification-details/${id}`);
  };

  return (
    <div className="painter-notification-listing-page">
      <div className="painter-notification-page-header">
        <h1>Notification Listing</h1>

        <p>
          Oneplus Spark PAINTS <span>•</span> Painter experience
        </p>
      </div>

      <div className="painter-notification-card">
        <div className="painter-notification-card-header">
          <h2>All Notifications</h2>

          <div className="painter-notification-tabs">
            <button
              type="button"
              className={
                activeTab === "ALL"
                  ? "painter-notification-tab active"
                  : "painter-notification-tab"
              }
              onClick={() => setActiveTab("ALL")}
            >
              All {notifications.length}
            </button>

            <button
              type="button"
              className={
                activeTab === "REWARDS"
                  ? "painter-notification-tab active"
                  : "painter-notification-tab"
              }
              onClick={() => setActiveTab("REWARDS")}
            >
              Rewards
            </button>

            <button
              type="button"
              className={
                activeTab === "SCHEMES"
                  ? "painter-notification-tab active"
                  : "painter-notification-tab"
              }
              onClick={() => setActiveTab("SCHEMES")}
            >
              Schemes
            </button>
          </div>
        </div>

        {loading ? (
          <div className="painter-notification-state">
            Loading notifications...
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="painter-notification-state">
            No notifications available.
          </div>
        ) : (
          <div className="painter-notification-list">
            {filteredNotifications.map((notification) => (
              <button
                type="button"
                className="painter-notification-row"
                key={notification._id}
                onClick={() =>
                  handleNotificationClick(notification._id)
                }
              >
                <div className="painter-notification-icon">
                  <Bell size={18} />
                </div>

                <div className="painter-notification-content">
                  <h3>{notification.title}</h3>

                  <p>{notification.message}</p>
                </div>

              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PainterNotificationListing;