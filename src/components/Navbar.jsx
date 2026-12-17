import { useState } from "react";
import {
  Menu,
  Search,
  Plus,
  ClipboardCheck,
  CalendarDays,
  Moon,
  Grid3X3,
  ChevronDown,
  UserCircle,
} from "lucide-react";
import NavbarLogoutButton from "./NavbarLogoutButton.jsx";
import NotificationBell from "./NotificationBell.jsx";

const Navbar = () => {
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");

  let user = null;
  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch (error) {
    console.error("Could not read navbar user:", error);
  }

  const name = typeof user?.name === "string" ? user.name.trim() : "";
  const role = typeof user?.role === "string"
    ? user.role.trim().toLowerCase().split("_").filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ")
    : "";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase()).join("");
  const userRole = String(user?.role || "").toUpperCase();
  const notificationInboxPath = {
    SUPER_ADMIN: "/notification-management",
    PAINTER: "/painter/notification-listing",
    DEALER: "/dealer/notifications",
    SALES_EXECUTIVE: "/sales-executive/notifications",
    STORE_MANAGER: "/notifications",
    MANAGER: "/notifications",
    STORE_CASHIER: "/notifications",
  }[userRole] || "/notifications";

  return (
    <header className="top-navbar">

      {/* ================= LEFT ================= */}
      <div className="navbar-left">
        {/* Search */}
        {/* <div className="navbar-search">
          <input
            type="text"
            placeholder="Search anything..."
          />

          <span className="search-shortcut">
            Ctrl + K
          </span>
        </div> */}

      </div>


      {/* ================= RIGHT ================= */}
      <div className="navbar-right">

        {/* Add */}
        {/* <button className="navbar-icon-btn add-btn">
          <Plus size={20} />
        </button> */}

        


        {/* Notification */}
        <NotificationBell
          buttonClassName="navbar-icon-btn notification-btn"
          inboxPath={notificationInboxPath}
        />


        {/* Task / Checklist */}
        {/* <button className="navbar-icon-btn">
          <ClipboardCheck size={19} />
        </button> */}


        {/* Calendar */}
        
<div className="calendar-wrapper">
  <button
    className="navbar-icon-btn"
    onClick={() => setShowCalendar(!showCalendar)}
    type="button"
  >
    <CalendarDays size={19} />
  </button>

  {showCalendar && (
    <input
      type="date"
      className="calendar-input"
      value={selectedDate}
      onChange={(e) => {
        setSelectedDate(e.target.value);
        setShowCalendar(false);
      }}
      autoFocus
    />
  )}
</div>



        {/* Dark Mode */}
        {/* <button className="navbar-icon-btn">
          <Moon size={19} />
        </button> */}


        {/* Apps */}
        {/* <button className="navbar-icon-btn">
          <Grid3X3 size={19} />
        </button> */}


        {/* Profile */}
        <div className="navbar-profile">

          <div className="navbar-profile-image">
            {initials || <UserCircle size={25} />}
          </div>

          <div className="navbar-profile-info">

            <strong>
              {name || "User"}
            </strong>

            <span>
              {role || "Role unavailable"}
            </span>

          </div>

          {/* <ChevronDown
            size={15}
            className="profile-arrow"
          /> */}

        </div>

        <NavbarLogoutButton />

      </div>

    </header>
  );
};

export default Navbar;