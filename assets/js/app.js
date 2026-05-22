import { clearFiles, getSelectedFile, removeFile, setTheme, state } from "./state.js";
import { initUpload } from "./components/upload.js";
import { renderFileTree, renderPreviews, renderResults } from "./components/preview.js";
import { markAllProcessedSelected, markSelected, getSelectedProcessed } from "./components/batch.js";
import { resetProgress, setProgress, setStatus } from "./components/feedback.js";
import { buildZipFromResults, downloadBlob } from "./utils.js";
import { TOOL_CONFIG } from "./config/tools.js";
import { runImageBatch, runQrBatchGenerate } from "./core/processor.js";

const cropModalElement = document.getElementById("cropModal");
const cropModal = new bootstrap.Modal(cropModalElement);
const cropTargetImg = document.getElementById("cropTargetImg");
let cropper = null;

function applyTheme() {
  document.documentElement.setAttribute("data-bs-theme", state.theme);
  const btn = document.getElementById("themeToggleBtn");
  const dark = state.theme === "dark";
  btn.innerHTML = dark
    ? "<i class='bi bi-sun me-1'></i>浅色模式"
    : "<i class='bi bi-moon-stars me-1'></i>深色模式";
}

function runToolSelectionSync() {
  const selectedTool = TOOL_CONFIG[state.activeTool];
  if (selectedTool?.onSelectionChange) {
    selectedTool.onSelectionChange();
  }
}

function renderPanels() {
  Object.values(TOOL_CONFIG).forEach((cfg) => {
    const panel = document.getElementById(cfg.panelId);
    cfg.render(panel);
    if (cfg.onPanelReady) {
      cfg.onPanelReady();
    }
  });
  bindCropTemplateEvents();
  runToolSelectionSync();
}

function switchTool(tool) {
  state.activeTool = tool;

  document.querySelectorAll("#toolSelector button").forEach((btn) => {
    const active = btn.dataset.tool === tool;
    btn.classList.toggle("active", active);
    btn.classList.toggle("btn-primary", active);
    btn.classList.toggle("btn-outline-primary", !active);
  });

  Object.entries(TOOL_CONFIG).forEach(([key, cfg]) => {
    document.getElementById(cfg.panelId).classList.toggle("d-none", key !== tool);
  });

  runToolSelectionSync();
}

function refreshUI() {
  renderFileTree({
    onSelect: (id) => {
      state.selectedFileId = id;
      renderPreviews();
      runToolSelectionSync();
    },
    onRemove: (id) => {
      const removed = removeFile(id);
      if (!removed) return;
      refreshUI();
      setStatus("secondary", "已移除 1 个文件。");
    },
  });

  renderPreviews();
  runToolSelectionSync();

  renderResults({
    onDownloadSingle: (id) => {
      const target = state.files.find((f) => f.id === id);
      if (!target?.processedBlob) return;
      downloadBlob(target.processedBlob, target.outputName || target.name);
    },
    onToggleSelect: (id, checked) => markSelected(id, checked),
  });
}

function bindCropTemplateEvents() {
  const openBtn = document.getElementById("openCropTemplateBtn");
  if (!openBtn) return;

  openBtn.addEventListener("click", () => {
    const selected = getSelectedFile();
    if (!selected?.bitmap) {
      setStatus("warning", "请先上传并选择一张图片用于模板裁剪。");
      return;
    }

    cropTargetImg.src = selected.originalUrl;
    cropModal.show();
  });
}

cropModalElement.addEventListener("shown.bs.modal", () => {
  if (cropper) {
    cropper.destroy();
    cropper = null;
  }

  const ratioSel = document.getElementById("cropRatio")?.value;
  let aspectRatio = NaN;

  if (ratioSel && ratioSel !== "free") {
    const [a, b] = ratioSel.split(":").map(Number);
    if (a && b) {
      aspectRatio = a / b;
    }
  }

  cropper = new Cropper(cropTargetImg, {
    viewMode: 1,
    aspectRatio,
    autoCropArea: 0.8,
    responsive: true,
  });
});

cropModalElement.addEventListener("hidden.bs.modal", () => {
  if (cropper) {
    cropper.destroy();
    cropper = null;
  }
});

document.getElementById("applyCropTemplateBtn").addEventListener("click", () => {
  const selected = getSelectedFile();
  if (!selected?.bitmap || !cropper) return;

  const data = cropper.getData(true);
  state.cropTemplate = {
    x: Math.max(0, data.x / selected.bitmap.width),
    y: Math.max(0, data.y / selected.bitmap.height),
    w: Math.min(1, data.width / selected.bitmap.width),
    h: Math.min(1, data.height / selected.bitmap.height),
  };

  cropModal.hide();
  setStatus("success", "裁剪模板已保存，批量处理时会统一应用。");
});

async function runBatchProcess() {
  if (state.processing) return;

  const cfg = TOOL_CONFIG[state.activeTool];
  const params = cfg.getParams();

  if (state.activeTool === "qr" && params.mode === "generate") {
    if (!params.texts.length) {
      setStatus("warning", "请在文本框中输入至少一行内容用于二维码生成。");
      return;
    }

    state.processing = true;
    resetProgress();
    setStatus("info", `准备批量生成 ${params.texts.length} 个二维码...`);

    try {
      const count = await runQrBatchGenerate({
        state,
        generateBatch: cfg.generateBatch,
        params,
        onProgress: setProgress,
      });

      if (!state.selectedFileId && state.files.length) {
        state.selectedFileId = state.files[0].id;
      }

      setStatus("success", `二维码生成完成，共 ${count} 个。`);
    } catch (error) {
      console.error(error);
      setStatus("danger", `二维码生成失败：${error.message || error}`);
    } finally {
      state.processing = false;
      refreshUI();
    }

    return;
  }

  const targets = state.files.filter((f) => f.bitmap);
  if (!targets.length) {
    setStatus("warning", "当前没有可处理的图片，请先上传图片。");
    return;
  }

  state.processing = true;
  resetProgress();
  setStatus("info", `开始批量处理，共 ${targets.length} 张...`);

  try {
    const summary = await runImageBatch({
      files: targets,
      processor: cfg.process,
      params,
      onProgress: setProgress,
    });

    if (summary.failed === 0) {
      setStatus("success", `处理完成：成功 ${summary.success} 张。`);
    } else {
      setStatus("warning", `处理完成：成功 ${summary.success} 张，失败 ${summary.failed} 张。`);
    }
  } finally {
    state.processing = false;
    refreshUI();
  }
}

async function downloadAsZip(files, zipName) {
  const blob = await buildZipFromResults(files);
  downloadBlob(blob, zipName);
}

function bindEvents() {
  document.getElementById("themeToggleBtn").addEventListener("click", () => {
    const next = state.theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme();
  });

  document.querySelectorAll("#toolSelector button").forEach((btn) => {
    btn.addEventListener("click", () => switchTool(btn.dataset.tool));
  });

  document.getElementById("processBtn").addEventListener("click", runBatchProcess);

  document.getElementById("clearFilesBtn").addEventListener("click", () => {
    clearFiles();
    resetProgress();
    refreshUI();
    setStatus("secondary", "已清空上传列表与处理结果。");
  });

  document.getElementById("downloadAllZipBtn").addEventListener("click", async () => {
    const processed = state.files.filter((f) => f.processedBlob);
    if (!processed.length) {
      setStatus("warning", "没有可下载的处理结果。");
      return;
    }

    await downloadAsZip(processed, `picbox_results_${Date.now()}.zip`);
    setStatus("success", `已打包下载 ${processed.length} 个文件。`);
  });

  document.getElementById("downloadSelectedBtn").addEventListener("click", async () => {
    const selected = getSelectedProcessed();
    if (!selected.length) {
      const processed = state.files.filter((f) => f.processedBlob);
      if (!processed.length) {
        setStatus("warning", "没有可下载的处理结果。");
        return;
      }
      markAllProcessedSelected(true);
      refreshUI();
      setStatus("info", "已自动全选处理结果，请再次点击进行打包下载。");
      return;
    }

    await downloadAsZip(selected, `picbox_selected_${Date.now()}.zip`);
    setStatus("success", `已下载选中结果，共 ${selected.length} 个文件。`);
  });

  document.getElementById("resetParamsBtn").addEventListener("click", () => {
    const current = state.activeTool;
    const cfg = TOOL_CONFIG[current];
    cfg.render(document.getElementById(cfg.panelId));
    if (cfg.onPanelReady) {
      cfg.onPanelReady();
    }

    if (current === "crop") {
      bindCropTemplateEvents();
    }

    runToolSelectionSync();
    setStatus("secondary", "当前功能参数已重置。");
  });
}

function init() {
  applyTheme();
  renderPanels();
  switchTool("resize");

  initUpload({
    onFilesReady: refreshUI,
    onStatus: setStatus,
  });

  bindEvents();
  refreshUI();
  setStatus("secondary", "工具已就绪，请上传图片开始处理。");
}

init();
