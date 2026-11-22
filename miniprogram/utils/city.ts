export const CITY_OPTIONS = [
  '北京', '上海', '广州', '深圳', '杭州', '成都', '南京', '武汉', '西安', '重庆',
  '天津', '苏州', '长沙', '郑州', '青岛', '厦门', '合肥', '福州', '济南', '大连', '其他',
]

export const CITY_OTHER = '其他'

export function normalizeCityName(raw: string): string {
  const city = raw.trim().replace(/\s+/g, '')
  if (!city || city === CITY_OTHER) return ''
  return city.slice(0, 20)
}

let confirmedThisLaunch = false

export function isCityConfirmedThisLaunch(): boolean {
  return confirmedThisLaunch
}

export function confirmCityThisLaunch(): void {
  confirmedThisLaunch = true
}
