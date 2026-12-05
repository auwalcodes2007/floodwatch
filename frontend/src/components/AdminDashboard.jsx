import { useCallback, useEffect, useState } from "react";
import {
  clearAdminToken,
  clearArea,
  fetchDashboard,
  removeSubmission,
} from "../api/adminClient.js";

function formatTimestamp(isoString) {
  if (!isoString) return "Never";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString();
}

export default function AdminDashboard({ onLogout }) {
  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [busyKey, setBusyKey] = useState("");

  const handleAuthFailure = useCallback(
    (err) => {
      if (err?.status === 401 || err?.status === 403) {
        clearAdminToken();
        if (onLogout) {
          onLogout();
        }
        return true;
      }
      return false;
    },
    [onLogout]
  );

  const loadDashboard = useCallback(async () => {
    try {
      const data = await fetchDashboard();
      setDashboard(data);
      setErrorMessage("");
    } catch (err) {
      if (handleAuthFailure(err)) return;
      setErrorMessage(err?.message || "Failed to load admin dashboard.");
    } finally {
      setIsLoading(false);
    }
  }, [handleAuthFailure]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function handleLogoutClick() {
    clearAdminToken();
    if (onLogout) {
      onLogout();
    }
  }

  async function handleConfirmClearArea(areaId) {
    setActionError("");
    setBusyKey(`clear-${areaId}`);
    try {
      await clearArea(areaId);
      setPendingConfirm(null);
      await loadDashboard();
    } catch (err) {
      if (handleAuthFailure(err)) return;
      setActionError(err?.message || "Could not mark LGA as cleared.");
    } finally {
      setBusyKey("");
    }
  }

  async function handleConfirmRemoveSubmission(submissionId) {
    setActionError("");
    setBusyKey(`remove-${submissionId}`);
    try {
      await removeSubmission(submissionId);
      setPendingConfirm(null);
      await loadDashboard();
    } catch (err) {
      if (handleAuthFailure(err)) return;
      setActionError(err?.message || "Could not remove report.");
    } finally {
      setBusyKey("");
    }
  }

  if (isLoading && !dashboard) {
    return (
      <main className="admin-shell">
        <div className="admin-loading-state">Loading FloodWatch admin dashboard...</div>
      </main>
    );
  }

  if (errorMessage && !dashboard) {
    return (
      <main className="admin-shell">
        <div className="admin-error-card" role="alert">
          <p>{errorMessage}</p>
          <div className="admin-error-actions">
            <button
              type="button"
              className="admin-primary-btn"
              onClick={() => {
                setIsLoading(true);
                loadDashboard();
              }}
            >
              Retry
            </button>
            <button type="button" className="admin-secondary-btn" onClick={handleLogoutClick}>
              Log Out
            </button>
          </div>
        </div>
      </main>
    );
  }

  const areas = dashboard?.areas || [];
  const activeSubmissions = dashboard?.active_submissions || [];
  const totalReports = dashboard?.total_reports ?? 0;
  const multiLgaActive = Boolean(dashboard?.multi_lga_active);

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div>
          <span className="admin-kicker">FloodWatch Admin</span>
          <h1 className="admin-page-title">Moderation Dashboard</h1>
        </div>
        <div className="admin-topbar-actions">
          <a className="admin-secondary-btn" href="#/">
            Public Map
          </a>
          <button
            type="button"
            className="admin-secondary-btn"
            onClick={loadDashboard}
            disabled={Boolean(busyKey)}
          >
            Refresh
          </button>
          <button type="button" className="admin-logout-btn" onClick={handleLogoutClick}>
            Log Out
          </button>
        </div>
      </header>

      <main className="admin-content">
        {(errorMessage || actionError) && (
          <div className="admin-error-banner" role="alert">
            {actionError || errorMessage}
          </div>
        )}

        <section className="admin-summary-row" aria-label="Dashboard summary">
          <div className="admin-stat-card">
            <span className="admin-stat-label">Total Active Reports (incl. confirmations)</span>
            <strong className="admin-stat-value">{totalReports}</strong>
          </div>
          <div className="admin-stat-card">
            <span className="admin-stat-label">Active Submissions in Queue</span>
            <strong className="admin-stat-value">{activeSubmissions.length}</strong>
          </div>
        </section>

        {multiLgaActive && (
          <div className="admin-multi-lga-notice" role="status">
            Multi-LGA flooding active: reports span more than one Abuja Area Council and are
            counted separately in each affected LGA.
          </div>
        )}

        <section className="admin-section" aria-labelledby="admin-areas-heading">
          <div className="admin-section-header">
            <h2 id="admin-areas-heading" className="admin-section-title">
              Abuja Area Councils (LGAs)
            </h2>
          </div>

          <div className="admin-area-grid">
            {areas.map((area) => {
              const priority = String(area.priority_level || "low").toLowerCase();
              const isConfirmingClear =
                pendingConfirm?.type === "clear" && pendingConfirm?.id === area.id;
              const isClearing = busyKey === `clear-${area.id}`;

              return (
                <article key={area.id} className="admin-area-card">
                  <div className="admin-area-card-top">
                    <h3 className="admin-area-name">{area.name}</h3>
                    <span className={`priority-badge priority-${priority}`}>
                      {priority}
                    </span>
                  </div>

                  <div className="admin-area-metrics">
                    <span>
                      Reports: <strong>{area.report_count}</strong>
                    </span>
                    <span className="admin-muted">
                      Last cleared: {formatTimestamp(area.cleared_at)}
                    </span>
                  </div>

                  <div className="admin-card-actions">
                    {!isConfirmingClear ? (
                      <button
                        type="button"
                        className="admin-secondary-btn"
                        disabled={Boolean(busyKey)}
                        onClick={() => {
                          setActionError("");
                          setPendingConfirm({ type: "clear", id: area.id });
                        }}
                      >
                        Mark LGA Cleared
                      </button>
                    ) : (
                      <div className="admin-inline-confirm">
                        <span className="admin-confirm-text">
                          Reset {area.name} count to 0?
                        </span>
                        <div className="admin-confirm-buttons">
                          <button
                            type="button"
                            className="admin-danger-btn"
                            disabled={isClearing}
                            onClick={() => handleConfirmClearArea(area.id)}
                          >
                            {isClearing ? "Clearing..." : "Confirm Clear"}
                          </button>
                          <button
                            type="button"
                            className="admin-secondary-btn"
                            disabled={isClearing}
                            onClick={() => setPendingConfirm(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="admin-section" aria-labelledby="admin-reports-heading">
          <div className="admin-section-header">
            <h2 id="admin-reports-heading" className="admin-section-title">
              Active Flood Reports ({activeSubmissions.length})
            </h2>
          </div>

          {activeSubmissions.length === 0 ? (
            <div className="admin-empty-state">
              No active flood reports pending review.
            </div>
          ) : (
            <div className="admin-report-list">
              {activeSubmissions.map((submission) => {
                const isConfirmingRemove =
                  pendingConfirm?.type === "remove" && pendingConfirm?.id === submission.id;
                const isRemoving = busyKey === `remove-${submission.id}`;

                return (
                  <article key={submission.id} className="admin-report-card">
                    <div className="admin-report-media">
                      <img
                        src={submission.photo_url}
                        alt={`Flood report #${submission.id} in ${submission.area_name}`}
                        className="admin-report-photo"
                      />
                    </div>

                    <div className="admin-report-body">
                      <div className="admin-report-meta">
                        <span className="admin-area-pill">{submission.area_name}</span>
                        <span className="admin-muted">
                          #{submission.id} • {formatTimestamp(submission.created_at)}
                        </span>
                      </div>

                      <p className="admin-report-description">{submission.description}</p>

                      <dl className="admin-report-details">
                        <div>
                          <dt>Exact GPS (Admin only)</dt>
                          <dd>
                            {Number(submission.latitude).toFixed(6)},{" "}
                            {Number(submission.longitude).toFixed(6)}
                            {submission.hide_location ? " (hidden from public)" : ""}
                          </dd>
                        </div>
                        <div>
                          <dt>Confirmations</dt>
                          <dd>{submission.confirmation_count}</dd>
                        </div>
                      </dl>

                      <div className="admin-card-actions">
                        {!isConfirmingRemove ? (
                          <button
                            type="button"
                            className="admin-danger-btn"
                            disabled={Boolean(busyKey)}
                            onClick={() => {
                              setActionError("");
                              setPendingConfirm({ type: "remove", id: submission.id });
                            }}
                          >
                            Remove Report
                          </button>
                        ) : (
                          <div className="admin-inline-confirm">
                            <span className="admin-confirm-text">
                              Remove this false or duplicate report?
                            </span>
                            <div className="admin-confirm-buttons">
                              <button
                                type="button"
                                className="admin-danger-btn"
                                disabled={isRemoving}
                                onClick={() => handleConfirmRemoveSubmission(submission.id)}
                              >
                                {isRemoving ? "Removing..." : "Confirm Remove"}
                              </button>
                              <button
                                type="button"
                                className="admin-secondary-btn"
                                disabled={isRemoving}
                                onClick={() => setPendingConfirm(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
