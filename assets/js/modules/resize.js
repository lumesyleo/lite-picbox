import { canvasToBlob, drawToCanvas, getMimeByFormat, safeFileName } from "../utils.js";

export function renderResizePanel(container) {
  container.innerHTML = `
    <div class="tool-grid">
      <div>
        <label class="form-label">调整方式</label>
        <select id="resizeMode" class="form-select">
          <option value="percent">按百分比</option>
          <option value="pixel">按像素值</option>
        </select>
      </div>
      <div>
        <label class="form-label">宽度百分比(%)</label>
        <input id="resizePercentW" type="number" class="form-control" value="100" min="1" max="1000" />
      </div>
      <div>
        <label class="form-label">高度百分比(%)</label>
        <input id="resizePercentH" type="number" class="form-control" value="100" min="1" max="1000" />
      </div>
      <div>
        <label class="form-label">目标宽度(px)</label>
        <input id="resizePixelW" type="number" class="form-control" value="1080" min="1" />
      </div>
      <div>
        <label class="form-label">目标高度(px)</label>
        <input id="resizePixelH" type="number" class="form-control" value="1080" min="1" />
      </div>
      <div class="d-flex align-items-end">
        <div class="form-check">
          <input class="form-check-input" type="checkbox" id="resizeLockRatio" checked />
          <label class="form-check-label" for="resizeLockRatio">固定宽高比</label>
        </div>
      </div>
    </div>
  `;
}

export function getResizeParams() {
  return {
    mode: document.getElementById("resizeMode").value,
    percentW: Number(document.getElementById("resizePercentW").value || 100),
    percentH: Number(document.getElementById("resizePercentH").value || 100),
    pixelW: Number(document.getElementById("resizePixelW").value || 1080),
    pixelH: Number(document.getElementById("resizePixelH").value || 1080),
    lockRatio: document.getElementById("resizeLockRatio").checked,
  };
}

export async function processResize(file, params) {
  const src = file.bitmap;
  const srcW = src.width;
  const srcH = src.height;
  const ratio = srcW / srcH;

  let outW = srcW;
  let outH = srcH;

  if (params.mode === "percent") {
    outW = Math.max(1, Math.round(srcW * (params.percentW / 100)));
    outH = params.lockRatio
      ? Math.max(1, Math.round(outW / ratio))
      : Math.max(1, Math.round(srcH * (params.percentH / 100)));
  } else {
    outW = Math.max(1, Math.round(params.pixelW));
    outH = params.lockRatio
      ? Math.max(1, Math.round(outW / ratio))
      : Math.max(1, Math.round(params.pixelH));
  }

  const { canvas } = drawToCanvas(src, outW, outH);
  const ext = file.name.split(".").pop().toLowerCase();
  const type = getMimeByFormat(ext);
  const blob = await canvasToBlob(canvas, type, 0.92);

  return {
    blob,
    outputName: safeFileName(file.name, ext === "jpeg" ? "jpg" : ext),
    meta: { width: outW, height: outH },
  };
}
