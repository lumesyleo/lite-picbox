import { state } from "../state.js";
import { canvasToBlob, drawToCanvas, safeFileName } from "../utils.js";

export function renderCropPanel(container) {
  container.innerHTML = `
    <div class="tool-grid">
      <div>
        <label class="form-label">裁剪模式</label>
        <select id="cropMode" class="form-select">
          <option value="ratio">按比例中心裁剪</option>
          <option value="template">使用模板裁剪</option>
        </select>
      </div>
      <div>
        <label class="form-label">比例预设</label>
        <select id="cropRatio" class="form-select">
          <option value="1:1">1:1</option>
          <option value="4:3">4:3</option>
          <option value="3:2">3:2</option>
          <option value="16:9" selected>16:9</option>
          <option value="9:16">9:16</option>
          <option value="free">自由比例</option>
        </select>
      </div>
      <div>
        <label class="form-label">自定义宽:高</label>
        <input id="cropCustomRatio" class="form-control" placeholder="例如 5:4" value="5:4" />
      </div>
      <div class="d-flex align-items-end">
        <button id="openCropTemplateBtn" class="btn btn-outline-primary w-100">设置模板区域</button>
      </div>
    </div>
    <div class="form-text mt-2">模板裁剪可先在任意一张图上框选，批量时会按相对坐标同步应用。</div>
  `;
}

function parseRatioText(text) {
  const [a, b] = text.split(":").map(Number);
  if (!a || !b) return null;
  return a / b;
}

export function getCropParams() {
  const ratioSel = document.getElementById("cropRatio").value;
  const custom = document.getElementById("cropCustomRatio").value;
  const ratioText = ratioSel === "free" ? custom : ratioSel;

  return {
    mode: document.getElementById("cropMode").value,
    ratio: parseRatioText(ratioText),
    template: state.cropTemplate,
  };
}

export async function processCrop(file, params) {
  const srcW = file.bitmap.width;
  const srcH = file.bitmap.height;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (params.mode === "template" && params.template) {
    sx = Math.round(params.template.x * srcW);
    sy = Math.round(params.template.y * srcH);
    sw = Math.round(params.template.w * srcW);
    sh = Math.round(params.template.h * srcH);
  } else if (params.ratio) {
    const targetRatio = params.ratio;
    const currentRatio = srcW / srcH;
    if (currentRatio > targetRatio) {
      sw = Math.round(srcH * targetRatio);
      sx = Math.round((srcW - sw) / 2);
    } else {
      sh = Math.round(srcW / targetRatio);
      sy = Math.round((srcH - sh) / 2);
    }
  }

  const { canvas, ctx } = drawToCanvas(file.bitmap, sw, sh);
  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(file.bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
  const blob = await canvasToBlob(canvas, file.file.type || "image/png", 0.92);

  return {
    blob,
    outputName: safeFileName(file.name, file.name.split(".").pop().toLowerCase()),
  };
}
