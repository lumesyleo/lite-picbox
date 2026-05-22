import { canvasToBlob, drawToCanvas, safeFileName } from "../utils.js";

function matrixBounds(w, h, a, b, c, d) {
  const corners = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: 0, y: h },
    { x: w, y: h },
  ].map((p) => ({ x: a * p.x + c * p.y, y: b * p.x + d * p.y }));

  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

export function renderTransformPanel(container) {
  container.innerHTML = `
    <div class="tool-grid">
      <div>
        <label class="form-label">模式</label>
        <select id="transformMode" class="form-select">
          <option value="parallelogram">视角旋转/平行四边形</option>
          <option value="stretch">任意裁剪拉伸矩形</option>
        </select>
      </div>
      <div>
        <label class="form-label">旋转角度(°)</label>
        <input id="transformRotate" type="number" class="form-control" value="0" min="-180" max="180" />
      </div>
      <div>
        <label class="form-label">水平倾斜(°)</label>
        <input id="transformSkewX" type="number" class="form-control" value="0" min="-60" max="60" />
      </div>
      <div>
        <label class="form-label">垂直倾斜(°)</label>
        <input id="transformSkewY" type="number" class="form-control" value="0" min="-60" max="60" />
      </div>
      <div>
        <label class="form-label">顶部宽度比例</label>
        <input id="transformTopScale" type="number" class="form-control" value="1" step="0.01" min="0.2" max="1.8" />
      </div>
      <div>
        <label class="form-label">底部宽度比例</label>
        <input id="transformBottomScale" type="number" class="form-control" value="0.7" step="0.01" min="0.2" max="1.8" />
      </div>
    </div>
    <div class="form-text mt-2">“拉伸矩形”会按行线性拉伸，梯形短边被拉伸为矩形显示。</div>
  `;
}

export function getTransformParams() {
  return {
    mode: document.getElementById("transformMode").value,
    rotate: Number(document.getElementById("transformRotate").value || 0),
    skewX: Number(document.getElementById("transformSkewX").value || 0),
    skewY: Number(document.getElementById("transformSkewY").value || 0),
    topScale: Number(document.getElementById("transformTopScale").value || 1),
    bottomScale: Number(document.getElementById("transformBottomScale").value || 1),
  };
}

async function processParallelogram(file, params) {
  const src = file.bitmap;
  const w = src.width;
  const h = src.height;

  const rad = (params.rotate * Math.PI) / 180;
  const sx = Math.tan((params.skewX * Math.PI) / 180);
  const sy = Math.tan((params.skewY * Math.PI) / 180);

  const a = Math.cos(rad);
  const b = Math.sin(rad) + sy;
  const c = -Math.sin(rad) + sx;
  const d = Math.cos(rad);

  const bounds = matrixBounds(w, h, a, b, c, d);
  const outW = Math.max(1, Math.ceil(bounds.maxX - bounds.minX));
  const outH = Math.max(1, Math.ceil(bounds.maxY - bounds.minY));

  const { canvas, ctx } = drawToCanvas(src, outW, outH);
  ctx.clearRect(0, 0, outW, outH);
  ctx.setTransform(a, b, c, d, -bounds.minX, -bounds.minY);
  ctx.drawImage(src, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const ext = file.name.split(".").pop().toLowerCase();
  const blob = await canvasToBlob(canvas, file.file.type || "image/png", 0.92);
  return {
    blob,
    outputName: safeFileName(file.name, ext),
  };
}

async function processStretch(file, params) {
  const src = file.bitmap;
  const w = src.width;
  const h = src.height;

  const { canvas: inCanvas, ctx: inCtx } = drawToCanvas(src, w, h);
  inCtx.drawImage(src, 0, 0);

  const { canvas: outCanvas, ctx: outCtx } = drawToCanvas(src, w, h);
  const topScale = Math.max(0.2, params.topScale);
  const bottomScale = Math.max(0.2, params.bottomScale);

  // 按行线性改变采样宽度，将梯形映射为矩形输出。
  for (let y = 0; y < h; y += 1) {
    const t = h === 1 ? 0 : y / (h - 1);
    const rowScale = topScale + (bottomScale - topScale) * t;
    const srcRowW = Math.max(1, Math.round(w * rowScale));
    const sx = Math.round((w - srcRowW) / 2);
    outCtx.drawImage(inCanvas, sx, y, srcRowW, 1, 0, y, w, 1);
  }

  const ext = file.name.split(".").pop().toLowerCase();
  const blob = await canvasToBlob(outCanvas, file.file.type || "image/png", 0.92);
  return {
    blob,
    outputName: safeFileName(file.name, ext),
  };
}

export async function processTransform(file, params) {
  if (params.mode === "stretch") {
    return processStretch(file, params);
  }
  return processParallelogram(file, params);
}
