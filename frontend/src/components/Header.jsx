export default function Header({ apiStatus, areaCount }) {
  const dotClass =
    apiStatus === "connected"
      ? "status-dot status-dot--ok"
      : apiStatus === "error"
      ? "status-dot status-dot--error"
      : "status-dot";

  const statusLabel =
    apiStatus === "connected"
      ? `${areaCount} Abuja LGAs loaded`
      : apiStatus === "error"
      ? "API offline"
      : "Connecting...";

  return (
    <header className="app-header">
      <div className="brand">
        <h1 className="brand-title">FloodWatch</h1>
        <p className="brand-subtitle">Abuja FCT Live Flood Map</p>
      </div>

      <div className="header-status">
        <span className="status-pill">
          <span className={dotClass} aria-hidden="true" />
          <span>{statusLabel}</span>
        </span>
      </div>
    </header>
  );
}
