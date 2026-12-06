export default function Header({ apiStatus, areaCount, activeReportCount = 0 }) {
  const dotClass =
    apiStatus === "connected"
      ? "status-dot status-dot--ok"
      : apiStatus === "error"
      ? "status-dot status-dot--error"
      : "status-dot";

  const statusLabel =
    apiStatus === "connected"
      ? `${activeReportCount} active · ${areaCount} LGAs`
      : apiStatus === "error"
      ? "API offline"
      : "Connecting...";

  return (
    <header className="app-header">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />
          </svg>
        </div>
        <div className="brand-text">
          <h1 className="brand-title">FloodWatch Abuja</h1>
          <p className="brand-subtitle">Live flood map &amp; citizen reporting</p>
        </div>
      </div>

      <div className="header-actions">
        <span className="status-pill">
          <span className={dotClass} aria-hidden="true" />
          <span>{statusLabel}</span>
        </span>
      </div>
    </header>
  );
}
