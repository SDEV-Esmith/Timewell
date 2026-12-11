import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  CalendarDays,
  CalendarCheck,
  Users,
  BriefcaseBusiness,
  UserRound,
  Settings,
} from "lucide-react";
import { useBusiness } from "../../context/BusinessContext";
import "../../styles/Sidebar.css";
import TimewellLogo from "../../assets/images/logo/timewell-text-logo.png";

const navigation = [
  { name: "Overview", path: "/dashboard", icon: LayoutDashboard },
  { name: "Calendar", path: "/calendar", icon: CalendarDays },
  { name: "Appointments", path: "/appointments", icon: CalendarCheck },
  { name: "Customers", path: "/customers", icon: Users },
  { name: "Services", path: "/services", icon: BriefcaseBusiness },
  { name: "Employees", path: "/employees", icon: UserRound },
];

function Sidebar() {
  const { activeBusiness } = useBusiness();

  const isOwner =
    activeBusiness?.memberships.some(
      (membership) => membership.role === "OWNER",
    ) ?? false;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <img src={TimewellLogo} alt="Timewell Logo" />
      </div>

      <nav className="sidebar-nav">
        <span className="sidebar-label">WORKSPACE</span>

        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "active" : ""}`
              }
              end={item.path === "/dashboard"}
            >
              <Icon size={18} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}

        {isOwner && (
          <>
            <span className="sidebar-label">PREFERENCES</span>

            <NavLink
              to="/settings"
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "active" : ""}`
              }
            >
              <Settings size={18} />
              <span>Settings</span>
            </NavLink>
          </>
        )}
      </nav>
    </aside>
  );
}

export default Sidebar;
