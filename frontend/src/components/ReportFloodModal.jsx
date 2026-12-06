import { useCallback, useEffect, useRef, useState } from "react";
import { submitReport } from "../api/client.js";
import { getOrCreateDeviceId } from "../utils/deviceId.js";
import { compressVideoFrame } from "../utils/imageCompress.js";

function getCurrentPositionPromise() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is not supported by this browser."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          capturedAt: new Date(position.timestamp || Date.now()).toISOString(),
        });
      },
      (geoError) => {
        if (geoError.code === geoError.PERMISSION_DENIED) {
          reject(
            new Error(
              "Location permission denied. Enable GPS/location access to submit a flood report."
            )
          );
          return;
        }
        if (geoError.code === geoError.TIMEOUT) {
          reject(
            new Error(
              "GPS signal timed out. Move to an open area or retry capturing."
            )
          );
          return;
        }
        reject(new Error("Unable to acquire GPS coordinates right now."));
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  });
}

export default function ReportFloodModal({ isOpen, onClose, onReportCreated }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraStatus, setCameraStatus] = useState("idle"); // idle | starting | ready | error
  const [cameraError, setCameraError] = useState("");
  const [isCapturing, setIsCapturing] = useState(false);

  const [photoBlob, setPhotoBlob] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const [lockedGps, setLockedGps] = useState(null);
  const [gpsError, setGpsError] = useState("");

  const [description, setDescription] = useState("");
  const [hideLocation, setHideLocation] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submittedReport, setSubmittedReport] = useState(null);

  const isSecureContext =
    typeof window !== "undefined" ? window.isSecureContext : true;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    if (!isSecureContext) {
      setCameraStatus("error");
      setCameraError(
        "Live camera and GPS require HTTPS or http://localhost. If testing on a phone over local Wi-Fi (http://192.168.x.x), use HTTPS or test on desktop localhost first."
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus("error");
      setCameraError(
        "Live camera API is unavailable in this browser. Try Chrome, Firefox, or Safari over HTTPS."
      );
      return;
    }

    stopCamera();
    setCameraStatus("starting");
    setCameraError("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraStatus("ready");
    } catch (err) {
      setCameraStatus("error");
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        setCameraError(
          "Camera permission was denied. Allow camera access in your browser settings and try again."
        );
      } else if (err?.name === "NotFoundError") {
        setCameraError("No camera was detected on this device.");
      } else {
        setCameraError("Could not start the live camera. Please try again.");
      }
    }
  }, [isSecureContext, stopCamera]);

  // Clean up object URLs and media tracks when modal closes or unmounts.
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return undefined;
    }

    if (!photoBlob && !submittedReport) {
      startCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isOpen, photoBlob, submittedReport, startCamera, stopCamera]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  const resetCapture = useCallback(() => {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoBlob(null);
    setPhotoPreviewUrl("");
    setLockedGps(null);
    setGpsError("");
    setSubmitError("");
    startCamera();
  }, [photoPreviewUrl, startCamera]);

  const handleClose = () => {
    stopCamera();
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoBlob(null);
    setPhotoPreviewUrl("");
    setLockedGps(null);
    setGpsError("");
    setDescription("");
    setHideLocation(false);
    setSubmitError("");
    setSubmittedReport(null);
    onClose();
  };

  const handleCapture = async () => {
    if (!videoRef.current || cameraStatus !== "ready") return;
    setIsCapturing(true);
    setGpsError("");
    setSubmitError("");

    try {
      // Capture live frame and lock GPS simultaneously at capture time (FR-04).
      const [compressedBlob, gpsFix] = await Promise.all([
        compressVideoFrame(videoRef.current),
        getCurrentPositionPromise(),
      ]);

      const previewUrl = URL.createObjectURL(compressedBlob);
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }

      setPhotoBlob(compressedBlob);
      setPhotoPreviewUrl(previewUrl);
      setLockedGps(gpsFix);
      stopCamera();
    } catch (err) {
      setGpsError(
        err?.message || "Could not capture live photo with locked GPS."
      );
    } finally {
      setIsCapturing(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError("");

    if (!photoBlob || !lockedGps) {
      setSubmitError("Capture a live photo with locked GPS before submitting.");
      return;
    }

    const trimmedDescription = description.trim();
    if (trimmedDescription.length < 5) {
      setSubmitError("Please enter a flood description (at least 5 characters).");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("photo", photoBlob, "flood-report.jpg");
      formData.append("description", trimmedDescription);
      formData.append("latitude", String(lockedGps.latitude));
      formData.append("longitude", String(lockedGps.longitude));
      formData.append("hide_location", String(hideLocation));
      formData.append("device_id", getOrCreateDeviceId());
      formData.append("is_live_capture", "true");
      formData.append("captured_at", lockedGps.capturedAt);

      const created = await submitReport(formData);
      setSubmittedReport(created);
      onReportCreated?.(created);
    } catch (err) {
      setSubmitError(
        err?.message || "Failed to submit flood report. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const compressedKb = photoBlob ? Math.round(photoBlob.size / 1024) : 0;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="report-sheet">
        <div className="sheet-header">
          <div>
            <h2 id="report-modal-title" className="sheet-title">
              {submittedReport ? "Report submitted" : "Report flooding"}
            </h2>
            <p className="sheet-subtitle">
              {submittedReport
                ? "Grouped automatically by Abuja Area Council"
                : "Live camera photo & automatic GPS (under 1 minute)"}
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={handleClose}
            aria-label="Close report form"
          >
            <svg
              width="22"
              height="22"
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

        <div className="sheet-body">
          {submittedReport ? (
            <div className="success-summary">
              <div className="success-icon" aria-hidden="true">
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m5 12 5 5 9-10" />
                </svg>
              </div>
              <div>
                <h3 className="sheet-title">Thank you — report #{submittedReport.id} saved</h3>
                <p className="field-hint" style={{ marginTop: "6px" }}>
                  Assigned to <strong>{submittedReport.area_name}</strong> (now{" "}
                  <strong>{submittedReport.area_report_count}</strong>{" "}
                  {submittedReport.area_report_count === 1 ? "report" : "reports"}).
                </p>
              </div>
              <span className={`badge badge--${submittedReport.area_priority_level}`}>
                {submittedReport.area_priority_level.toUpperCase()} priority LGA
              </span>
              {submittedReport.hide_location && (
                <p className="field-hint">
                  Exact GPS coordinates are hidden from the public map (visible to admins only).
                </p>
              )}
              <button
                type="button"
                className="btn btn--primary"
                style={{ width: "100%", marginTop: "6px" }}
                onClick={handleClose}
              >
                Back to live map
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="field-group" style={{ gap: "14px" }}>
              {!isSecureContext && (
                <div className="alert alert--warning" role="alert">
                  <strong>HTTPS required on mobile LAN:</strong> Browsers block camera and GPS on
                  plain <code>http://192.168.x.x</code> URLs. Test on desktop{" "}
                  <code>http://localhost:5173</code> or serve over HTTPS.
                </div>
              )}

              {/* Step 1: Live Camera ONLY (FR-04 — no gallery file input) */}
              <div className="field-group">
                <span className="field-label">
                  1. Live camera photo <span className="field-hint">· gallery disabled</span>
                </span>

                <div className="camera-box">
                  {photoPreviewUrl ? (
                    <img
                      src={photoPreviewUrl}
                      alt="Captured flood preview"
                      className="camera-preview"
                    />
                  ) : (
                    <>
                      <video
                        ref={videoRef}
                        className="camera-video"
                        playsInline
                        muted
                        autoPlay
                        style={{ display: cameraStatus === "ready" ? "block" : "none" }}
                      />
                      {cameraStatus !== "ready" && (
                        <div className="camera-placeholder">
                          <span>
                            {cameraStatus === "starting"
                              ? "Starting rear camera..."
                              : cameraError || "Camera preview unavailable."}
                          </span>
                          {cameraStatus === "error" && isSecureContext && (
                            <button
                              type="button"
                              className="btn btn--secondary"
                              onClick={startCamera}
                            >
                              Retry camera
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="camera-actions">
                  {!photoBlob ? (
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={handleCapture}
                      disabled={cameraStatus !== "ready" || isCapturing}
                    >
                      {isCapturing ? "Capturing & locking GPS..." : "Capture live photo & GPS"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={resetCapture}
                      disabled={isSubmitting}
                    >
                      Retake photo
                    </button>
                  )}
                </div>

                {photoBlob && (
                  <span className="field-hint">
                    Compressed live JPEG ready ({compressedKb} KB) to save mobile data.
                  </span>
                )}
              </div>

              {/* Locked GPS read-only indicator (FR-04) */}
              <div className="field-group">
                <span className="field-label">2. Locked GPS location</span>
                {lockedGps ? (
                  <div className="gps-card">
                    <strong>
                      {lockedGps.latitude.toFixed(5)}°, {lockedGps.longitude.toFixed(5)}°
                    </strong>
                    <span>
                      Locked at capture (±{Math.round(lockedGps.accuracy)} m) · cannot be edited
                    </span>
                  </div>
                ) : gpsError ? (
                  <div className="gps-card gps-card--error" role="alert">
                    <strong>GPS required</strong>
                    <span>{gpsError}</span>
                  </div>
                ) : (
                  <div className="gps-card gps-card--pending">
                    <span>
                      GPS coordinates are captured automatically when you take the live photo.
                    </span>
                  </div>
                )}
              </div>

              {/* Mandatory description (FR-03) */}
              <div className="field-group">
                <label htmlFor="flood-description" className="field-label">
                  3. What is happening? <span className="field-hint">· required</span>
                </label>
                <textarea
                  id="flood-description"
                  className="text-area"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the flooding or blocked drain (e.g. water covering Lugbe airport junction)."
                  maxLength={1000}
                  required
                />
                <span className="field-hint">
                  Minimum 5 characters ({description.trim().length}/1000).
                </span>
              </div>

              {/* Location privacy toggle (FR-05) */}
              <label className="privacy-toggle" htmlFor="hide-location-toggle">
                <input
                  id="hide-location-toggle"
                  type="checkbox"
                  checked={hideLocation}
                  onChange={(e) => setHideLocation(e.target.checked)}
                />
                <div>
                  <div className="privacy-title">Hide my exact location from the public map</div>
                  <div className="field-hint">
                    Only your approximate Area Council is shown publicly; exact GPS stays visible to
                    admins only.
                  </div>
                </div>
              </label>

              {submitError && (
                <div className="alert alert--error" role="alert">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                className="btn btn--primary"
                disabled={isSubmitting || !photoBlob || !lockedGps}
              >
                {isSubmitting ? "Uploading & verifying FCT area..." : "Submit flood report"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
