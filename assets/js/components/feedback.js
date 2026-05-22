const statusAlert = document.getElementById("statusAlert");
const progressBar = document.getElementById("progressBar");

export function setStatus(level, text) {
  const map = {
    info: "alert-info",
    success: "alert-success",
    warning: "alert-warning",
    danger: "alert-danger",
    secondary: "alert-secondary",
  };
  statusAlert.className = `alert py-2 mb-3 ${map[level] || map.secondary}`;
  statusAlert.textContent = text;
}

export function setProgress(current, total) {
  const value = total ? Math.round((current / total) * 100) : 0;
  progressBar.style.width = `${value}%`;
  progressBar.textContent = `${value}%`;
}

export function resetProgress() {
  setProgress(0, 1);
}
