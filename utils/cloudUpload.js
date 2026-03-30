const cloud = wx.cloud;

function getFileName(filePath) {
  const index = filePath.lastIndexOf('.');
  const suffix = index > -1 ? filePath.slice(index) : '.jpg';
  const timestamp = Date.now();
  const random = Math.random().toString(36).slice(2, 8);
  return `picwall/${timestamp}-${random}${suffix}`;
}

function uploadImage(filePath, onProgress) {
  return new Promise((resolve, reject) => {
    const uploadTask = cloud.uploadFile({
      cloudPath: getFileName(filePath),
      filePath,
      success: (res) => resolve(res.fileID),
      fail: reject,
    });

    if (onProgress && uploadTask && uploadTask.onProgressUpdate) {
      uploadTask.onProgressUpdate((res) => onProgress(res.progress));
    }
  });
}

async function uploadImages(filePaths, onProgress) {
  const fileIDs = [];
  const total = filePaths.length;

  for (let i = 0; i < filePaths.length; i += 1) {
    const fileID = await uploadImage(filePaths[i], (progress) => {
      if (!onProgress) return;
      const overall = Math.round(((i + progress / 100) / total) * 100);
      onProgress(overall);
    });
    fileIDs.push(fileID);
  }

  return fileIDs;
}

function deleteFiles(fileList) {
  if (!Array.isArray(fileList) || fileList.length === 0) {
    return Promise.resolve(null);
  }
  return cloud.deleteFile({ fileList });
}

async function getTempFileURL(fileList) {
  if (!Array.isArray(fileList) || fileList.length === 0) {
    return [];
  }

  const result = await cloud.getTempFileURL({ fileList });
  return result.fileList.map((item) => ({
    fileID: item.fileID,
    tempFileURL: item.tempFileURL,
  }));
}

module.exports = {
  uploadImage,
  uploadImages,
  deleteFiles,
  getTempFileURL,
};
