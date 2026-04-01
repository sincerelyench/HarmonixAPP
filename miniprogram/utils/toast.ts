// utils/toast.ts — wx.showToast / wx.showModal wrappers

/** Show a brief toast (icon: none so full message is visible) */
export function showToast(message: string, duration = 2000) {
  wx.showToast({
    title: message,
    icon: 'none',
    duration,
  })
}

/** Show an error toast */
export function showError(message: string) {
  wx.showToast({
    title: message,
    icon: 'none',
    duration: 3000,
  })
}

/** Show a success toast */
export function showSuccess(message: string) {
  wx.showToast({
    title: message,
    icon: 'success',
    duration: 2000,
  })
}

/** Show a loading indicator that must be manually hidden */
export function showLoading(title = '加载中...') {
  wx.showLoading({ title, mask: true })
}

export function hideLoading() {
  wx.hideLoading()
}

/** Modal confirm dialog */
export function showConfirm(
  content: string,
  title = '提示'
): Promise<boolean> {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content,
      success: (res) => resolve(res.confirm),
      fail: () => resolve(false),
    })
  })
}
