// custom-tab-bar/index.ts
//
// Fixed 4-tab navigation: AI | 合拍 | 心动 | 我的
// The Chat (心动) tab is always visible. When the user has no heartbeat matches,
// the chat page shows an empty-state with an AI coaching CTA instead of hiding.

interface TabDef {
  text: string
  page: string
  icon: string
  iconActive: string
}

const TABS: TabDef[] = [
  { text: 'AI',   page: 'pages/discover/discover', icon: '✧', iconActive: '✧' },
  { text: '合拍', page: 'pages/matches/matches',   icon: '🔍', iconActive: '🔍' },
  { text: '心动', page: 'pages/chat/chat',          icon: '💬', iconActive: '💬' },
  { text: '我的', page: 'pages/profile/profile',   icon: '👤', iconActive: '👤' },
]

Component({
  data: {
    selected: 0,
    tabs: TABS as TabDef[],
    hasHeartbeat: false,
    matchCount: 0,
  },

  methods: {
    /** Called by pages on their onShow to set the active tab index. */
    init(index: number) {
      this.setData({ selected: index })
    },

    onTabTap(e: WechatMiniprogram.TouchEvent) {
      const index = e.currentTarget.dataset['index'] as number
      const tab = this.data.tabs[index]
      if (!tab) return
      if (index === this.data.selected) return
      wx.switchTab({ url: `/${tab.page}` })
    },
  },
})
