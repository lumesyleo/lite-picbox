import { canEncodeMime, canvasToBlob, drawToCanvas, getMimeByFormat, safeFileName } from "../utils.js";

export function renderConvertPanel(container) {
  container.innerHTML = `
    <div class="tool-grid">
      <div>
        <label class="form-label">目标格式</label>
        <select id="convertFormat" class="form-select">
          <option value="jpg">JPG</option>
          <option value="png">PNG</option>
          <option value="webp">WebP</option>
          <option value="gif">GIF</option>
          <option value="avif">AVIF</option>
        </select>
      </div>
      <div>
        <label class="form-label">质量(有损格式)</label>
        <input id="convertQuality" type="range" class="form-range" min="0.1" max="1" step="0.01" value="0.9" />
      </div>
      <div class="align-self-end">
        <div class="form-text">如果浏览器不支持目标编码，自动降级为 PNG。</div>
      </div>
    </div>
  `;
}

export function getConvertParams() {
  return {
    format: document.getElementById("convertFormat").value,
    quality: Number(document.getElementById("convertQuality").value || 0.9),
  };
}

export async function processConvert(file, params) {
  const { canvas } = drawToCanvas(file.bitmap, file.bitmap.width, file.bitmap.height);
  let ext = params.format;
  let mime = getMimeByFormat(ext);

  if (!canEncodeMime(mime)) {
    ext = "png";
    mime = "image/png";
  }

  const blob = await canvasToBlob(canvas, mime, params.quality);
  return {
    blob,
    outputName: safeFileName(file.name, ext),
  };
}
