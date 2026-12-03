/**
 * Reads an uploaded image File and returns a resized JPEG data URL (plus raw base64)
 * so profile pictures persist safely in localStorage and image searches stay fast.
 */
export function processImageFile(
  file: File,
  maxDimension = 512,
  quality = 0.82
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read selected file."));
    reader.onload = () => {
      const originalDataUrl = String(reader.result || "");
      const img = new Image();
      img.onerror = () => {
        // Fallback to raw data URL if image decode fails
        const base64 = originalDataUrl.split(",")[1] || "";
        resolve({
          dataUrl: originalDataUrl,
          base64,
          mimeType: file.type || "image/jpeg",
        });
      };
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          const base64 = originalDataUrl.split(",")[1] || "";
          resolve({
            dataUrl: originalDataUrl,
            base64,
            mimeType: file.type || "image/jpeg",
          });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL("image/jpeg", quality);
        const base64 = compressedUrl.split(",")[1] || "";
        resolve({
          dataUrl: compressedUrl,
          base64,
          mimeType: "image/jpeg",
        });
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  });
}
