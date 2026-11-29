# Daily portrait implementation plan

> **For agentic workers:** Use superpowers:executing-plans for inline execution.

**Goal:** Make «Мой день» the default account tab with a consistent daily Tarot card, durable short notes and a practice calendar.

**Architecture:** Reuse the existing deck, card texts, Moscow day boundary and browser daily-card storage. Keep new diary state versioned and scoped by account in localStorage; preserve notes across days and gaps. No API, database, legal or analytics changes. Extend the existing portrait PR because the tab redesign is its prerequisite and is not merged.

**Approved direction:** User requested the proposed first version in chat. Calm personal diary; no reminders, paid gating, week-long courses or new collection system in this release.

**Storage boundary:** This first version stores diary and calendar only in the browser, explicitly described in the UI. It does not provide cross-device synchronization. This follows the current repository boundary and existing Tarot/Moon privacy model. Do not read the temporary Tarot note into the durable diary without an explicit save.

## Files

- `portret/portrait-day.ts` and `.test.ts`: validated, versioned diary records, account scoping, calendar dates and weekly practice count; honest failure on blocked or full storage.
- `portret/usePortraitDay.ts`: hydration, shared card, explicit draw/save, cross-tab refresh and Moscow midnight rollover.
- `portret/PortraitDay.tsx`, `PortraitCalendar.tsx`, `portrait-day.css`: daily ritual, card explanation, reflection editor, past-day view, calendar and return-to-today action.
- `portret/PortraitTabs.tsx`, `portrait-history.ts`, `page.tsx`: new default tab; keep existing explicit overview/report/Lila URLs.
- `portret/delete/DeleteForm.tsx`: remove this account's browser diary after successful deletion only.

## Constraints and review focus

- All 78 cards remain eligible. A previously drawn card on either Tarot or the account is reused throughout that Moscow day.
- Calendar days are Monday-first, handle February/leap years and month/year boundaries; future dates cannot be selected.
- A visit alone is not counted as practice; drawing a card or explicitly saving a nonempty note marks a day.
- Missing/corrupt/quota-blocked storage must not crash or falsely claim persistence. Retain the current draft on failure.
- Keep each account's history isolated. Notes never enter URLs, analytics, network payloads or HTML from the server.
- Returning after gaps preserves all recorded days. Display days practiced this week; no loss-of-streak prompts.
- At Moscow midnight, and on returning to a stale open tab, show a new day; do not attach yesterday's draft/card to today.
- Keep keyboard navigation, visible focus, reduced motion, >=14 px text and >=44 px controls. At 375 px no page overflow.

## Tasks

- [x] Write and run failing storage/calendar/default-tab tests; implement the helpers and verify.
- [x] Implement the daily hook, ritual and calendar; integrate the new default tab and account cleanup.
- [x] Verify repeat visits, same card on Tarot, historical notes, account isolation, midnight, failed persistence, month navigation, tab history and mobile/desktop using fictional local data.
- [x] Run typecheck and focused tests, then required full tests; compare any failures with the existing baseline.
- [x] Request independent code review, fix material findings, commit and update the existing draft PR. Do not merge or deploy.

## Verification results

- Typecheck: passed.
- Portrait and Tarot tests: 32 passed (8 files).
- Full suite: 2943 passed, 2 failed in unchanged lunar sign-link assertions in `luna-segodnya/page.test.tsx:25,80`; same failures as the previous portrait baseline.
- Browser QA: 1440, 768, 390 and 375 px, no page overflow; calendar button widths 44–49 px. Daily action fits the 390×844 first screen.
- Checked save/reload, same card on Tarot, previous month, historical notes, draft retention, URL/back/keyboard, Moscow midnight, account isolation, account deletion and quota failure. No browser errors/hydration warnings or note text in network requests.
- Independent review found two cross-tab issues; fixed and verified red→green with forced different card random values and account deletion while another diary tab stays open. Reviewer confirmed both fixes.
- Impeccable detector: no findings.

## Implementation decisions

- Birth data now lives inside «Мой портрет» rather than preceding all tabs, so the daily practice is accessible sooner.
- Public TaroDraw was updated within the permitted components scope to reuse the first shared draw and refresh at the Moscow day boundary; daily storage format and existing Tarot controls are unchanged.
- Account deletion writes an account-scoped local tombstone before clearing personal diary data so remaining open tabs cannot recreate it from a shared card.
