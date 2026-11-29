# Portrait tabs implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Reorganize /portret into a compact overview, report library and Lila history.

**Architecture:** Keep authentication, database reads and personalized overview on the server. Add a small client tab shell with URL state and client history lists with filters and six-item pagination. All styles are scoped to the authenticated portrait.

**Tech Stack:** Existing Next.js 16, React, TypeScript, CSS, Vitest and Playwright. No dependencies added.

**Spec:** ../specs/2026-11-29-portrait-tabs-design.md (approved in chat on 29 November 2026).

## Global constraints

- Preserve the dark palette, gold accents and local fonts.
- Preserve all records and existing result links; no database or API changes.
- Work in a fresh branch from origin/master; deliver a PR, do not merge.
- At 375 px: no page overflow, minimum 14 px text and 44 px touch targets.
- Keep keyboard focus visible and respect reduced-motion preferences.

## Review focus

- Repeated report titles must remain separate records with separate links.
- Missing birth data must leave a visible way to save the date and calculate results.
- Invalid URL tabs and browser back/forward must restore a usable panel.
- Long intentions, city names and report titles must wrap on mobile.
- Filter changes must reset pagination and expose an empty-filter recovery action.

### Task 1: Tabs and history behavior

Files: create `apps/web/src/app/portret/portrait-history.ts`, its `.test.ts`, `PortraitTabs.tsx`, `PortraitHistory.tsx` and its `.test.tsx`.

- [x] Test tab parsing, stable active-first game ordering, report filtering and six-item windows; verify red.
- [x] Implement pure helpers and client components. Tabs use the URL and keyboard arrows/Home/End; histories show consistent records and explicit empty states.
- [x] Verify focused tests pass, including repeated purchases and empty filters.

### Task 2: Personal overview and responsive layout

Files: modify `apps/web/src/app/portret/page.tsx`; create `PortraitOverview.tsx`, `portrait.css`. Leave existing `PortraitNatal` intact for its other consumers/tests.

- [x] Move server-rendered personal results and other practices into `PortraitOverview`.
- [x] Put birth editing and account actions in native disclosure controls above tabs. Do not change existing action labels or destinations.
- [x] Use common visual treatment for both personal results. Remove the old sidebar and natal-only report styling from the new view through new scoped classes.
- [x] Verify mobile and desktop visually using fictional local data. Exercise URL/back/keyboard, filter reset, pagination, save-date and settings actions.

### Task 3: Delivery

- [x] Run `pnpm typecheck`, `pnpm test`, the Impeccable detector and `git diff --check`.
- [x] Review the complete diff against the spec and fix material issues.
- [ ] Commit, push the feature branch, create a PR with validation evidence. Do not merge or claim production deployment.

## Execution decisions

Inline execution uses the existing checkout and an isolated feature branch, retaining installed dependencies and local test services. Existing E2E files are read-only under AGENTS.md; verify the new interaction flow with a temporary Playwright script outside `e2e/`.

Ruling: Label the existing `paidAt` value as «Покупка от», since it records payment and is not the report generation timestamp. This also distinguishes same-date purchases while a report is still preparing.

Ruling: Prepare a draft PR with full disclosure of two unrelated lunar-page test failures, rather than expanding this account redesign into changes to the lunar section. No merge or deployment is performed.
