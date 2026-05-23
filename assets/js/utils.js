const FORMAT_MIME = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
};

export function uid() {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function safeFileName(name, nextExt) {
  const base = name.replace(/\.[^.]+$/, "");
  return `${base}.${nextExt}`;
}

export function parseRelativePath(file) {
  return file.webkitRelativePath || file.relativePath || file.name;
}

export async function fileToImageBitmap(file) {
  return await createImageBitmap(file);
}

export function drawToCanvas(source, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}

export function canvasToBlob(canvas, type = "image/png", quality = 0.92) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("图片导出失败：浏览器不支持该格式或参数。"));
        return;
      }
      resolve(blob);
    }, type, quality);
  });
}

export function getMimeByFormat(format) {
  return FORMAT_MIME[format.toLowerCase()] || "image/png";
}

export function sleepFrame() {
  return new Promise((r) => requestAnimationFrame(() => r()));
}

export function dataUrlToBlob(dataUrl) {
  const [meta, base64] = dataUrl.split(",");
  const mimeMatch = meta.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : "image/png";
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function parseHexColor(hex) {
  const normalized = hex.replace("#", "").trim();
  const value = normalized.length === 3
    ? normalized.split("").map((c) => c + c).join("")
    : normalized.padEnd(6, "0").slice(0, 6);
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function colorDistance(a, b) {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

export function canEncodeMime(type) {
  const c = document.createElement("canvas");
  try {
    const data = c.toDataURL(type);
    return data.startsWith(`data:${type}`);
  } catch (error) {
    return false;
  }
}

export function getCompressQuality(level) {
  const numeric = Number(level);
  const clamped = Number.isFinite(numeric) ? Math.min(10, Math.max(1, Math.round(numeric))) : 5;
  // 1 档画质最高，10 档体积最小。
  return 0.95 - ((clamped - 1) * 0.07);
}

export function humanFileSize(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export async function buildZipFromResults(files) {
  const zip = new JSZip();
  const used = files.filter((f) => f.processedBlob);
  for (const f of used) {
    const path = f.relativePath ? f.relativePath.replace(/\\/g, "/") : f.name;
    const fileName = f.outputName || path;
    zip.file(fileName, f.processedBlob);
  }
  return await zip.generateAsync({ type: "blob" });
}
