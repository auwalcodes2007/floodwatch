import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "leaflet/dist/leaflet.css";
import "./index.css";
import "./admin.css";
import App from "./App.jsx";
import AdminPortal from "./components/AdminPortal.jsx";

function Root() {
  const [isAdmin, setIsAdmin] = useState(() => window.location.hash === "#/admin");

  useEffect(() => {
    function handleHashChange() {
      setIsAdmin(window.location.hash === "#/admin");
    }

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  return isAdmin ? <AdminPortal /> : <App />;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
