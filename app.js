App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 及以上基础库以启用云开发。');
      return;
    }

    wx.cloud.init({
      // 使用当前微信开发者工具中选中的云环境，避免写死环境导致连错库
      env: wx.cloud.DYNAMIC_CURRENT_ENV,
      traceUser: true,
    });
  },
});
