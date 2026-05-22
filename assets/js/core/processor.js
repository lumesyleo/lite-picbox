import { updateProcessed } from "../state.js";
import { sleepFrame, uid } from "../utils.js";

/**
 * 统一批处理执行器：对单图处理类工具做顺序批处理，持续回调进度。
 */
export async function runImageBatch({ files, processor, params, onProgress }) {
  let success = 0;
  let failed = 0;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    try {
      const result = await processor(file, params);
      updateProcessed(file.id, result.blob);
      file.outputName = result.outputName || file.name;
      file.meta = { ...(file.meta || {}), ...(result.meta || {}) };
      file.selectedForDownload = true;
      success += 1;
    } catch (error) {
      failed += 1;
      file.meta = { ...(file.meta || {}), error: error.message || String(error) };
      console.error(error);
    }

    onProgress(i + 1, files.length, file);
    // 每轮让出一帧，避免长时间阻塞 UI。
    await sleepFrame();
  }

  return { success, failed };
}

/**
 * 二维码批量生成执行器：直接把生成结果挂载为已处理项。
 */
export async function runQrBatchGenerate({ state, generateBatch, params, onProgress }) {
  const outputs = await generateBatch(params);

  outputs.forEach((item, idx) => {
    const objUrl = URL.createObjectURL(item.blob);
    state.files.push({
      id: uid(),
      file: new File([item.blob], item.name, { type: item.blob.type }),
      name: item.name,
      relativePath: `qr/${item.name}`,
      originalUrl: objUrl,
      processedUrl: objUrl,
      processedBlob: item.blob,
      bitmap: null,
      outputName: item.name,
      meta: { qrText: item.text },
      selectedForDownload: true,
    });

    onProgress(idx + 1, outputs.length);
  });

  return outputs.length;
}
