import { canvasToBlob, drawToCanvas, safeFileName } from "../utils.js";

const FILTER_PRESETS = {
  none: "none",
  grayscale: "grayscale(1)",
  sepia: "sepia(0.9)",
  cool: "hue-rotate(190deg) contrast(1.08)",
  warm: "sepia(0.35) saturate(1.2)",
  fade: "opacity(0.92) contrast(0.9)",
};

export function renderEditPanel(container) {
  container.innerHTML = `
    <div class="tool-grid">
      <div>
        <label class="form-label">亮度</label>
        <input id="editBrightness" type="range" class="form-range" min="-100" max="100" value="0" />
      </div>
      <div>
        <label class="form-label">对比度</label>
        <input id="editContrast" type="range" class="form-range" min="-100" max="100" value="0" />
      </div>
      <div>
        <label class="form-label">饱和度</label>
        <input id="editSaturation" type="range" class="form-range" min="-100" max="100" value="0" />
      </div>
      <div>
        <label class="form-label">滤镜</label>
        <select id="editFilter" class="form-select">
          <option value="none">无</option>
          <option value="grayscale">黑白</option>
          <option value="sepia">复古棕</option>
          <option value="cool">冷色调</option>
          <option value="warm">暖色调</option>
          <option value="fade">胶片淡化</option>
        </select>
      </div>
    </div>
  `;
}

export function getEditParams() {
  return {
    brightness: Number(document.getElementById("editBrightness").value || 0),
    contrast: Number(document.getElementById("editContrast").value || 0),
    saturation: Number(document.getElementById("editSaturation").value || 0),
    filter: document.getElementById("editFilter").value,
  };
}

export async function processEdit(file, params) {
  const src = file.bitmap;
  const { canvas, ctx } = drawToCanvas(src, src.width, src.height);

  const brightness = 1 + params.brightness / 100;
  const contrast = 1 + params.contrast / 100;
  const saturation = 1 + params.saturation / 100;
  const preset = FILTER_PRESETS[params.filter] || "none";

  ctx.filter = `brightness(${brightness}) contrast(${contrast}) saturate(${saturation}) ${preset}`;
  ctx.drawImage(src, 0, 0);
  ctx.filter = "none";

  const ext = file.name.split(".").pop().toLowerCase();
  const type = file.file.type || "image/png";
  const blob = await canvasToBlob(canvas, type, 0.92);

  return {
    blob,
    outputName: safeFileName(file.name, ext),
  };
}
