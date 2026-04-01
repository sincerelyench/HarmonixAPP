// custom-tab-bar/index.ts
//
// Custom tab bar component.
// Tab structure (mutually exclusive based on hasHeartbeat):
//   hasHeartbeat = false → AI | 合拍 | 我的
//   hasHeartbeat = true  → AI | 心动 | 我的
//
// The component reads hasHeartbeat from globalData on every page show,
// and receives the selected index from the page via selectTab().

import { store } from '../store/store'

interface TabDef {
  text: string
  page: string
  icon: string        // emoji or icon key
  iconActive: string
}

const TABS_NO_HEARTBEAT: TabDef[] = [
  { text: 'AI',   page: 'pages/discover/discover',  icon: '🤖', iconActive: '🤖' },
  { text: '合拍', page: 'pages/matches/matches',    icon: '💜', iconActive: '💜' },
  { text: '我的', page: 'pages/profile/profile',    icon: '👤', iconActive: '👤' },
]

const TABS_WITH_HEARTBEAT: TabDef[] = [
  { text: 'AI',   page: 'pages/discover/discover',  icon: '🤖', iconActive: '🤖' },
  { text: '心动', page: 'pages/chat/chat',           icon: '❤️', iconActive: '❤️' },
  { text: '我的', page: 'pages/profile/profile',    icon: '👤', iconActive: '👤' },
]

Component({
  data: {
    selected: 0,
    tabs: TABS_NO_HEARTBEAT as TabDef[],
    hasHeartbeat: false,
    matchCount: 0,
  },

  lifetimes: {
    attached() {
      this._syncState()
    },
  },

  methods: {
    _syncState() {
      const hasHeartbeat = store.get('hasHeartbeat')
      const tabs = hasHeartbeat ? TABS_WITH_HEARTBEAT : TABS_NO_HEARTBEAT
      this.setData({ hasHeartbeat, tabs })
    },

    /** Called by pages on their onShow to set the active tab index. */
    init(index: number) {
      this._syncState()
      this.setData({ selected: index })
    },

    onTabTap(e: WechatMiniprogram.TouchEvent) {
      const index = e.currentTarget.dataset['index'] as number
      const tab = this.data.tabs[index]
      if (!tab) return

      if (index === this.data.selected) return

      // Switch page
      wx.switchTab({ url: `/${tab.page}` })
    },
  },
})
