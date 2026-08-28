// Sync hasMutualContact for badges / empty-state; tab bar always shows 合拍+心动.
import { fetchCrushes } from '../api/match'
import { store } from '../store/store'

type TabBarLike = {
  init?: (i: number) => void
  setContactReady?: (ready: boolean) => void
}

function getPageTabBar(page: WechatMiniprogram.Page.Instance<Record<string, unknown>, Record<string, unknown>>): TabBarLike | null {
  const getter = (page as { getTabBar?: () => TabBarLike }).getTabBar
  return typeof getter === 'function' ? getter.call(page) : null
}

export function applyContactTab(
  page: WechatMiniprogram.Page.Instance<Record<string, unknown>, Record<string, unknown>>,
  hasMutualContact: boolean,
  logicalIndex?: number,
) {
  store.set('hasMutualContact', hasMutualContact)
  const tabBar = getPageTabBar(page)
  tabBar?.setContactReady?.(hasMutualContact)
  if (typeof logicalIndex === 'number') {
    tabBar?.init?.(logicalIndex)
  }
}

/** Refresh from API; returns whether user has a mutual crush. */
export async function refreshContactTab(
  page: WechatMiniprogram.Page.Instance<Record<string, unknown>, Record<string, unknown>>,
  logicalIndex?: number,
): Promise<boolean> {
  const user = store.get('user')
  if (!user) {
    applyContactTab(page, false, logicalIndex)
    return false
  }
  try {
    const res = await fetchCrushes(user.id)
    const hasMutual = (res.crushes || []).some((c) => c.status === 'mutual')
    applyContactTab(page, hasMutual, logicalIndex)
    return hasMutual
  } catch {
    // Keep last known state on network failure
    const cached = store.get('hasMutualContact')
    applyContactTab(page, cached, logicalIndex)
    return cached
  }
}
