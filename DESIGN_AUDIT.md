# Runa UI Design Audit

Inventory completed before renderer changes. Use this checklist during visual verification; Electron and persistence paths are included to guard against accidental scope drift.

## Routes and screens

- [x] `/` â€” Home dashboard: greeting/date and today's status, summary counts, today's schedule and upcoming-week lists with Calendar links, recent notes with Journal link, Talk to Runa link, Tasks quick action link, quote panel and quote refresh.
- [x] `/calendar` â€” Month calendar, event count, previous/next/today navigation, date selection/filter, event count badges, multi-day event display, upcoming list, delete event, Add Event modal.
- [x] `/journal` â€” Journal collection list, journal selection and delete confirmation; note list, search, note selection and create note; note editor, title editing, content editing/autosave behavior, delete note; checklist creation, title editing, item add/edit/toggle/delete, checklist deletion; new journal and new note modals; confirmation modal.
- [x] `/chat` â€” Conversation list grouped by date and selection; create, title update, delete conversations; message history; new-chat/empty-chat views and suggestion buttons; message composer and keyboard send behavior; assistant responses via Groq; calendar context/actions; assistant expression metadata, Runa expression image, and image-error fallback; loading and error responses.
- [x] `/settings` â€” No active route. A Settings nav item/route is commented out; preserve its current status.
- [x] `Task` â€” `src/pages/Task.tsx` exists but is not routed; preserve the file and current route behavior.
- [x] Unknown routes â€” Router currently has no explicit not-found route.

## Shared shell and components

- [x] `AppLayout` â€” Full-height shell, sidebar, main content scrolling.
- [x] `Sidebar` â€” Runa mark/brand; Home, Chat, Journal, Calendar navigation; active route state; light/dark theme toggle using `useTheme`.
- [x] Theme hook â€” Persists theme preference and updates document theme attribute; preserve toggle behavior.
- [x] Calendar `AddEventModal` â€” Open/close, Escape key, backdrop click, submit validation, title/details, start/end date, set-today controls, color selection, cancel/add, submitting/disabled state and error state.
- [x] Calendar `AddEvent` â€” Separate exported event form component (not currently used by Calendar route); preserve it and its Save Event behavior.
- [x] Journal child components â€” JournalList, NoteList, NoteEditor/checklist editor, modal, confirm modal; preserve all child callbacks and selection behavior.
- [x] Chat presentation â€” chat list rows, delete affordance, empty/new-chat state, message list, role distinction, assistant loading indicator, composer/send control, expression asset rendering.

## Interactions and states

- [x] Calendar data load/error logging, month navigation, Today, day selection, filter clear, add and delete event, no-event states.
- [x] Journal loading and empty states; note search; all CRUD flows; delete confirmations; immediate editor state updates; checklist item completion and editing.
- [x] Chat loading, chat create/select/rename/delete, message send (Enter/keyboard behavior), assistant response/error paths, calendar tool/action path, no-chat/no-message states.
- [x] Home loading state, quote network/cache/fallback states, quote refresh disabled/loading state, empty schedule/upcoming/notes states, links to feature screens.
- [x] Shared hover, focus, active, selected, disabled and text-overflow states; keyboard access and existing keyboard handlers.
- [x] Preserve app viewport behavior and scrolling; no custom title bar or `-webkit-app-region` drag region is present in the renderer inventory.

## Architecture and protected files

- [x] React uses `HashRouter`; active routes are declared in `src/App.tsx`.
- [x] Renderer calls `window.RunaAPI`; preload and IPC bridge to Electron main process.
- [x] SQLite persistence includes events, journals, notes, checklists/items, chats and messages.
- [x] Do not change `electron/main.js`, `electron/preload.js`, `electron/ipc/**`, or `electron/database/**`, nor renderer business logic, API payloads, or state/function signatures.
- [x] Local fonts and lucide-react icons are already installed; no network assets are needed.

## Final verification checklist

- [x] Compare the changed-file list to protected Electron paths; confirm no protected paths changed.
- [x] Ran the TypeScript check, ESLint and production build. No test script is present; results are recorded below.
- [ ] Visually inspect each routed screen and its major empty/loading/modal states. Electron started, but desktop interaction/inspection is unavailable in this session.
- [ ] Manually exercise event, journal, note, checklist, chat and message persistence flows. Persistence was not modified or exercised.
- [x] Review `git diff --stat` and ensure all audit items remain represented.

### Verification results

- Renderer source review confirms the listed routes, controls, state branches and handler references remain present after the styling changes.
- `npm run build` passes.
- `npx tsc -p tsconfig.app.json --noEmit` reports existing renderer errors, including missing `Window.RunaAPI` typing, unused imports/variables, and existing hook/type issues.
- `npx eslint src` reports existing lint errors across the renderer (42 errors, 2 warnings); no business logic was changed to address them.
- Electron initialized SQLite when launched with GPU acceleration disabled. This environment has no desktop interaction tool, so visual and persistence walkthroughs could not be completed.
- `git diff --check` passes. Changed paths are renderer styling/presentation plus this audit; no Electron main/preload/IPC/database files changed.
