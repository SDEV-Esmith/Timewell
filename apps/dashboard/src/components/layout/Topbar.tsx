import { useAuth } from "../../context/AuthContext";
import { useNavigate, useLocation } from "react-router-dom";
import { LogOut, Bell } from "lucide-react";
import "../../styles/Topbar.css";
import { useBusiness } from "../../context/BusinessContext";
function Topbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { activeBusiness } = useBusiness();
  const pageInfo: Record<string, { title: string; description: string }> = {
    "/dashboard": {
      title: "Overview",
      description: "Here's what's happening with your business today.",
    },
    "/calendar": {
      title: "Calendar",
      description: "View and manage your business schedule.",
    },
    "/appointments": {
      title: "Appointments",
      description: "Manage your upcoming and past appointments.",
    },
    "/customers": {
      title: "Customers",
      description: "Manage your customer information.",
    },
    "/services": {
      title: "Services",
      description: "Manage the services your business offers.",
    },
    "/employees": {
      title: "Employees",
      description: "Manage your team and employee information.",
    },
    "/settings": {
      title: "Settings",
      description: "Manage your business preferences.",
    },
  };

  const currentPage = pageInfo[location.pathname] ?? {
    title: "Dashboard",
    description: "Welcome to Timewell.",
  };
  async function handleLogout() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-heading">
        <h1>{currentPage.title}</h1>
        <p>{currentPage.description}</p>
      </div>
      <span>{activeBusiness?.name ?? "No business selected"}</span>

      <div className="topbar-actions">
        <button className="notification-button" aria-label="Notifications">
          <Bell size={19} />
        </button>

        <div className="topbar-user">
          <div className="user-avatar">
            {user?.firstName.charAt(0)}
            {user?.lastName.charAt(0)}
          </div>

          <div className="user-details">
            <span>
              {user?.firstName} {user?.lastName}
            </span>
            <small>Account</small>
          </div>
        </div>

        <button
          className="logout-button"
          onClick={handleLogout}
          aria-label="Log out"
          title="Log out"
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}

export default Topbar;
