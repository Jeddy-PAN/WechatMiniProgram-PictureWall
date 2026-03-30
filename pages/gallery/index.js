const db = wx.cloud.database();
const { getTempFileURL, deleteFiles } = require('../../utils/cloudUpload');

function saveImageToAlbum(filePath) {
  return new Promise((resolve, reject) => {
    wx.saveImageToPhotosAlbum({
      filePath,
      success: resolve,
      fail: reject,
    });
  });
}

function downloadFile(url) {
  return new Promise((resolve, reject) => {
    wx.downloadFile({
      url,
      success: (res) => {
        if (res.statusCode === 200) {
          resolve(res.tempFilePath);
          return;
        }
        reject(new Error(`download failed: ${res.statusCode}`));
      },
      fail: reject,
    });
  });
}

function pad(n) {
  return `${n}`.padStart(2, '0');
}

function formatDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

Page({
  data: {
    loading: false,
    works: [],
    renameVisible: false,
    renameId: '',
    renameName: '',
  },

  onShow() {
    this.loadWorks();
  },

  async loadWorks() {
    this.setData({ loading: true });
    try {
      const res = await db.collection('works').orderBy('createdAt', 'desc').get();
      const rawWorks = res.data || [];
      const fileIds = rawWorks.map((item) => item.imageFileId).filter(Boolean);
      const tempMap = {};

      if (fileIds.length > 0) {
        const list = await getTempFileURL(fileIds);
        list.forEach((entry) => {
          tempMap[entry.fileID] = entry.tempFileURL;
        });
      }

      const works = rawWorks.map((item) => ({
        ...item,
        imageUrl: tempMap[item.imageFileId] || '',
        displayDate: formatDate(item.createdAt),
      }));

      this.setData({ works });
    } catch (err) {
      wx.showToast({
        title: '加载作品失败',
        icon: 'none',
      });
      console.error('load works failed', err);
    } finally {
      this.setData({ loading: false });
    }
  },

  onPreviewImage(e) {
    const { url } = e.currentTarget.dataset;
    if (!url) return;
    const urls = this.data.works.map((item) => item.imageUrl).filter(Boolean);
    wx.previewImage({
      current: url,
      urls,
    });
  },

  async onSaveImage(e) {
    const { url } = e.currentTarget.dataset;
    if (!url) return;

    wx.showLoading({ title: '正在保存' });
    try {
      const localPath = url.startsWith('http') ? await downloadFile(url) : url;
      await saveImageToAlbum(localPath);
      wx.hideLoading();
      wx.showToast({
        title: '保存成功',
        icon: 'success',
      });
    } catch (err) {
      wx.hideLoading();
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
    }
  },

  onEditName(e) {
    const { id, name } = e.currentTarget.dataset;
    this.setData({
      renameVisible: true,
      renameId: id,
      renameName: name || '',
    });
  },

  onRenameInput(e) {
    this.setData({
      renameName: e.detail.value,
    });
  },

  onCancelRename() {
    this.setData({
      renameVisible: false,
      renameId: '',
      renameName: '',
    });
  },

  async onConfirmRename() {
    const id = this.data.renameId;
    if (!id) return;
    const name = (this.data.renameName || '').trim() || '未命名作品';

    wx.showLoading({ title: '正在保存名称' });
    try {
      await db.collection('works').doc(id).update({
        data: { name },
      });
      wx.hideLoading();
      wx.showToast({
        title: '名称已更新',
        icon: 'success',
      });
      this.onCancelRename();
      this.loadWorks();
    } catch (err) {
      wx.hideLoading();
      wx.showToast({
        title: '更新失败',
        icon: 'none',
      });
      console.error('rename failed', err);
    }
  },

  onDelete(e) {
    const { id, fileid } = e.currentTarget.dataset;
    wx.showModal({
      title: '删除作品',
      content: '删除后不可恢复，确认删除吗？',
      success: async (res) => {
        if (!res.confirm) return;

        wx.showLoading({ title: '正在删除' });
        try {
          await db.collection('works').doc(id).remove();
          if (fileid) {
            await deleteFiles([fileid]);
          }
          wx.hideLoading();
          wx.showToast({
            title: '已删除',
            icon: 'success',
          });
          this.loadWorks();
        } catch (err) {
          wx.hideLoading();
          wx.showToast({
            title: '删除失败',
            icon: 'none',
          });
          console.error('delete failed', err);
        }
      },
    });
  },
});
