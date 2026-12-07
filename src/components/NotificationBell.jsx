import { useEffect, useState } from "react";
import axios from "axios";
import { Bell } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config/api.js";

const NotificationBell = ({ userType, buttonClassName, inboxPath }) => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [lastSeenAt, setLastSeenAt] = useState(
    () => Number(localStorage.getItem(`notificationsLastSeenAt:${userType}`)) || 0
  );

  useEffect(() => {
    let active = true;

    const fetchNotifications = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get(
          `${API_BASE_URL}/api/notifications/inbox`,
          {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          }
        );
        const audienceNotifications = (
          response.data?.notifications || response.data?.data || []
        )
          .filter(
            (notification) =>
              (notification.status || "SENT") === "SENT" &&
              [userType, "ALL_USERS"].includes(notification.userType)
          )
          .sort(
            (a, b) =>
              new Date(b.createdAt || b.sentOn || 0) -
              new Date(a.createdAt || a.sentOn || 0)
          );

        if (active) setNotifications(audienceNotifications);
      } catch (error) {
        console.error("Fetch notifications for navbar error:", error);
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
    (notification) =>
      new Date(notification.createdAt || notification.sentOn || 0).getTime() >
      lastSeenAt
  ).length;

  const toggleNotifications = () => {
    if (!isOpen) {
      const newestNotificationTime = notifications.reduce(
        (newest, notification) =>
          Math.max(
            newest,
            new Date(notification.createdAt || notification.sentOn || 0).getTime()
          ),
        Date.now()
      );
      localStorage.setItem(
        `notificationsLastSeenAt:${userType}`,
        String(newestNotificationTime)
      );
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

          {notifications.length ? (
            <div className="navbar-notification-list">
              {notifications.slice(0, 5).map((notification) => (
                <button
                  type="button"
                  className="navbar-notification-item"
                  key={notification._id || notification.notificationId}
                  onClick={() => {
                    setIsOpen(false);
                    navigate(inboxPath);
                  }}
                >
                  <strong>{notification.title || "Notification"}</strong>
                  <span>
                    {notification.message || "No description provided."}
                  </span>
                  <small>
                    {new Date(
                      notification.createdAt ||
                        notification.sentOn ||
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
