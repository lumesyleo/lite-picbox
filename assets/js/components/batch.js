import { state } from "../state.js";

export function markSelected(id, checked) {
  const file = state.files.find((f) => f.id === id);
  if (!file) return;
  file.selectedForDownload = checked;
}

export function getSelectedProcessed() {
  return state.files.filter((f) => f.processedBlob && f.selectedForDownload);
}

export function markAllProcessedSelected(checked) {
  state.files.forEach((f) => {
    if (f.processedBlob) {
      f.selectedForDownload = checked;
    }
  });
}
