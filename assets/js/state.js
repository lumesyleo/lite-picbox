export const state = {
  files: [],
  activeTool: "resize",
  selectedFileId: null,
  processing: false,
  cropTemplate: null,
  qrBatchTexts: [],
  theme: localStorage.getItem("picbox-theme") || "light",
};

export function setTheme(theme) {
  state.theme = theme;
  localStorage.setItem("picbox-theme", theme);
}

export function addFiles(records) {
  state.files.push(...records);
  if (!state.selectedFileId && state.files.length) {
    state.selectedFileId = state.files[0].id;
  }
}

export function clearFiles() {
  state.files.forEach((item) => {
    URL.revokeObjectURL(item.originalUrl);
    if (item.processedUrl) {
      URL.revokeObjectURL(item.processedUrl);
    }
  });
  state.files = [];
  state.selectedFileId = null;
}

export function removeFile(id) {
  const idx = state.files.findIndex((f) => f.id === id);
  if (idx < 0) return false;

  const item = state.files[idx];
  const urls = new Set([item.originalUrl, item.processedUrl].filter(Boolean));
  urls.forEach((url) => URL.revokeObjectURL(url));
  state.files.splice(idx, 1);

  if (state.selectedFileId === id) {
    state.selectedFileId = state.files[0]?.id || null;
  }

  return true;
}

export function getSelectedFile() {
  return state.files.find((f) => f.id === state.selectedFileId) || null;
}

export function updateProcessed(id, blob) {
  const item = state.files.find((f) => f.id === id);
  if (!item) return;
  if (item.processedUrl) {
    URL.revokeObjectURL(item.processedUrl);
  }
  item.processedBlob = blob;
  item.processedUrl = URL.createObjectURL(blob);
  item.lastProcessedAt = Date.now();
}

export function resetProcessed() {
  state.files.forEach((f) => {
    if (f.processedUrl) {
      URL.revokeObjectURL(f.processedUrl);
    }
    f.processedBlob = null;
    f.processedUrl = "";
  });
}
