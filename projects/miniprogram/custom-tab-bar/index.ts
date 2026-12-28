// custom-tab-bar — 专属AI | 合拍 | 心动 | 我的
// 合拍 is hidden while a heartbeat (mutual crush) is active.
// Both match + crush pages stay in app.json tabBar.list for switchTab.

interface TabDef {
  text: string
  page: string
  icon: string
  hidden?: boolean
}

const TAB_AI: TabDef = { text: '专属AI', page: 'pages/ai/ai', icon: '✧' }
const TAB_MATCH: TabDef = { text: '合拍', page: 'pages/match/match', icon: '♡' }
const TAB_CRUSH: TabDef = { text: '心动', page: 'pages/crush/crush', icon: '💬' }
const TAB_PROFILE: TabDef = { text: '我的', page: 'pages/profile/profile', icon: '👤' }

const ALL_TABS: TabDef[] = [TAB_AI, TAB_MATCH, TAB_CRUSH, TAB_PROFILE]

Component({
  data: {
    selected: 0,
    hasMutualContact: false,
    tabs: ALL_TABS,
  },
  methods: {
    /** Index: 0=AI, 1=合拍, 2=心动, 3=我的. Does not restore a hidden 合拍 tab. */
    init(index: number) {
      this.setData({ selected: index })
    },

    setContactReady(hasMutualContact: boolean) {
      const tabs = ALL_TABS.map((tab) =>
        tab.page === TAB_MATCH.page ? { ...tab, hidden: hasMutualContact } : { ...tab },
      )
      this.setData({ hasMutualContact, tabs })
    },

    onTabTap(e: WechatMiniprogram.TouchEvent) {
      const index = Number(e.currentTarget.dataset['index'])
      const tab = this.data.tabs[index]
      if (!tab || index === this.data.selected) return
      wx.switchTab({ url: `/${tab.page}` })
    },
  },
})
