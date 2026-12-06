import { useCallback, useEffect, useMemo, useState } from "react";
import {
  confirmSubmission,
  fetchAreas,
  fetchSubmissions,
} from "./api/client.js";
import AbujaMap from "./components/AbujaMap.jsx";
import Header from "./components/Header.jsx";
import LgaFilterBar from "./components/LgaFilterBar.jsx";
import ReportDetailCard from "./components/ReportDetailCard.jsx";
import ReportFloodModal from "./components/ReportFloodModal.jsx";
import { getOrCreateDeviceId } from "./utils/deviceId.js";

export default function App() {
  const [deviceId] = useState(() => getOrCreateDeviceId());
  const [areas, setAreas] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [apiStatus, setApiStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");

  const [selectedAreaId, setSelectedAreaId] = useState(null);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState("");

  const [isReportOpen, setIsReportOpen] = useState(false);
  const [successNotice, setSuccessNotice] = useState("");

  const loadMapData = useCallback(async () => {
    try {
      const [areasData, submissionsData] = await Promise.all([
        fetchAreas(),
        fetchSubmissions({ deviceId }),
      ]);
      setAreas(areasData);
      setSubmissions(submissionsData);
      setApiStatus("connected");
      setErrorMessage("");
    } catch {
      setApiStatus("error");
      setErrorMessage(
        "Unable to load Abuja live flood data from backend (/api/v1). Start FastAPI to view map overlays and reports."
      );
    }
  }, [deviceId]);

  useEffect(() => {
    loadMapData();
  }, [loadMapData]);

  // FR-08: LGAs with the highest non-zero report_count are highlighted as hotspots.
  const hotspotAreaIds = useMemo(() => {
    const maxCount = areas.reduce(
      (max, area) => (area.report_count > max ? area.report_count : max),
      0
    );
    if (maxCount <= 0) return new Set();
    return new Set(
      areas.filter((area) => area.report_count === maxCount).map((area) => area.id)
    );
  }, [areas]);

  // FR-07: Detect when active reports span more than one LGA.
  const activeLgaCount = useMemo(() => {
    return new Set(submissions.map((item) => item.area_id)).size;
  }, [submissions]);

  const visibleSubmissions = useMemo(() => {
    if (selectedAreaId === null) return submissions;
    return submissions.filter((item) => item.area_id === selectedAreaId);
  }, [submissions, selectedAreaId]);

  const selectedSubmission = useMemo(() => {
    if (selectedSubmissionId === null) return null;
    return submissions.find((item) => item.id === selectedSubmissionId) || null;
  }, [submissions, selectedSubmissionId]);

  const handleSelectArea = useCallback((areaId) => {
    setSelectedAreaId((prev) => (prev === areaId ? null : areaId));
    setSelectedSubmissionId(null);
    setConfirmError("");
  }, []);

  const handleSelectSubmission = useCallback((submissionId) => {
    setSelectedSubmissionId(submissionId);
    setConfirmError("");
  }, []);

  const handleReportCreated = useCallback(
    async (created) => {
      setSuccessNotice(
        `Report #${created.id} added to ${created.area_name} (${created.area_report_count} active).`
      );
      await loadMapData();
    },
    [loadMapData]
  );

  const handleConfirmSubmission = useCallback(
    async (submissionId) => {
      setIsConfirming(true);
      setConfirmError("");
      try {
        const result = await confirmSubmission(submissionId, deviceId);
        setSuccessNotice(
          `Confirmed! ${result.area_name} now has ${result.area_report_count} total reports.`
        );
        await loadMapData();
      } catch (err) {
        setConfirmError(
          err?.message || "Could not record your confirmation. Please try again."
        );
      } finally {
        setIsConfirming(false);
      }
    },
    [deviceId, loadMapData]
  );

  return (
    <div className="app-shell">
      <Header
        apiStatus={apiStatus}
        areaCount={areas.length}
        activeReportCount={submissions.length}
      />

      <div className="map-stage">
        <LgaFilterBar
          areas={areas}
          hotspotAreaIds={hotspotAreaIds}
          selectedAreaId={selectedAreaId}
          onSelectArea={handleSelectArea}
          totalActiveReports={submissions.length}
          activeLgaCount={activeLgaCount}
        />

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

        <AbujaMap
          areas={areas}
          hotspotAreaIds={hotspotAreaIds}
          selectedAreaId={selectedAreaId}
          submissions={visibleSubmissions}
          selectedSubmissionId={selectedSubmissionId}
          onSelectArea={handleSelectArea}
          onSelectSubmission={handleSelectSubmission}
          errorMessage={errorMessage}
        />

        {selectedSubmission && (
          <ReportDetailCard
            submission={selectedSubmission}
            isHotspot={hotspotAreaIds.has(selectedSubmission.area_id)}
            isConfirming={isConfirming}
            confirmError={confirmError}
            onConfirm={handleConfirmSubmission}
            onClose={() => {
              setSelectedSubmissionId(null);
              setConfirmError("");
            }}
          />
        )}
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
