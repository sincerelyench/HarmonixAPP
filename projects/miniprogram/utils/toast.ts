export function toast(title: string, icon: 'none' | 'success' | 'error' = 'none') {
  wx.showToast({ title: title.slice(0, 40), icon, duration: 2200 })
}

export const logger = {
  info(tag: string, msg: string) {
    console.log(`[ha2/${tag}] ${msg}`)
  },
  warn(tag: string, msg: string) {
    console.warn(`[ha2/${tag}] ${msg}`)
  },
  error(tag: string, msg: string) {
    console.error(`[ha2/${tag}] ${msg}`)
  },
  debug(tag: string, msg: string) {
    console.debug(`[ha2/${tag}] ${msg}`)
  },
}
