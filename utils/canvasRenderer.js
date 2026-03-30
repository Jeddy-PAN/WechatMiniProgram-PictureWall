const CANVAS_WIDTH = 1080;
const CANVAS_HEIGHT = 1440;

function getDevicePixelRatio() {
  return wx.getSystemInfoSync().pixelRatio || 2;
}

function createOffscreenCanvas() {
  const dpr = getDevicePixelRatio();
  const canvas = wx.createOffscreenCanvas({
    type: '2d',
    width: CANVAS_WIDTH * dpr,
    height: CANVAS_HEIGHT * dpr,
  });
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  return { canvas, ctx, dpr };
}

function buildGridCells(gridConfig = {}) {
  const { rows = 2, cols = 2, items } = gridConfig;
  if (Array.isArray(items) && items.length > 0) {
    return items.map((item, index) => ({
      slot: typeof item.slot === 'number' ? item.slot : index,
      row: item.row || 0,
      col: item.col || 0,
      rowSpan: item.rowSpan || 1,
      colSpan: item.colSpan || 1,
    }));
  }

  const cells = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      cells.push({
        slot: row * cols + col,
        row,
        col,
        rowSpan: 1,
        colSpan: 1,
      });
    }
  }
  return cells;
}

function loadCanvasImage(canvas, src) {
  return new Promise((resolve, reject) => {
    const image = canvas.createImage();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

async function drawBackground(canvas, ctx, background) {
  if (!background) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    return;
  }

  if (typeof background === 'string' && background.startsWith('#')) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    return;
  }

  const bg = await loadCanvasImage(canvas, background);
  ctx.drawImage(bg, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

function calculateAspectFill(srcWidth, srcHeight, dstWidth, dstHeight) {
  const scale = Math.max(dstWidth / srcWidth, dstHeight / srcHeight);
  const width = srcWidth * scale;
  const height = srcHeight * scale;
  const x = (dstWidth - width) / 2;
  const y = (dstHeight - height) / 2;
  return { x, y, width, height };
}

async function drawGridImages(canvas, ctx, images, gridConfig = {}, transform = {}) {
  const { rows = 2, cols = 2, gap = 20, padding = 40 } = gridConfig;
  const cells = buildGridCells(gridConfig);
  const contentWidth = CANVAS_WIDTH - padding * 2 - gap * (cols - 1);
  const contentHeight = CANVAS_HEIGHT - padding * 2 - gap * (rows - 1);
  const cellWidth = contentWidth / cols;
  const cellHeight = contentHeight / rows;

  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i];
    const source = images[cell.slot];
    if (!source) {
      continue;
    }

    try {
      const img = await loadCanvasImage(canvas, source);
      const x = padding + cell.col * (cellWidth + gap);
      const y = padding + cell.row * (cellHeight + gap);
      const width = cellWidth * cell.colSpan + gap * (cell.colSpan - 1);
      const height = cellHeight * cell.rowSpan + gap * (cell.rowSpan - 1);
      const crop = calculateAspectFill(img.width, img.height, width, height);
      const slotTransform = transform[cell.slot] || {};
      const scale = slotTransform.scale || 1;
      const rotate = slotTransform.rotate || 0;

      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, width, height);
      ctx.clip();
      ctx.translate(x + width / 2, y + height / 2);
      if (rotate !== 0) {
        ctx.rotate((rotate * Math.PI) / 180);
      }
      if (scale !== 1) {
        ctx.scale(scale, scale);
      }
      ctx.drawImage(
        img,
        crop.x - width / 2,
        crop.y - height / 2,
        crop.width,
        crop.height
      );
      ctx.restore();
    } catch (err) {
      console.warn('draw image failed', err);
    }
  }
}

async function renderPhotoWall(options) {
  const { background, images = [], gridConfig = {}, transform = {}, onProgress } = options;
  if (onProgress) onProgress(10);

  const { canvas, ctx } = createOffscreenCanvas();
  if (onProgress) onProgress(30);

  await drawBackground(canvas, ctx, background);
  if (onProgress) onProgress(55);

  await drawGridImages(canvas, ctx, images, gridConfig, transform);
  if (onProgress) onProgress(85);

  return canvas;
}

function exportCanvasImage(canvas, options = {}) {
  const { quality = 0.92, format = 'jpg' } = options;
  const dpr = getDevicePixelRatio();
  return new Promise((resolve, reject) => {
    wx.canvasToTempFilePath({
      canvas,
      // 离屏画布实际像素尺寸是 logicalSize * dpr，这里必须按真实像素导出，
      // 否则会只截取左上角区域，导致看起来像“放大裁切”。
      width: CANVAS_WIDTH * dpr,
      height: CANVAS_HEIGHT * dpr,
      destWidth: CANVAS_WIDTH,
      destHeight: CANVAS_HEIGHT,
      fileType: format,
      quality,
      success: (res) => resolve(res.tempFilePath),
      fail: reject,
    });
  });
}

async function compositePhotoWall(options) {
  const canvas = await renderPhotoWall(options);
  return exportCanvasImage(canvas, options.exportOptions || {});
}

module.exports = {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  compositePhotoWall,
  renderPhotoWall,
  exportCanvasImage,
  calculateAspectFill,
  getDevicePixelRatio,
};
