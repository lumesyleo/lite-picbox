import { canvasToBlob, colorDistance, drawToCanvas, parseHexColor, safeFileName } from "../utils.js";

export function renderBackgroundPanel(container) {
  container.innerHTML = `
    <div class="tool-grid">
      <div>
        <label class="form-label">处理模式</label>
        <select id="bgMode" class="form-select">
          <option value="remove">删除背景色</option>
          <option value="add">增加背景色</option>
          <option value="replace" selected>删除并替换背景色</option>
        </select>
      </div>
      <div>
        <label class="form-label">背景颜色</label>
        <input id="bgColor" type="color" class="form-control form-control-color" value="#ffffff" />
      </div>
      <div>
        <label class="form-label">颜色容差</label>
        <input id="bgTolerance" type="range" class="form-range" min="5" max="150" value="45" />
      </div>
      <div class="align-self-end">
        <div class="form-text">删除背景通过角点采样近似识别背景颜色。</div>
      </div>
    </div>
  `;
}

export function getBackgroundParams() {
  return {
    mode: document.getElementById("bgMode").value,
    color: document.getElementById("bgColor").value,
    tolerance: Number(document.getElementById("bgTolerance").value || 45),
  };
}

// 通过四个角点估计背景主色，适用于纯色/近纯色背景场景。
function getCornerAvg(imageData, w, h) {
  const d = imageData.data;
  const points = [
    0,
    (w - 1) * 4,
    (w * (h - 1)) * 4,
    (w * h - 1) * 4,
  ];

  let r = 0;
  let g = 0;
  let b = 0;

  points.forEach((idx) => {
    r += d[idx];
    g += d[idx + 1];
    b += d[idx + 2];
  });

  return { r: r / points.length, g: g / points.length, b: b / points.length };
}

export async function processBackground(file, params) {
  const src = file.bitmap;
  const { canvas, ctx } = drawToCanvas(src, src.width, src.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const bgRef = getCornerAvg(img, canvas.width, canvas.height);

  if (params.mode === "remove" || params.mode === "replace") {
    // 将与背景主色距离小于阈值的像素透明化，实现快速抠背景。
    for (let i = 0; i < img.data.length; i += 4) {
      const now = { r: img.data[i], g: img.data[i + 1], b: img.data[i + 2] };
      if (colorDistance(now, bgRef) < params.tolerance) {
        img.data[i + 3] = 0;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  if (params.mode === "add" || params.mode === "replace") {
    const color = parseHexColor(params.color);
    const merged = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const out = ctx.createImageData(canvas.width, canvas.height);

    for (let i = 0; i < merged.data.length; i += 4) {
      const alpha = merged.data[i + 3] / 255;
      out.data[i] = Math.round(color.r * (1 - alpha) + merged.data[i] * alpha);
      out.data[i + 1] = Math.round(color.g * (1 - alpha) + merged.data[i + 1] * alpha);
      out.data[i + 2] = Math.round(color.b * (1 - alpha) + merged.data[i + 2] * alpha);
      out.data[i + 3] = 255;
    }

    ctx.putImageData(out, 0, 0);
  }

  const ext = params.mode === "remove" ? "png" : file.name.split(".").pop().toLowerCase();
  const mime = ext === "png" ? "image/png" : (file.file.type || "image/png");
  const blob = await canvasToBlob(canvas, mime, 0.92);

  return {
    blob,
    outputName: safeFileName(file.name, ext),
  };
}
