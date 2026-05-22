import { bindResizePanelInteractions, getResizeParams, processResize, renderResizePanel, syncResizeInputsFromSelection } from "../modules/resize.js";
import { getCompressParams, processCompress, renderCompressPanel } from "../modules/compress.js";
import { getConvertParams, processConvert, renderConvertPanel } from "../modules/convert.js";
import { getCropParams, processCrop, renderCropPanel } from "../modules/crop.js";
import { getEditParams, processEdit, renderEditPanel } from "../modules/edit.js";
import { getTransformParams, processTransform, renderTransformPanel } from "../modules/transform.js";
import { getBackgroundParams, processBackground, renderBackgroundPanel } from "../modules/background.js";
import { generateQrBatch, getQrParams, processQrDecode, renderQrPanel } from "../modules/qr.js";

export const TOOL_CONFIG = {
  resize: {
    panelId: "panelResize",
    render: renderResizePanel,
    getParams: getResizeParams,
    process: processResize,
    onPanelReady: bindResizePanelInteractions,
    onSelectionChange: syncResizeInputsFromSelection,
  },
  compress: {
    panelId: "panelCompress",
    render: renderCompressPanel,
    getParams: getCompressParams,
    process: processCompress,
  },
  convert: {
    panelId: "panelConvert",
    render: renderConvertPanel,
    getParams: getConvertParams,
    process: processConvert,
  },
  crop: {
    panelId: "panelCrop",
    render: renderCropPanel,
    getParams: getCropParams,
    process: processCrop,
  },
  edit: {
    panelId: "panelEdit",
    render: renderEditPanel,
    getParams: getEditParams,
    process: processEdit,
  },
  transform: {
    panelId: "panelTransform",
    render: renderTransformPanel,
    getParams: getTransformParams,
    process: processTransform,
  },
  background: {
    panelId: "panelBackground",
    render: renderBackgroundPanel,
    getParams: getBackgroundParams,
    process: processBackground,
  },
  qr: {
    panelId: "panelQr",
    render: renderQrPanel,
    getParams: getQrParams,
    process: processQrDecode,
    generateBatch: generateQrBatch,
  },
};
