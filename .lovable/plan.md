

# Plan: Block Search Engine Crawling

## What's Changing

Update `public/robots.txt` to disallow all crawlers, and add a `noindex` meta tag to `index.html` so search engines won't index the site.

**No existing functionality will be changed.**

## Files to Edit

| File | Change |
|------|--------|
| `public/robots.txt` | Replace all `Allow` with `Disallow: /` for all user agents |
| `index.html` | Add `<meta name="robots" content="noindex, nofollow">` in `<head>` |

