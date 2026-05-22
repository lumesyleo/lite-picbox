import { getSelectedFile, state } from "../state.js";
import { humanFileSize } from "../utils.js";

function buildPreviewHTML(url, caption) {
  return `
    <figure class="text-center m-0 w-100">
      <img src="${url}" alt="${caption}" class="img-fluid" />
      <figcaption class="small text-body-secondary mt-2">${caption}</figcaption>
    </figure>
  `;
}

export function renderPreviews() {
  const originalBox = document.getElementById("originalPreview");
  const processedBox = document.getElementById("processedPreview");

  const selected = getSelectedFile();
  if (!selected) {
    originalBox.innerHTML = "<span class='text-body-secondary'>暂无原图</span>";
    processedBox.innerHTML = "<span class='text-body-secondary'>暂无处理结果</span>";
    return;
  }

  originalBox.innerHTML = buildPreviewHTML(selected.originalUrl, `${selected.name}`);

  if (selected.processedUrl) {
    const size = selected.processedBlob ? humanFileSize(selected.processedBlob.size) : "";
    processedBox.innerHTML = buildPreviewHTML(selected.processedUrl, `${selected.outputName} ${size}`.trim());
  } else {
    processedBox.innerHTML = "<span class='text-body-secondary'>执行处理后显示结果</span>";
  }
}

export function renderFileTree({ onSelect, onRemove }) {
  const tree = document.getElementById("fileTree");
  if (!state.files.length) {
    tree.innerHTML = "<div class='text-body-secondary'>暂无文件</div>";
    return;
  }

  const sorted = [...state.files].sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  const html = sorted.map((f) => {
    const segments = f.relativePath.split("/").filter(Boolean);
    const depth = Math.max(0, segments.length - 1);
    const indent = depth * 14;
    const active = f.id === state.selectedFileId ? "is-selected" : "";
    const done = f.processedBlob ? "<span class='badge text-bg-success ms-2'>完成</span>" : "";
    const folder = segments.length > 1 ? `<span class='text-body-secondary'>${segments.slice(0, -1).join("/")}/</span>` : "";
    return `
      <div class='list-group-item py-1 ${active}' data-row='${f.id}' style='padding-left:${indent + 10}px;'>
        <div class='d-flex align-items-center gap-2'>
          <button class='btn btn-link text-start text-decoration-none text-body p-0 flex-grow-1' data-id='${f.id}'>
            ${folder}<span>${segments[segments.length - 1]}</span>${done}
          </button>
          <button class='btn btn-sm btn-outline-danger py-0 px-1' data-remove='${f.id}' title='移除该文件'>
            <i class='bi bi-x-lg'></i>
          </button>
        </div>
      </div>
    `;
  }).join("");

  tree.innerHTML = `<div class='list-group list-group-flush'>${html}</div>`;
  tree.querySelectorAll("[data-id]").forEach((btn) => btn.addEventListener("click", () => onSelect(btn.dataset.id)));
  tree.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      onRemove(btn.dataset.remove);
    });
  });
}

export function renderResults({ onDownloadSingle, onToggleSelect }) {
  const grid = document.getElementById("resultGrid");
  const processed = state.files.filter((f) => f.processedBlob);
  if (!processed.length) {
    grid.innerHTML = "<p class='text-body-secondary mb-0'>暂无处理结果。</p>";
    return;
  }

  grid.innerHTML = processed.map((f) => `
    <div class="col-12 col-sm-6 col-xl-4">
      <div class="card h-100 result-item">
        <div class="card-body">
          <img src="${f.processedUrl}" alt="${f.outputName}" class="mb-2" />
          <h6 class="small text-truncate" title="${f.outputName}">${f.outputName}</h6>
          <p class="small text-body-secondary mb-2">${humanFileSize(f.processedBlob.size)}</p>
          ${f.meta?.qrText ? `<p class='small mb-2 text-break'><strong>QR:</strong> ${f.meta.qrText}</p>` : ""}
          ${f.meta?.error ? `<p class='small mb-2 text-danger'>${f.meta.error}</p>` : ""}
          <div class="d-flex gap-2">
            <button class="btn btn-sm btn-outline-success flex-grow-1" data-download="${f.id}">下载</button>
            <div class="form-check m-0 d-flex align-items-center">
              <input class="form-check-input" type="checkbox" data-select="${f.id}" ${f.selectedForDownload ? "checked" : ""} />
            </div>
          </div>
        </div>
      </div>
    </div>
  `).join("");

  grid.querySelectorAll("[data-download]").forEach((btn) => {
    btn.addEventListener("click", () => onDownloadSingle(btn.dataset.download));
  });

  grid.querySelectorAll("[data-select]").forEach((input) => {
    input.addEventListener("change", () => onToggleSelect(input.dataset.select, input.checked));
  });
}
