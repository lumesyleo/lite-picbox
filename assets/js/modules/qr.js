import { dataUrlToBlob, drawToCanvas } from "../utils.js";

function splitTexts(raw) {
  return raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function renderQrPanel(container) {
  container.innerHTML = `
    <div class="tool-grid">
      <div>
        <label class="form-label">二维码功能</label>
        <select id="qrMode" class="form-select">
          <option value="decode">二维码解码（图片识别）</option>
          <option value="generate">二维码生成（批量文本）</option>
        </select>
      </div>
      <div>
        <label class="form-label">前景色</label>
        <input id="qrColor" type="color" class="form-control form-control-color" value="#1c3f5f" />
      </div>
      <div>
        <label class="form-label">背景色</label>
        <input id="qrBgColor" type="color" class="form-control form-control-color" value="#ffffff" />
      </div>
      <div>
        <label class="form-label">点阵形状</label>
        <select id="qrShape" class="form-select">
          <option value="square">square</option>
          <option value="dots">dots</option>
          <option value="rounded">rounded</option>
          <option value="classy">classy</option>
          <option value="extra-rounded">extra-rounded</option>
        </select>
      </div>
      <div>
        <label class="form-label">尺寸(px)</label>
        <input id="qrSize" type="number" class="form-control" value="512" min="128" max="2048" />
      </div>
      <div>
        <label class="form-label">导出格式</label>
        <select id="qrOutFormat" class="form-select">
          <option value="png">PNG</option>
          <option value="jpeg">JPG</option>
          <option value="webp">WebP</option>
        </select>
      </div>
    </div>
    <div class="mt-2">
      <label class="form-label">批量生成文本（每行一个）</label>
      <textarea id="qrTextBatch" class="form-control" rows="4" placeholder="https://example.com\nhello world"></textarea>
    </div>
  `;
}

export function getQrParams() {
  return {
    mode: document.getElementById("qrMode").value,
    color: document.getElementById("qrColor").value,
    bgColor: document.getElementById("qrBgColor").value,
    shape: document.getElementById("qrShape").value,
    size: Number(document.getElementById("qrSize").value || 512),
    format: document.getElementById("qrOutFormat").value,
    texts: splitTexts(document.getElementById("qrTextBatch").value),
  };
}

function resolveJsQrFn() {
  const fromWindow = window.jsQR || window.jsqr || window.JSQR;
  if (typeof fromWindow === "function") return fromWindow;
  if (fromWindow && typeof fromWindow.default === "function") return fromWindow.default;
  return null;
}

function resolveQrStylingCtor() {
  const fromWindow = window.QRCodeStyling;
  if (typeof fromWindow === "function") return fromWindow;
  if (fromWindow && typeof fromWindow.default === "function") return fromWindow.default;
  return null;
}

export async function processQrDecode(file) {
  const decodeFn = resolveJsQrFn();
  if (!decodeFn) {
    throw new Error("二维码解码器未加载：请检查 jsQR 脚本是否可访问。");
  }

  const { canvas, ctx } = drawToCanvas(file.bitmap, file.bitmap.width, file.bitmap.height);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const result = decodeFn(imageData.data, canvas.width, canvas.height, {
    inversionAttempts: "attemptBoth",
  });

  const outputBlob = await new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), file.file.type || "image/png", 0.92);
  });

  return {
    blob: outputBlob,
    outputName: file.name,
    meta: {
      qrText: result ? result.data : "未识别到二维码",
    },
  };
}

async function qrToBlob(text, params) {
  const QrStyling = resolveQrStylingCtor();
  if (!QrStyling) {
    throw new Error("二维码生成器未加载：请检查 qr-code-styling 脚本是否可访问。");
  }

  const qrCode = new QrStyling({
    width: params.size,
    height: params.size,
    data: text,
    type: params.format,
    dotsOptions: {
      color: params.color,
      type: params.shape,
    },
    backgroundOptions: {
      color: params.bgColor,
    },
    imageOptions: {
      crossOrigin: "anonymous",
      margin: 2,
    },
  });

  const raw = await qrCode.getRawData(params.format);
  return raw instanceof Blob ? raw : dataUrlToBlob(raw);
}

export async function generateQrBatch(params) {
  const list = [];
  for (let i = 0; i < params.texts.length; i += 1) {
    const text = params.texts[i];
    const blob = await qrToBlob(text, params);
    list.push({
      name: `qr_${String(i + 1).padStart(3, "0")}.${params.format === "jpeg" ? "jpg" : params.format}`,
      blob,
      text,
    });
  }
  return list;
}
