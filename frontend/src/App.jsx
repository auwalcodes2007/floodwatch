import { useEffect, useState } from "react";
import { fetchAreas } from "./api/client.js";
import AbujaMap from "./components/AbujaMap.jsx";
import Header from "./components/Header.jsx";

export default function App() {
  const [areas, setAreas] = useState([]);
  const [apiStatus, setApiStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isCancelled = false;

    async function loadAreas() {
      try {
        const data = await fetchAreas();
        if (!isCancelled) {
          setAreas(data);
          setApiStatus("connected");
          setErrorMessage("");
        }
      } catch (err) {
        if (!isCancelled) {
          setApiStatus("error");
          setErrorMessage(
            "Unable to load Abuja LGA boundaries from backend (/api/v1/areas). Start FastAPI to display overlays."
          );
        }
      }
    }

    loadAreas();
    return () => {
      isCancelled = true;
    };
  }, []);

  return (
    <div className="app-shell">
      <Header apiStatus={apiStatus} areaCount={areas.length} />
      <AbujaMap areas={areas} errorMessage={errorMessage} />
    </div>
  );
}
