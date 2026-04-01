// components/trait-progress-bar/trait-progress-bar.ts
Component({
  properties: {
    label: { type: String, value: '' },
    value: { type: Number, value: 0 }, // 0–1
  },
  data: {
    pct: 0,
    color: '#C4786B',
  },
  observers: {
    value(v: number) {
      const pct = Math.round(Math.max(0, Math.min(1, v)) * 100)
      // Color shifts from muted to brand based on value
      const color = v >= 0.7 ? '#8B3A3A' : '#C4786B'
      this.setData({ pct, color })
    },
  },
})
