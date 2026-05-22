import { getSelectedFile } from "../state.js";
import { canvasToBlob, drawToCanvas, getMimeByFormat, safeFileName } from "../utils.js";

function getResizeElements() {
  return {
    mode: document.getElementById("resizeMode"),
    percentW: document.getElementById("resizePercentW"),
    percentH: document.getElementById("resizePercentH"),
    pixelW: document.getElementById("resizePixelW"),
    pixelH: document.getElementById("resizePixelH"),
    lockRatio: document.getElementById("resizeLockRatio"),
  };
}

function getBaseSize() {
  const selected = getSelectedFile();
  if (selected?.bitmap) {
    return { width: selected.bitmap.width, height: selected.bitmap.height };
  }
  return null;
}

function roundInt(value) {
  return Math.max(1, Math.round(Number(value) || 1));
}

function roundPercent(value) {
  const num = Number(value) || 0;
  return Math.max(0.01, Math.round(num * 100) / 100);
}

let resizeSyncing = false;

function withSyncGuard(fn) {
  if (resizeSyncing) return;
  resizeSyncing = true;
  try {
    fn();
  } finally {
    resizeSyncing = false;
  }
}

function syncFromPercent(percent, base) {
  const els = getResizeElements();
  if (!els.percentW || !els.percentH || !els.pixelW || !els.pixelH) return;

  const p = roundPercent(percent);
  els.percentW.value = String(p);
  els.percentH.value = String(p);
  els.pixelW.value = String(roundInt(base.width * (p / 100)));
  els.pixelH.value = String(roundInt(base.height * (p / 100)));
}

function syncFromPixelWidth(pixelW, base) {
  const els = getResizeElements();
  if (!els.percentW || !els.percentH || !els.pixelW || !els.pixelH) return;

  const w = roundInt(pixelW);
  const ratio = base.width / base.height;
  const h = roundInt(w / ratio);
  const p = roundPercent((w / base.width) * 100);

  els.pixelW.value = String(w);
  els.pixelH.value = String(h);
  els.percentW.value = String(p);
  els.percentH.value = String(p);
}

function syncFromPixelHeight(pixelH, base) {
  const els = getResizeElements();
  if (!els.percentW || !els.percentH || !els.pixelW || !els.pixelH) return;

  const h = roundInt(pixelH);
  const ratio = base.width / base.height;
  const w = roundInt(h * ratio);
  const p = roundPercent((h / base.height) * 100);

  els.pixelW.value = String(w);
  els.pixelH.value = String(h);
  els.percentW.value = String(p);
  els.percentH.value = String(p);
}

export function syncResizeInputsFromSelection() {
  const els = getResizeElements();
  if (!els.lockRatio || !els.lockRatio.checked) return;

  const base = getBaseSize();
  if (!base) return;

  withSyncGuard(() => {
    els.percentW.value = "100";
    els.percentH.value = "100";
    els.pixelW.value = String(base.width);
    els.pixelH.value = String(base.height);
  });
}

export function bindResizePanelInteractions() {
  const els = getResizeElements();
  if (!els.lockRatio) return;

  const attach = (el, eventName, handler) => {
    if (!el || el.dataset.boundResize === "1") return;
    el.addEventListener(eventName, handler);
    el.dataset.boundResize = "1";
  };

  attach(els.lockRatio, "change", () => {
    if (!els.lockRatio.checked) return;
    syncResizeInputsFromSelection();
  });

  attach(els.percentW, "input", () => {
    if (!els.lockRatio.checked) return;
    const base = getBaseSize();
    if (!base) return;
    withSyncGuard(() => syncFromPercent(els.percentW.value, base));
  });

  attach(els.percentH, "input", () => {
    if (!els.lockRatio.checked) return;
    const base = getBaseSize();
    if (!base) return;
    withSyncGuard(() => syncFromPercent(els.percentH.value, base));
  });

  attach(els.pixelW, "input", () => {
    if (!els.lockRatio.checked) return;
    const base = getBaseSize();
    if (!base) return;
    withSyncGuard(() => syncFromPixelWidth(els.pixelW.value, base));
  });

  attach(els.pixelH, "input", () => {
    if (!els.lockRatio.checked) return;
    const base = getBaseSize();
    if (!base) return;
    withSyncGuard(() => syncFromPixelHeight(els.pixelH.value, base));
  });
}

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

  bindResizePanelInteractions();
  syncResizeInputsFromSelection();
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
