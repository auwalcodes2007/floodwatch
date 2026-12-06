const DEFAULT_MAX_WIDTH = 1280;
const DEFAULT_JPEG_QUALITY = 0.75;

/**
 * Capture a frame from a live <video> element onto an offscreen <canvas>,
 * scale down for low-bandwidth users, and return a compressed JPEG Blob.
 */
export function compressVideoFrame(
  videoElement,
  { maxWidth = DEFAULT_MAX_WIDTH, quality = DEFAULT_JPEG_QUALITY } = {}
) {
  return new Promise((resolve, reject) => {
    const sourceWidth = videoElement?.videoWidth || 0;
    const sourceHeight = videoElement?.videoHeight || 0;

    if (!sourceWidth || !sourceHeight) {
      reject(new Error("Camera video stream is not ready yet."));
      return;
    }

    const scale = sourceWidth > maxWidth ? maxWidth / sourceWidth : 1;
    const targetWidth = Math.round(sourceWidth * scale);
    const targetHeight = Math.round(sourceHeight * scale);

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      reject(new Error("Canvas 2D context is unavailable in this browser."));
      return;
    }

    ctx.drawImage(videoElement, 0, 0, targetWidth, targetHeight);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to encode captured frame as JPEG."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
}
