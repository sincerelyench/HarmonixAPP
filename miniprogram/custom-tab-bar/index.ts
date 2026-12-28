// custom-tab-bar/index.ts
//
// 专属AI | 合拍 | 心动 | 我的
// 合拍 hides while an active heartbeat exists.
// Both matches + chat stay in app.json tabBar.list so switchTab works.

import { store } from '../store/store'

interface TabDef {
  text: string
  page: string
  icon: string
  iconActive: string
  hidden?: boolean
}

const TAB_AI: TabDef = {
  text: '专属AI',
  page: 'pages/discover/discover',
  icon: '✧',
  iconActive: '✧',
}
const TAB_MATCH: TabDef = {
  text: '合拍',
  page: 'pages/matches/matches',
  icon: '🔍',
  iconActive: '🔍',
}
const TAB_HEART: TabDef = {
  text: '心动',
  page: 'pages/chat/chat',
  icon: '💬',
  iconActive: '💬',
}
const TAB_PROFILE: TabDef = {
  text: '我的',
  page: 'pages/profile/profile',
  icon: '👤',
  iconActive: '👤',
}

const ALL_TABS: TabDef[] = [TAB_AI, TAB_MATCH, TAB_HEART, TAB_PROFILE]

function tabsFor(hasHeartbeat: boolean): TabDef[] {
  return ALL_TABS.map((tab) =>
    tab.page === TAB_MATCH.page ? { ...tab, hidden: hasHeartbeat } : { ...tab },
  )
}

Component({
  data: {
    selected: 0,
    tabs: ALL_TABS as TabDef[],
    hasHeartbeat: false,
    matchCount: 0,
  },

  lifetimes: {
    attached() {
      const hasHeartbeat = store.get('hasHeartbeat')
      this.setData({ hasHeartbeat, tabs: tabsFor(hasHeartbeat) })
    },
  },

  methods: {
    /** Index: 0=AI, 1=合拍, 2=心动, 3=我的 */
    init(index: number) {
      const hasHeartbeat = store.get('hasHeartbeat')
      this.setData({
        selected: index,
        hasHeartbeat,
        tabs: tabsFor(hasHeartbeat),
      })
    },

    setHeartbeat(hasHeartbeat: boolean) {
      store.set('hasHeartbeat', hasHeartbeat)
      this.setData({ hasHeartbeat, tabs: tabsFor(hasHeartbeat) })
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
