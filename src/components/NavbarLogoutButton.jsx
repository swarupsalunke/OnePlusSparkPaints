import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import "../css/NavbarLogoutButton.css";

const NavbarLogoutButton = () => {
  const navigate = useNavigate();

  const handleLogout = () => {
    ["token", "user", "accessToken", "authToken"].forEach((key) => {
      localStorage.removeItem(key);
    });

    navigate("/", { replace: true });
  };

  return (
    <button
      type="button"
      className="navbar-logout-button"
      onClick={handleLogout}
      aria-label="Logout"
      title="Logout"
    >
      <LogOut size={17} />
      <span>Logout</span>
    </button>
  );
};

export default NavbarLogoutButton;
