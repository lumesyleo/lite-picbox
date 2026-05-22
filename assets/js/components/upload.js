import { addFiles, state } from "../state.js";
import { fileToImageBitmap, parseRelativePath, uid } from "../utils.js";

function isImage(file) {
  return file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i.test(file.name);
}

function extractClipboardImages(event) {
  const dt = event.clipboardData;
  if (!dt) return [];

  const fromItems = Array.from(dt.items || [])
    .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
    .map((item) => item.getAsFile())
    .filter(Boolean);

  if (fromItems.length) return fromItems;

  return Array.from(dt.files || []).filter((file) => file.type.startsWith("image/"));
}

function readDirectoryEntries(reader) {
  return new Promise((resolve, reject) => {
    const entries = [];

    function readBatch() {
      reader.readEntries((batch) => {
        if (!batch.length) {
          resolve(entries);
          return;
        }

        entries.push(...batch);
        readBatch();
      }, reject);
    }

    readBatch();
  });
}

function readFileEntry(entry, relativePath) {
  return new Promise((resolve) => {
    entry.file(
      (file) => resolve([{ file, relativePath }]),
      () => resolve([]),
    );
  });
}

async function walkEntry(entry, basePath = "") {
  if (entry.isFile) {
    return readFileEntry(entry, `${basePath}${entry.name}`);
  }

  if (!entry.isDirectory) {
    return [];
  }

  const nextBase = `${basePath}${entry.name}/`;
  const reader = entry.createReader();
  const children = await readDirectoryEntries(reader);
  const list = [];

  for (const child of children) {
    const childFiles = await walkEntry(child, nextBase);
    list.push(...childFiles);
  }

  return list;
}

async function extractDroppedFiles(dataTransfer) {
  if (!dataTransfer) return [];

  const directFiles = Array.from(dataTransfer.files || []);
  const items = Array.from(dataTransfer.items || []);
  const entries = items
    .map((item) => (typeof item.webkitGetAsEntry === "function" ? item.webkitGetAsEntry() : null))
    .filter(Boolean);

  // 常见单文件/多文件拖拽走快速路径，避免目录读取 API 兼容性问题。
  const hasDirectory = entries.some((entry) => entry.isDirectory);
  if (!hasDirectory && directFiles.length) {
    return directFiles.map((file) => ({
      file,
      relativePath: parseRelativePath(file) || file.name,
    }));
  }

  if (entries.length) {
    try {
      const files = [];
      for (const entry of entries) {
        const list = await walkEntry(entry);
        files.push(...list);
      }
      if (files.length) return files;
    } catch (error) {
      // 部分浏览器/系统组合在拖拽目录时会抛 EncodingError，这里静默回退到 files。
      const isEncodingError =
        error?.name === "EncodingError" ||
        String(error?.message || "").includes("URI supplied to the API was malformed");
      if (!isEncodingError) {
        console.debug("Directory drag parsing fallback:", error);
      }
    }
  }

  return directFiles.map((file) => ({
    file,
    relativePath: parseRelativePath(file) || file.name,
  }));
}

function normalizeInput(item) {
  if (item instanceof File) {
    return {
      file: item,
      relativePath: parseRelativePath(item) || item.name,
    };
  }

  if (item && item.file instanceof File) {
    return {
      file: item.file,
      relativePath: item.relativePath || parseRelativePath(item.file) || item.file.name,
    };
  }

  return null;
}

export function initUpload({ onFilesReady, onStatus }) {
  const fileInput = document.getElementById("fileInput");
  const folderInput = document.getElementById("folderInput");
  const dropZone = document.getElementById("dropZone");

  const handleFiles = async (fileList, source = "upload") => {
    const normalized = Array.from(fileList || [])
      .map(normalizeInput)
      .filter(Boolean)
      .filter((item) => isImage(item.file));

    if (!normalized.length) {
      if (source !== "paste") {
        onStatus("warning", "未检测到可处理图片文件。");
      }
      return;
    }

    onStatus("info", `正在读取 ${normalized.length} 张图片...`);
    const records = [];

    for (const item of normalized) {
      const { file, relativePath } = item;
      try {
        const bitmap = await fileToImageBitmap(file);
        const ext = (file.type.split("/")[1] || "png").replace("jpeg", "jpg");
        const fallbackName = `pasted_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
        const fileName = file.name || fallbackName;
        const relPath = (relativePath || fileName).replace(/\\/g, "/");

        records.push({
          id: uid(),
          file,
          name: fileName,
          relativePath: relPath,
          originalUrl: URL.createObjectURL(file),
          processedUrl: "",
          processedBlob: null,
          bitmap,
          outputName: fileName,
        });
      } catch (error) {
        console.error(error);
      }
    }

    if (!records.length) {
      onStatus("danger", "图片读取失败，请检查文件格式。");
      return;
    }

    addFiles(records);
    if (!state.selectedFileId) {
      state.selectedFileId = records[0].id;
    }

    onFilesReady();
    if (source === "paste") {
      onStatus("success", `已从剪切板粘贴并加载 ${records.length} 张图片。`);
    } else if (source === "drop") {
      onStatus("success", `已从拖拽内容加载 ${records.length} 张图片。`);
    } else {
      onStatus("success", `已加载 ${records.length} 张图片。`);
    }
  };

  fileInput.addEventListener("change", (e) => handleFiles(e.target.files));
  folderInput.addEventListener("change", (e) => handleFiles(e.target.files));

  ["dragenter", "dragover"].forEach((evt) => {
    dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.add("drag-over");
    });
  });

  ["dragleave", "drop"].forEach((evt) => {
    dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.remove("drag-over");
    });
  });

  dropZone.addEventListener("drop", async (e) => {
    const dt = e.dataTransfer;
    if (!dt) return;

    try {
      onStatus("info", "正在解析拖拽内容...");
      const dropped = await extractDroppedFiles(dt);
      await handleFiles(dropped, "drop");
    } catch (error) {
      console.error(error);
      onStatus("danger", "拖拽上传失败，请改用“选择文件/文件夹”重试。");
    }
  });

  document.addEventListener("paste", async (e) => {
    const imageFiles = extractClipboardImages(e);
    if (!imageFiles.length) return;

    // 仅在检测到剪切板图片时拦截默认粘贴行为，避免干扰普通文本粘贴。
    e.preventDefault();
    await handleFiles(imageFiles, "paste");
  });
}
