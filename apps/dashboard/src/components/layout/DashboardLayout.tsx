import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import "../../styles/DashboardLayout.css";
import Topbar from "./Topbar";

function DashboardLayout() {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <div className="dashboard-main">
        <Topbar />
        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
