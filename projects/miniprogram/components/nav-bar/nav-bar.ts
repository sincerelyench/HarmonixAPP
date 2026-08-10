Component({
  properties: {
    title: { type: String, value: '' },
    showBack: { type: Boolean, value: false },
  },
  data: {
    statusBarHeight: 44,
    navContentHeight: 44,
  },
  lifetimes: {
    attached() {
      try {
        const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
        const statusBarHeight = info.statusBarHeight || 44
        let navContentHeight = 44
        try {
          const menu = wx.getMenuButtonBoundingClientRect()
          if (menu && menu.height) {
            // Align with WeChat capsule vertically
            navContentHeight = (menu.top - statusBarHeight) * 2 + menu.height
          }
        } catch {
          // keep default
        }
        this.setData({ statusBarHeight, navContentHeight })
      } catch {
        // keep defaults
      }
    },
  },
  methods: {
    onBack() {
      const pages = getCurrentPages()
      if (pages.length > 1) {
        wx.navigateBack({ delta: 1 })
        return
      }
      wx.switchTab({ url: '/pages/ai/ai' })
    },
  },
})
