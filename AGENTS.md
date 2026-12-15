<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
## SiteTrack UI rules (read before any UI change)

These apply to every screen, pop-up and new element. Check them before you finish.

### Spacing
- Every box gets inner padding: cards, panels, pop-ups and list blocks use 12–16px. Text must never touch a border.
- Every element gets space from its neighbours: 8px between related items, 12px between blocks, 16–24px between sections. Never leave buttons, labels or inputs stacked with 0 gap.
- Buttons in a row get `gap: 8px` (use flex + gap, not margins), and wrap on small screens.
- New CSS goes at the end of `app/style.css`, scoped under `main:has(.field-bar) .content` when it must beat the existing form/button rules.

### Mobile first (test at 320px, 360px and 390px wide)
- Nothing may go past the screen edge. Use `min-width: 0` on flex/grid children, `flex-wrap: wrap` on rows, `overflow-wrap: anywhere` on long text, and no fixed widths wider than the screen.
- Inputs, selects and textareas use 16px text on phones, or iPhone Safari zooms the page.
- Tap targets are at least 44px tall on phones.
- Pop-ups use `width: min(420px, calc(100vw - 32px))` and scroll inside if tall.

### Dates
- Show dates as short weekday + month + day with no year, e.g. "Fri, Dec 4". Use `formatSiteDay()` from `lib/site.mjs`.
- Never show a raw `<input type="date">`; use the `DateInput` component in `app/page.js`, which shows the short date.
- Anywhere a supervisor picks a work date, offer the `QuickDates` chips (Today, Tomorrow, next days) plus `DateInput`.

### Check before finishing
- Run `npm test`.
- Open the changed screens at 390px wide, take a screenshot and look for missing padding and anything cut off.
- **AI agents assigning work:** follow `lib/agent-rules.mjs` (shown at /agent-rules). Keep those rules in step when categories or assigning behaviour change.
- **Guide for AI agents:** `lib/agent-guide.mjs` (shown at /agent-guide) explains every feature. Update it in the same change whenever a feature, button name or page changes.
- **Chinese translation:** screen text is translated from `lib/i18n.mjs`. When you add or change English screen text, add its Simplified Chinese there (exact text, or a pattern for text with numbers/dates/names). Mark what people type with `translate="no"`.

## Deploying
- Commit straight to `master` after `npm test` and `npm run build` pass. Vercel deploys `master` to production.
- No preview deployments: `vercel.json` turns off deploys for every other branch, because each preview made a Neon database branch and the plan allows only 10.

## Database transfer (Neon free plan: 5 GB/month)
- The whole site is one row (`finishing_site`). Never add code that downloads it repeatedly.
- Polling uses `GET /api/site?rev=N`: the server checks only the version number and answers `{unchanged:true}` when nothing changed. Keep it that way.
- Polling pauses while the screen is hidden. Saves (`POST /api/site`) return the saved site, so don't re-download after a save.
- `lib/store.mjs` keeps the last copy in memory and only reads the row when `rev` changed.
