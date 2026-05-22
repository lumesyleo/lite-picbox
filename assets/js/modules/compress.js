import { canvasToBlob, drawToCanvas, getMimeByFormat, getQualityPreset, safeFileName } from "../utils.js";

export function renderCompressPanel(container) {
  container.innerHTML = `
    <div class="tool-grid">
      <div>
        <label class="form-label">压缩质量模式</label>
        <select id="compressPreset" class="form-select">
          <option value="quick">快速（画质优先）</option>
          <option value="balanced" selected>均衡（推荐）</option>
          <option value="low">低占用（体积优先）</option>
        </select>
      </div>
      <div>
        <label class="form-label">输出格式</label>
        <select id="compressFormat" class="form-select">
          <option value="auto" selected>保持原格式</option>
          <option value="jpg">JPG</option>
          <option value="png">PNG</option>
          <option value="webp">WebP</option>
          <option value="avif">AVIF</option>
        </select>
      </div>
      <div class="align-self-end">
        <div class="form-text">PNG/GIF 压缩受浏览器编码器限制，建议 JPG/WebP/AVIF。</div>
      </div>
    </div>
  `;
}

export function getCompressParams() {
  return {
    preset: document.getElementById("compressPreset").value,
    format: document.getElementById("compressFormat").value,
  };
}

export async function processCompress(file, params) {
  const src = file.bitmap;
  const { canvas } = drawToCanvas(src, src.width, src.height);
  const srcExt = file.name.split(".").pop().toLowerCase();
  const outExt = params.format === "auto" ? srcExt : params.format;
  const mime = getMimeByFormat(outExt);
  const quality = getQualityPreset(params.preset);
  const blob = await canvasToBlob(canvas, mime, quality);

  return {
    blob,
    outputName: safeFileName(file.name, outExt === "jpeg" ? "jpg" : outExt),
  };
}
