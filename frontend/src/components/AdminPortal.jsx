import { useState } from "react";
import { getAdminToken } from "../api/adminClient.js";
import AdminDashboard from "./AdminDashboard.jsx";
import AdminLogin from "./AdminLogin.jsx";

export default function AdminPortal() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getAdminToken()));

  if (!isAuthenticated) {
    return <AdminLogin onLoginSuccess={() => setIsAuthenticated(true)} />;
  }

  return <AdminDashboard onLogout={() => setIsAuthenticated(false)} />;
}
