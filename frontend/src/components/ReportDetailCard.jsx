function formatRelativeTime(isoString) {
  const createdMs = Date.parse(isoString);
  if (Number.isNaN(createdMs)) return "Just now";
  const diffMinutes = Math.max(0, Math.floor((Date.now() - createdMs) / 60000));
  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes} min ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} hr${diffHours === 1 ? "" : "s"} ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
}

export default function ReportDetailCard({
  submission,
  isHotspot,
  isConfirming,
  confirmError,
  onConfirm,
  onClose,
}) {
  const canConfirm = !submission.confirmed_by_me && !submission.is_own_report;

  let confirmButtonLabel = `I see this too · ${submission.confirmations_count}`;
  if (isConfirming) {
    confirmButtonLabel = "Confirming...";
  } else if (submission.is_own_report) {
    confirmButtonLabel = `Your report · ${submission.confirmations_count} confirmed`;
  } else if (submission.confirmed_by_me) {
    confirmButtonLabel = `Confirmed by you · ${submission.confirmations_count}`;
  }

  return (
    <aside
      className="report-detail-card"
      aria-label={`Flood report in ${submission.area_name}`}
    >
      <div className="detail-card-top">
        <div className="detail-badges">
          <span className="badge badge--area">{submission.area_name}</span>
          {isHotspot && <span className="badge badge--high">Hotspot</span>}
          <span className="detail-time">{formatRelativeTime(submission.created_at)}</span>
        </div>
        <button
          type="button"
          className="icon-close-btn detail-close-btn"
          aria-label="Close report details"
          onClick={onClose}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <div className="detail-content">
        <a
          href={submission.photo_url}
          target="_blank"
          rel="noopener noreferrer"
          className="detail-thumb-link"
          title="Open full flood photo"
        >
          <img
            src={submission.photo_url}
            alt={`Flood report in ${submission.area_name}`}
            className="detail-thumb"
            loading="lazy"
          />
        </a>

        <div className="detail-meta">
          <p className="detail-description">{submission.description}</p>
          <span className="detail-privacy">
            {submission.hide_location
              ? "Approximate LGA area shown (exact GPS hidden)"
              : `${submission.latitude.toFixed(4)}°, ${submission.longitude.toFixed(4)}° · Exact GPS`}
          </span>
        </div>
      </div>

      {confirmError && (
        <div className="alert alert--error" role="alert">
          {confirmError}
        </div>
      )}

      <div className="detail-actions">
        <button
          type="button"
          className={`btn ${canConfirm ? "btn--primary" : "btn--secondary"}`}
          style={{ width: "100%" }}
          disabled={!canConfirm || isConfirming}
          onClick={() => onConfirm(submission.id)}
        >
          {confirmButtonLabel}
        </button>
      </div>
    </aside>
  );
}
