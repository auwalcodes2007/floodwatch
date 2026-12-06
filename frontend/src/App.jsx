import { useCallback, useEffect, useState } from "react";
import { fetchAreas } from "./api/client.js";
import AbujaMap from "./components/AbujaMap.jsx";
import Header from "./components/Header.jsx";
import ReportFloodModal from "./components/ReportFloodModal.jsx";

export default function App() {
  const [areas, setAreas] = useState([]);
  const [apiStatus, setApiStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [successNotice, setSuccessNotice] = useState("");

  const loadAreas = useCallback(async () => {
    try {
      const data = await fetchAreas();
      setAreas(data);
      setApiStatus("connected");
      setErrorMessage("");
    } catch {
      setApiStatus("error");
      setErrorMessage(
        "Unable to load Abuja LGA boundaries from backend (/api/v1/areas). Start FastAPI to display overlays."
      );
    }
  }, []);

  useEffect(() => {
    loadAreas();
  }, [loadAreas]);

  const handleReportCreated = useCallback(
    (created) => {
      setSuccessNotice(
        `Report #${created.id} added to ${created.area_name} (${created.area_report_count} active).`
      );
      loadAreas();
    },
    [loadAreas]
  );

  return (
    <div className="app-shell">
      <Header apiStatus={apiStatus} areaCount={areas.length} />

      <div className="map-stage">
        {successNotice && (
          <div className="map-banner map-banner--success" role="status">
            <span>{successNotice}</span>
            <button
              type="button"
              className="map-banner-close"
              aria-label="Dismiss notification"
              onClick={() => setSuccessNotice("")}
            >
              ×
            </button>
          </div>
        )}
        <AbujaMap areas={areas} errorMessage={errorMessage} />
      </div>

      <button
        type="button"
        className="report-fab"
        onClick={() => setIsReportOpen(true)}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        Report flood
      </button>

      <ReportFloodModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        onReportCreated={handleReportCreated}
      />
    </div>
  );
}
