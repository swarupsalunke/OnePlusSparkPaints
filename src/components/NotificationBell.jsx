import { useEffect, useState } from "react";
import axios from "axios";
import { Bell } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config/api.js";

const notificationTime = (notification) => {
  const time = new Date(notification.sentOn || notification.createdAt || 0).getTime();
  return Number.isFinite(time) ? time : 0;
};

const NotificationBell = ({ userType, buttonClassName, inboxPath }) => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [storageKey] = useState(() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "null");
      return user?.id ? `notificationsLastSeenAt:${userType}:${user.id}` : null;
    } catch (error) {
      console.error("Could not read notification user:", error);
      return null;
    }
  });
  const [lastSeenAt, setLastSeenAt] = useState(
    () => (storageKey ? Number(localStorage.getItem(storageKey)) || 0 : 0)
  );

  useEffect(() => {
    let active = true;

    const fetchNotifications = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get(
          `${API_BASE_URL}/api/notifications/inbox`,
          { headers: token ? { Authorization: `Bearer ${token}` } : {} }
        );
        if (!response.data?.success || !Array.isArray(response.data.notifications)) {
          throw new Error(response.data?.message || "Invalid notification response");
        }
        const audienceNotifications = response.data.notifications
          .filter(
            (notification) =>
              notification.status === "SENT" &&
              [userType, "ALL_USERS"].includes(notification.userType)
          )
          .sort((a, b) => notificationTime(b) - notificationTime(a));

        if (active) {
          setNotifications(audienceNotifications);
          setError("");
        }
      } catch (error) {
        console.error("Fetch notifications for navbar error:", error);
        if (active) setError("Unable to load notifications. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchNotifications();
    const intervalId = window.setInterval(fetchNotifications, 60000);
    window.addEventListener("focus", fetchNotifications);
    window.addEventListener("notifications:updated", fetchNotifications);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", fetchNotifications);
      window.removeEventListener("notifications:updated", fetchNotifications);
    };
  }, [userType]);

  const unreadCount = notifications.filter(
    (notification) => notificationTime(notification) > lastSeenAt
  ).length;

  const toggleNotifications = () => {
    if (!isOpen && !loading && !error) {
      const newestNotificationTime = notifications.reduce(
        (newest, notification) => Math.max(newest, notificationTime(notification)),
        lastSeenAt
      );
      if (storageKey) localStorage.setItem(storageKey, String(newestNotificationTime));
      setLastSeenAt(newestNotificationTime);
    }

    setIsOpen(!isOpen);
  };

  return (
    <div className="navbar-notification-wrapper">
      <button
        type="button"
        className={buttonClassName}
        onClick={toggleNotifications}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={isOpen}
        title="Notifications"
      >
        <Bell size={20} />
        {unreadCount > 0 && <span className="navbar-notification-dot" />}
      </button>

      {isOpen && (
        <div
          className="navbar-notification-menu"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="navbar-notification-menu-header">
            <strong>Notifications</strong>
            {unreadCount > 0 && <span>{unreadCount} new</span>}
          </div>

          {loading ? (
            <p className="navbar-notification-empty">Loading notifications...</p>
          ) : error ? (
            <p className="navbar-notification-empty" role="alert">{error}</p>
          ) : notifications.length ? (
            <div className="navbar-notification-list">
              {notifications.slice(0, 5).map((notification) => (
                <button
                  type="button"
                  className="navbar-notification-item"
                  key={notification._id || notification.notificationId}
                  onClick={() => {
                    setIsOpen(false);
                    navigate(inboxPath, userType === "SALES_EXECUTIVES"
                      ? { state: { notificationId: notification._id } }
                      : undefined);
                  }}
                >
                  <strong>{notification.title || "Notification"}</strong>
                  <span>
                    {notification.message || "No description provided."}
                  </span>
                  <small>
                    {new Date(
                      notification.sentOn ||
                        notification.createdAt ||
                        Date.now()
                    ).toLocaleString()}
                  </small>
                </button>
              ))}
            </div>
          ) : (
            <p className="navbar-notification-empty">
              No notifications for you.
            </p>
          )}

          <button
            type="button"
            className="navbar-notification-view-all"
            onClick={() => {
              setIsOpen(false);
              navigate(inboxPath);
            }}
          >
            View all notifications
          </button>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
