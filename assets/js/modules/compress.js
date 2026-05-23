import { canvasToBlob, drawToCanvas, getCompressQuality, getMimeByFormat, safeFileName } from "../utils.js";

function getLevelHint(level) {
  if (level <= 3) return "画质优先（文件较大）";
  if (level <= 6) return "均衡";
  return "体积优先（画质较低）";
}

function applyPngQuantization(canvas, level) {
  if (level <= 1) return;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  // 按档位降低色彩精度，以减少 PNG 无损编码后的体积。
  const bits = Math.max(3, 8 - Math.floor(((level - 1) / 9) * 5));
  const levels = (2 ** bits) - 1;
  const step = 255 / levels;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    data[i] = Math.round(data[i] / step) * step;
    data[i + 1] = Math.round(data[i + 1] / step) * step;
    data[i + 2] = Math.round(data[i + 2] / step) * step;
  }

  ctx.putImageData(imageData, 0, 0);
}

export function renderCompressPanel(container) {
  container.innerHTML = `
    <div class="tool-grid">
      <div>
        <label class="form-label d-flex justify-content-between align-items-center">
          <span>压缩强度</span>
          <span id="compressLevelValue" class="badge text-bg-secondary">5 / 10</span>
        </label>
        <input id="compressLevel" type="range" class="form-range" min="1" max="10" step="1" value="5" />
        <div class="d-flex justify-content-between small text-body-secondary">
          <span>左：高质量</span>
          <span>右：小体积</span>
        </div>
        <div id="compressLevelHint" class="form-text">均衡</div>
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
        <div class="form-text">建议上传格式：JPG/WebP/AVIF</div>
      </div>
    </div>
  `;

  const levelInput = container.querySelector("#compressLevel");
  const levelValue = container.querySelector("#compressLevelValue");
  const levelHint = container.querySelector("#compressLevelHint");
  const syncLevel = () => {
    const level = Number(levelInput.value || 5);
    levelValue.textContent = `${level} / 10`;
    levelHint.textContent = getLevelHint(level);
  };
  levelInput.addEventListener("input", syncLevel);
  syncLevel();
}

export function getCompressParams() {
  return {
    level: Number(document.getElementById("compressLevel").value || 5),
    format: document.getElementById("compressFormat").value,
  };
}

export async function processCompress(file, params) {
  const src = file.bitmap;
  const { canvas } = drawToCanvas(src, src.width, src.height);
  const srcExt = file.name.split(".").pop().toLowerCase();
  const outExt = params.format === "auto" ? srcExt : params.format;
  const mime = getMimeByFormat(outExt);
  const quality = getCompressQuality(params.level);

  if (outExt === "png") {
    applyPngQuantization(canvas, params.level);
  }

  const blob = await canvasToBlob(canvas, mime, quality);

  return {
    blob,
    outputName: safeFileName(file.name, outExt === "jpeg" ? "jpg" : outExt),
  };
}
