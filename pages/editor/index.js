const db = wx.cloud.database();
const { compositePhotoWall } = require('../../utils/canvasRenderer');
const { uploadImage } = require('../../utils/cloudUpload');
const { TEMPLATE_PRESETS, BACKGROUND_PRESETS } = require('../../utils/templates');

function createEmptySlots(count) {
  return Array.from({ length: count }, (_, id) => ({ id, path: '' }));
}

function chooseImage() {
  return new Promise((resolve, reject) => {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => resolve(res.tempFiles[0].tempFilePath),
      fail: reject,
    });
  });
}

function compressImage(filePath) {
  return new Promise((resolve) => {
    wx.compressImage({
      src: filePath,
      quality: 80,
      success: (res) => resolve(res.tempFilePath),
      fail: () => resolve(filePath),
    });
  });
}

function saveImageToAlbum(filePath) {
  return new Promise((resolve, reject) => {
    wx.saveImageToPhotosAlbum({
      filePath,
      success: resolve,
      fail: reject,
    });
  });
}

function formatTime(ts) {
  const date = new Date(ts);
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  const hh = `${date.getHours()}`.padStart(2, '0');
  const mm = `${date.getMinutes()}`.padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function buildDefaultWorkName(templateName) {
  return `${templateName} ${formatTime(Date.now())}`;
}

Page({
  data: {
    templates: TEMPLATE_PRESETS,
    selectedTemplateId: TEMPLATE_PRESETS[0].id,
    backgrounds: BACKGROUND_PRESETS,
    selectedBackgroundId: BACKGROUND_PRESETS[0].id,
    selectedBackgroundValue: BACKGROUND_PRESETS[0].value,
    imageSlots: createEmptySlots(TEMPLATE_PRESETS[0].slotCount),
    exporting: false,
    resultImage: '',
    workName: '',
    defaultWorkName: '',
    savingWork: false,
    savingAlbum: false,
  },

  getSelectedTemplate() {
    return this.data.templates.find((item) => item.id === this.data.selectedTemplateId);
  },

  getSelectedBackground() {
    return this.data.backgrounds.find((item) => item.id === this.data.selectedBackgroundId);
  },

  onSelectTemplate(e) {
    const { id } = e.currentTarget.dataset;
    const template = this.data.templates.find((item) => item.id === id);
    if (!template || template.disabled) {
      return;
    }
    this.setData({
      selectedTemplateId: id,
      imageSlots: createEmptySlots(template.slotCount),
    });
  },

  onSelectBackground(e) {
    const { id } = e.currentTarget.dataset;
    const background = this.data.backgrounds.find((item) => item.id === id);
    if (!background) {
      return;
    }
    this.setData({
      selectedBackgroundId: id,
      selectedBackgroundValue: background.value,
    });
  },

  async onChooseImage(e) {
    const { index } = e.currentTarget.dataset;
    try {
      const rawPath = await chooseImage();
      const compressed = await compressImage(rawPath);
      const imageSlots = [...this.data.imageSlots];
      imageSlots[index] = {
        ...imageSlots[index],
        path: compressed,
      };
      this.setData({ imageSlots });
    } catch (err) {
      if (err && err.errMsg && err.errMsg.includes('cancel')) {
        return;
      }
      wx.showToast({
        title: '选择图片失败',
        icon: 'none',
      });
    }
  },

  onRemoveImage(e) {
    const { index } = e.currentTarget.dataset;
    const imageSlots = [...this.data.imageSlots];
    imageSlots[index] = {
      ...imageSlots[index],
      path: '',
    };
    this.setData({ imageSlots });
  },

  onPreviewImage(e) {
    const { url } = e.currentTarget.dataset;
    if (!url) {
      return;
    }
    wx.previewImage({
      current: url,
      urls: this.data.imageSlots.map((slot) => slot.path).filter(Boolean),
    });
  },

  onWorkNameInput(e) {
    this.setData({
      workName: e.detail.value,
    });
  },

  async onGenerate() {
    const template = this.getSelectedTemplate();
    if (!template || template.type !== 'grid') {
      wx.showToast({
        title: '该模板暂不可用',
        icon: 'none',
      });
      return;
    }

    const sources = this.data.imageSlots.map((slot) => slot.path);
    const hasAnyImage = sources.some(Boolean);
    if (!hasAnyImage) {
      wx.showToast({
        title: '请先添加至少一张照片',
        icon: 'none',
      });
      return;
    }

    this.setData({ exporting: true });
    wx.showLoading({ title: '正在生成 0%' });

    try {
      const resultPath = await compositePhotoWall({
        background: this.data.selectedBackgroundValue,
        images: sources,
        gridConfig: template.gridConfig,
        transform: {},
        onProgress: (p) => {
          wx.showLoading({ title: `正在生成 ${p}%` });
        },
      });

      wx.hideLoading();
      const defaultWorkName = buildDefaultWorkName(template.name);
      this.setData({
        resultImage: resultPath,
        defaultWorkName,
        workName: defaultWorkName,
      });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({
        title: '生成失败',
        icon: 'none',
      });
      console.error('composite failed', err);
    } finally {
      this.setData({ exporting: false });
    }
  },

  onCloseResult() {
    this.setData({
      resultImage: '',
      workName: '',
      defaultWorkName: '',
    });
  },

  async onSaveToAlbum() {
    if (!this.data.resultImage || this.data.savingAlbum) {
      return;
    }
    this.setData({ savingAlbum: true });

    try {
      await saveImageToAlbum(this.data.resultImage);
      wx.showToast({
        title: '已保存到相册',
        icon: 'success',
      });
    } catch (err) {
      if (err.errMsg && (err.errMsg.includes('auth deny') || err.errMsg.includes('authorize'))) {
        wx.showModal({
          title: '需要相册权限',
          content: '请在设置中授权保存到相册。',
          confirmText: '去设置',
          success: (res) => {
            if (res.confirm) {
              wx.openSetting();
            }
          },
        });
      } else {
        wx.showToast({
          title: '保存失败',
          icon: 'none',
        });
      }
    } finally {
      this.setData({ savingAlbum: false });
    }
  },

  async onSaveWork() {
    if (!this.data.resultImage || this.data.savingWork) {
      return;
    }

    this.setData({ savingWork: true });
    wx.showLoading({ title: '正在保存作品' });

    try {
      const fileID = await uploadImage(this.data.resultImage, (progress) => {
        wx.showLoading({ title: `正在上传 ${progress}%` });
      });

      const createdAt = Date.now();
      const finalName = (this.data.workName || '').trim() || this.data.defaultWorkName;
      await db.collection('works').add({
        data: {
          name: finalName,
          imageFileId: fileID,
          createdAt,
          templateId: this.data.selectedTemplateId,
          backgroundId: this.data.selectedBackgroundId,
        },
      });

      wx.hideLoading();
      wx.showToast({
        title: '作品已保存',
        icon: 'success',
      });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({
        title: '作品保存失败',
        icon: 'none',
      });
      console.error('save work failed', err);
    } finally {
      this.setData({ savingWork: false });
    }
  },
});
