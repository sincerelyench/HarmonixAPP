---
name: harmonix-frontend-react
description: React + TypeScript + Tailwind frontend conventions for Harmonix — mobile-first iOS/Mini Program style UI, component patterns, API client, and WeChat migration guidelines
license: MIT
compatibility: opencode
metadata:
  project: harmonix
  layer: frontend
---

## Project Context

Harmonix frontend is a React 18 + TypeScript + Vite + Tailwind CSS web application. It is intentionally designed to look and feel like a **WeChat Mini Program / iOS app**, not a desktop website. The target end-state is WeChat Mini Program; this web MVP minimizes migration cost.

## UI Design Principles

### Layout

- **Fixed 390px container** centered on screen (iPhone 14 width)
- Desktop: neutral background (`bg-gray-100`), 390px white card centered
- Full-height pages (`min-h-screen`), no horizontal scrolling
- All interactive elements must be touch-friendly (min 44px tap targets)

```tsx
// App shell wrapper
<div className="min-h-screen bg-gray-100 flex justify-center">
  <div className="w-[390px] bg-white min-h-screen relative overflow-hidden">
    {/* page content */}
  </div>
</div>
```

### Navigation

- **Bottom TabBar** with 4 items: 发现 / 匹配 / 消息 / 我的
- Use React Router `<NavLink>` for active state styling
- Page transitions: horizontal slide animation (CSS `transform: translateX`)
- No browser back button reliance — always provide in-app back arrow

### Visual Style (iOS / Mini Program)

- Rounded corners: `rounded-2xl` for cards, `rounded-full` for avatars/buttons
- Shadows: `shadow-sm` on cards, `shadow-md` for elevated sheets
- Font: `font-sans` with `font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif`
- Colors: warm rose/red primary (`rose-500`, `rose-600`), neutral grays for text
- Spacing: generous padding (`px-4 py-6`), items separated with dividers not borders
- No hover-only states — all interactivity must work on touch

### Component Naming

Prefix by type: `ChatBubble`, `MatchCard`, `TraitBadge`, `VerificationBadge`, `StreamingText`

## Directory Structure

```
frontend/src/
├── pages/
│   ├── Onboarding.tsx      # Multi-step AI-guided onboarding chat
│   ├── Profile.tsx         # User profile + verification badges
│   ├── Matches.tsx         # Match list with AI compatibility reasons
│   ├── Chat.tsx            # In-app messaging + AI suggestion panel
│   └── Decision.tsx        # Heartbeat confirmation screen
├── components/
│   ├── ChatBubble.tsx
│   ├── MatchCard.tsx
│   ├── TraitBadge.tsx
│   ├── VerificationBadge.tsx
│   ├── StreamingText.tsx   # Renders SSE token stream
│   ├── BottomTabBar.tsx
│   └── PageHeader.tsx
├── api/
│   ├── client.ts           # Base fetch wrapper
│   ├── user.ts
│   ├── match.ts
│   ├── chat.ts
│   └── decision.ts
├── store/                  # Zustand slices
├── hooks/                  # Custom React hooks
├── App.tsx
└── main.tsx
```

## TypeScript Conventions

- Always define explicit types for API request/response shapes
- Use `interface` for object shapes, `type` for unions/primitives
- No `any` — use `unknown` and narrow with type guards
- Props interfaces named `<ComponentName>Props`

```tsx
interface MatchCardProps {
  userId: number
  score: number
  reasons: string[]
  verifiedDocs: DocType[]
}
```

## API Client Pattern

```typescript
// api/client.ts — base fetch with error handling
// Use one strategy consistently: prefix all API paths with /api and let Vite proxy in dev.
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const res = await fetch(`${BASE_URL}${normalizedPath}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail ?? 'Request failed')
  }
  return res.json() as Promise<T>
}
```

- Use **React Query** (`@tanstack/react-query`) for all data fetching
- Each domain has a typed query/mutation in `api/<domain>.ts`
- Loading states: show skeleton cards, not spinners
- Errors: toast notification at bottom of screen (iOS style)

## SSE Streaming

Preferred: SSE via `EventSource`.
Fallback: if SSE is blocked by proxy/network/client policy, degrade to short-interval polling (`/chat/suggest` or dedicated `/chat/poll`).

```tsx
// StreamingText.tsx — renders token-by-token SSE stream
function StreamingText({ url }: { url: string }) {
  const [text, setText] = useState('')

  useEffect(() => {
    const es = new EventSource(url)
    es.onmessage = (e) => setText(prev => prev + e.data)
    es.onerror = () => es.close()
    return () => es.close()
  }, [url])

  return <p className="text-sm text-gray-700 leading-relaxed">{text}</p>
}
```

## State Management (Zustand)

- One store slice per domain: `useUserStore`, `useMatchStore`, `useChatStore`
- Store only UI state and cached API data
- Never put server state in Zustand — use React Query for that

## WeChat Mini Program Migration Map

When migrating, replace:

| Web (React) | Mini Program |
|---|---|
| `<div>` / `<section>` | `<view>` |
| `<span>` / `<p>` | `<text>` |
| `<img>` | `<image>` |
| `<input>` | `<input>` |
| React Router `<Link>` | `wx.navigateTo()` |
| `EventSource` (SSE) | polling or `wx.request` chunked (implementation dependent) |
| `<input type="file">` | `wx.chooseMedia()` |
| Tailwind CSS | wxss stylesheets |
| `fetch` / React Query | `wx.request` + custom cache |

Business logic in `api/` and `store/` can be reused with minimal changes.

## Vite Config

```typescript
// vite.config.ts
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
})
```

Use `VITE_API_URL` env var to point at backend.
