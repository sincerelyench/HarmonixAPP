# Ideal-portrait compare sample photos

Bundled Unsplash stock JPEGs for「理想对象（画像）」A/B compare (appearance / body).

## License

[Unsplash License](https://unsplash.com/license) — free to use commercially; no permission needed; attribution appreciated but not required by Unsplash. Photos are **sample preference anchors**, not real product users or candidates.

## Layout

```
ideal-portrait/{female|male}/{appearance|body}/{a|b}.jpg
```

Viewer gender → opposite sample set:
- male / 男 → `female/…`
- female / 女 → `male/…`
- unknown → `female/…` default (documented stub; UI still works)

## Sources (Unsplash photo IDs)

| Path | Unsplash |
|------|----------|
| female/appearance/a | photo-1494790108377-be9c29b29330 |
| female/appearance/b | photo-1534528741775-53994a69daeb |
| female/body/a | photo-1529626455594-4ff0802cfb7e |
| female/body/b | photo-1518310383802-640c2de311b2 |
| male/appearance/a | photo-1507003211169-0a1dd7228f2d |
| male/appearance/b | photo-1500648767791-00dcc994a43e |
| male/body/a | photo-1506794778202-cad84cf45f1d |
| male/body/b | photo-1568602471122-7832951cc4c5 |

Copied to `projects/spa/public/ideal-portrait/` for SPA static hosting. When product has COS/MinIO catalog, replace files or point `photoSrc` at CDN; keep this folder as local fallback stub.
