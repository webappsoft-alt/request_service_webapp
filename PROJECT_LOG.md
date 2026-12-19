# Request Service — Project Log

What this project is and every change to the website and portals. **Every change gets a line in
the [Change log](#change-log)** (newest first): what changed, why, and the files. The API has its
own log in `request-service-backend/PROJECT_LOG.md`; a feature that touches both is logged in both.

---

## 1. What the project is

A home-services marketplace plus a CRM for service businesses ("Pros"). Homeowners find a Pro, ask
for quotes, book services, sign estimates, and pay invoices. Pros run their whole business in the
pro portal, and give their technicians and subcontractors their own logins.

| App | Folder | Stack | Runs on |
|---|---|---|---|
| Website + all portals | `request_service_webapp/` | Next.js 16 (App Router), React 19, Tailwind v4, Redux Toolkit, socket.io-client | `localhost:3000` |
| API | `request-service-backend/` | Node.js, Express 5, MongoDB (Mongoose 8), socket.io, Twilio, OpenAI, Firebase (push) | `src/server.js` |
| Super admin console | `admin/` | Vite + React 19, Tailwind v4, Redux Toolkit | `localhost:5173` |

> Next.js 16 has breaking changes. Before writing Next code, read the guide in
> `request_service_webapp/node_modules/next/dist/docs/`.

## 2. Who uses what

| User | Where | Route group / prefix |
|---|---|---|
| Visitors | Public website, pro landing pages | `app/(marketing)` — `/`, `/services/*`, `/find-a-professional`, `/get-a-quote`, `/for-pros`, `/for-pros-v1` |
| Customers | Customer dashboard | `app/(customer)` — `/account/dashboard/*` |
| Pros (owner / office) | Pro portal | `app/(portal)` — `/pro/dashboard/*` |
| Technicians | Technician portal | `app/(technician)` — `/technical/*` |
| Subcontractors | Contractor portal | `app/(contractor)` — `/contractor/*` |
| Platform admins | Super admin | `admin/` (separate app) |

**Pro portal sidebar** (`lib/data/portal-nav.ts`): Dashboard, Pipeline · People: Customers, Employees,
Contractors, Vendors, Timesheets, Employee tracking, Reminders · Work: Leads, Messages, Estimate,
Jobs, Tasks, Schedules, Fixed service orders · Money: Invoices, Payments · Office: Business
Profile, Subscription, AI Receptionist, Portfolio, Service areas, Fixed services, Utilities, Reports.

## 3. Backend

Modules, layout, notification channels and API conventions: see
`request-service-backend/PROJECT_LOG.md`.

## 4. Conventions worth knowing

- **Reset / verification codes go by SMS to the phone** — never email, never in an API response.
- **Fixed services** are filed only under the Pro's own categories.
- **Redux slices** use `createAsyncThunk` with `condition` and soft loading (keep cached data on
  screen while refreshing; no full-page spinner after the first load).
- **Pro sidebar badges** come from unread notifications grouped by section
  (`modules/notification/sections.js`), pushed over the socket as `provider:inbox-counts`.
- **Customer-visible invoices** are only `sent`, `partially_paid`, `paid`, `overdue` — drafts are
  never linked or shown to the customer.
- **Dark mode** for light tints (`bg-amber-50`, `text-amber-800`, …) is handled globally by
  `app/dark-tints.css` (generated). Light mock-ups opt out with `data-light`.
- Schedule module entry points: `lib/api/crm-client.ts` (`querySchedule`, `assignSchedule`),
  `lib/api/crm-mappers.ts` (`mapScheduleEvent`), `components/portal/event-calendar.tsx`.
- Read-only database checks: a temporary script in `request-service-backend/scripts/` named
  `_*.tmp.mjs`, run once, then deleted. Atlas DNS can fail once — connect with a retry loop.

---

## Change log

Newest first. Format: **what** — why · files.

### 2026-12-19
- **Admin → Pros by State & City: every count opens its Professionals; Scrape History "Next up" (client request).**
  - admin/src/components/shared/pro-geo-breakdown.jsx: an open state shows "View all N professionals in <State> →"; every city, area, "(city)" and Other / Unregistered count is a link to /companies?geoState=…&geoCity=…&geoArea=…; the open city box has "View all N in <City> →"; the Other areas total opens all of them. City names still open their areas. The link applies the list filter matching the Count dropdown (scraped / unclaimed / site / active) and clears search / category, so the list total equals the number clicked.
  - admin/src/pages/companies.jsx: reads the geo params, shows a "Location: Florida › Tampa › Brandon" chip with Clear and "Back to Pros by State & City"; tabs keep the location; a Pro opened from it goes Back to the same filtered list (company-link.jsx optional `state`). store/api/companiesApi.js sends the params.
  - admin/src/components/shared/scrape-live-status.jsx: a running bulk run shows "≈ N searches left in <State> · Next up: A, B, C, then N more states (≈ N searches)" from the run's own saved queue (not .env).

- **Admin Pros list: no repeat request for a tab or page seen in the last 30 s** (API part in the backend log). It renders from cache; edits still refresh it. Before, every revisit refetched.
  - Files: admin/src/pages/companies.jsx.

- **Admin: Scrape History live status (client request)** (API part in the backend log).
  - New banner under the 4 summary cards and in the Run details card. While a run works it shows "Currently scraping: State → City (Category) — Updated … ago" with a green pulse; otherwise "Last stopped at: … — status". It updates from the `scrape:progress` socket event, with the listener removed on unmount. A status change reloads the list or run once (debounced).
  - The list is no longer reloaded when you come back to the tab within 30 s.
  - Fix: the run page went blank while the run was loading ("Cannot read properties of null (reading 'value')"): the socket override was read before the run and before any event.
  - ESLint clean.
  - Files: `admin/src/components/shared/scrape-live-status.jsx` (new), `admin/src/lib/realtime/scrape-progress.js` (new), `admin/src/components/shared/scrape-history.jsx`, `admin/src/pages/scrape-run-detail.jsx`.

### 2026-12-18

- **Admin console: dashboard load (query-targeting audit #2, #3)** (API part in the backend log). Same layout and figures. ESLint on the changed files: only the 3 unused-import errors `dashboard.jsx` already had.
  - Auto-refresh every 5 minutes (was 60 s); the server now keeps the overview 5 minutes, so faster polling only re-read its copy.
  - "Sync Metrics" asks the server to rebuild (`?fresh=1`) and shows that result (was a plain refetch, which would now return the cached copy).
  - The two users-list calls (`limit: 1`, customers / Pros) run only when the overview has no Pro / client counts; the overview's `kpis` counts were already shown first. Previously both always ran and loaded every user.
  - Files: `admin/src/pages/dashboard.jsx`, `admin/src/store/api/dashboardApi.js`.
- **Admin console: Phase 2 leftovers F02, F03, S04** (client request; API part, L07 and test results in the backend log). ESLint: no new findings in the changed files (the old ones in `dashboard`, `orders` and `sub-admin-detail` are unchanged).
  - **F02 Dashboard.** The "Gross Platform Volume" card shows lifetime booked volume with the real change vs last month (it showed a fixed "+18.4% growth MoM"). A new row of four tiles shows booked, collected, refunded / voided and platform revenue, each lifetime and this month. The chart is now "Monthly Volume" with Booked / Collected / Orders. The page sends the browser's time zone so months match the admin's clock. · `admin/src/pages/dashboard.jsx`, `admin/src/store/api/dashboardApi.js`
  - **F03 Jobs.** The Jobs list has a Payment column (status across all the job's invoices + amount due), the same figures as the job page; the job page's payment badge is amber for partly paid / overdue. · `admin/src/pages/{orders,order-detail}.jsx`
  - **S04 Finance tabs.** Finance tabs now include Estimates, Pro Wallets and Premium Profiles. The sub-admin editor has an "Allowed Tabs" picker on Finance & Billing (all ticked = saved as all; at least one stays ticked). Pro Wallets / Premium are hidden from the sidebar without their tab, and their pages and the invoice page check the tab. On a Pro's page the wallet card is left out without wallet access (it used to show "Could not load"), and give / end Premium needs the Premium tab. The old four-tab "Full access" list still counts as every tab. · `admin/src/lib/{permissions,navigation}.js`, `admin/src/components/auth/permission-guard.jsx`, `admin/src/App.jsx`, `admin/src/pages/sub-admin-detail.jsx`, `admin/src/components/admin-detail/company-premium-wallet.jsx`

- **Phase 3 follow-up: C03 "Matched professionals" Message link** (client request, from the end-to-end verification). The "Message" link on each Pro row of a quote request (`/account/dashboard/estimates/requests/:batchId`) opened the inbox root. It now opens that Pro's own thread: the request's `chatThreadId`, else the Pro's thread for this account is found or created with no message sent (same `openProChat` as the estimate-card button, which now takes the target and a busy key). Verified in Chrome on the test DB (Pro with a thread → its thread; Pro without → one new thread, reused on the next click; 0 messages). Typecheck clean. · `components/account/customer-quote-request-detail-view.tsx`

- **Phase 3 fixes: C01, C02, C03, C04, L36, P01 (website); H02 / H03 confirmed** (client request; API part in the backend log). Typecheck clean; lint unchanged from before.
  - **C01 Estimate sign-off matches the API.** New `lib/estimate-sign.ts`: Accept shows only for `sent` / `changes_requested`, not past `expiresAt`, Pro not on hold (previous: draft and finalized too, expiry ignored). Finalized shows "The professional is updating this estimate…", expired shows a note (request changes / decline still work). Used by the estimate page and the quote request page. · `lib/estimate-sign.ts` (new), `components/estimate/customer-estimate.tsx`, `components/portal/use-estimate-share.ts`, `components/account/customer-quote-request-detail-view.tsx`, `store/customerQuotesSlice.ts`
  - **C02 Estimate jobs: "Pay invoice", no sign-off form.** The API has no sign-off for estimate jobs (it returned 404); the completion card now links to the invoice ("Paying it closes the job"). · `components/account/customer-order-detail-view.tsx`
  - **C03 Quote "Message" opens that Pro's conversation** (`?thread=<chatThreadId>`); without a saved thread it finds or opens the Pro's thread first (no message sent). Previous: the inbox. · `components/account/customer-quote-request-detail-view.tsx`
  - **C04 Header search keeps `?q=`.** Estimates, quote requests, orders (also `?status=`), invoices and payments read `?q=` and follow it when it changes; an estimate result without a share token opens by id. · `components/portal/{global-search,portal-data-table}.tsx` (new `urlQuery` prop), `components/account/customer-{estimates,orders,invoices,payments}-dashboard-view.tsx`, `app/(customer)/account/dashboard/{orders,invoices,payments}/page.tsx` (Suspense)
  - **C05** The quote form and fixed-order dialog send a missing ZIP as `""`, not "00000". · `lib/booking/create-marketplace-quote.ts`, `components/marketplace/fixed-service-order-dialog.tsx`
  - **L36 "Finish quote request" keeps job, City and State.** The link sends the job as its name's slug plus `city` / `state`; the quote form fills City / State (unless a saved draft has its own address) and selects a live-only job by slug. · `components/marketplace/{services-directory,request-intake}.tsx`
  - **P01** Technician job page closes clock-in and field change requests on completed jobs, like the contractor page and the API. · `components/technician/views/technician-job-detail-view.tsx`

- **Phase 2 security fixes: private uploads and HTML sanitizer** (client request; API part in the backend log).
  - **S02 Private uploads.** `uploadFile` / `uploadAnyFile` take `{ visibility: "private" }`. AI room-designer photos, My Home photos and home documents now upload privately and get a signed `/api/files/…` link instead of a public storage URL. Other uploads are unchanged. · `components/api/uploadFile.ts`, `lib/api/ai-redesigner-client.ts`, `components/account/customer-home-dialogs.tsx`, `components/account/customer-history-panels.tsx`
  - **S07 Rich-text sanitizer.** New `lib/rich-text.ts` (same allowlist as the API, `sanitize-html`) cleans blog article HTML and Pro job activity/file notes before rendering; formatting, links, images and tables stay. · `lib/rich-text.ts`, `components/blog/blog-article.tsx`, `components/portal/job-file.tsx`, `package.json` / `package-lock.json` (`sanitize-html`, `@types/sanitize-html`)
  - Admin app blog preview is not sanitized yet (follow-up).
- **Labor warranty prompt on every send and draft payment** (client request; API part in the backend log). Why: if the pre-check was skipped or failed (older draft, lookup error), Send just failed with the server's 409, and payments on drafts were never asked. Now when the API answers `LABOR_WARRANTY_DECISION_REQUIRED`, the Yes/No prompt opens; after "No labor warranty applies" or a labor warranty is saved, the send or payment is retried once. Cancel shows "Invoice not sent / Payment not recorded. Choose whether a labor warranty applies first." Sent and paid invoices never see the prompt. The payment request is now silent so the payment dialog shows one error toast. `lib/api/home-entries.ts` (`withLaborDecision`), `lib/api/crm-client.ts` (`sendInvoice`, `recordInvoicePayment`), `components/portal/home-entries/before-invoice.tsx` (handler + "Save and record payment").
- **Test files removed from the repo** (client request). Deleted `test/customer-home-records.test.mjs` and `test/home-section-delta.test.mjs` and the `test:home-warranty` script in `package.json`. Still in git history (commit `abb478a`).

### 2026-12-17

- **Audit fixes, phase 1** (client request; API part in the backend log).
  - **Service job pages work again (L19).** Why: a server component passed an `onClick` to a link, so all 83 pages failed. The link is now its own client component (`components/marketplace/service-job-link.tsx`).
  - **No sample companies in the sitemap or SEO data (L20).** Sample Pros and projects are out of the sitemap, their pages are 404, and the made-up rating JSON-LD (`providerJsonLd`) is gone. Job pages and job cards no longer show sample companies. Real Pros are unchanged. Sample data is still used inside the request form and chat demo.
  - **Purchase order forms (L02)** accept quantities with up to 4 decimals and say what is wrong instead of dropping a line.
  - **Admin customer orders (L03):** every sortable column sends a key the API knows. The table now shows the real amount, schedule, category and "Refunded" (it read the wrong fields and showed $0, Unscheduled, General).
  - Files: `app/(marketing)/services/[slug]/[job]/page.tsx`, `app/(marketing)/pros/[...path]/{layout,page,profile-page,project-page}.tsx`, `components/marketplace/{service-job-card,service-job-link}.tsx`, `lib/{sitemap-entries,json-ld}.ts`, `lib/data/provider-projects.ts`, `components/portal/purchase-orders/{po-ui,po-editor-dialog,po-action-dialogs,po-from-materials-dialog}.tsx`, `admin/src/pages/customer-orders.jsx`.
- **The page behind a pop-up or dropdown no longer scrolls** (client request). Why: the smooth-scroll library (Lenis) moves the page by script, so it ignored the lock pop-ups put on the page.
  - Lenis now leaves the wheel and touch alone while anything holds the page, and stops a glide when a pop-up opens. This covers every Dialog, Sheet, Select and menu.
  - New `useScrollLock(active)` for hand-made overlays that had no lock: photo viewers (estimate, order, quote request, estimate files), blog like form, calendar right-click menus, expanded co-pilot, and the searchable, state and paginated dropdowns. Use it for any new hand-made overlay.
  - Admin console: pop-ups share one lock, so closing a confirm box over another pop-up doesn't free the page (`admin/src/lib/scroll-lock.js`, `components/ui/{sheet,image-modal}.jsx`, `components/layout/global-search-modal.jsx`).
  - Files: `lib/scroll-lock.ts` (new), `components/layout/smooth-scroll.tsx`, `components/ui/searchable-select.tsx`, `components/shared/us-state-select.tsx`, `components/portal/{paginated-entity-select,estimate-flow,event-calendar}.tsx`, `components/estimate/customer-estimate.tsx`, `components/account/customer-{order,quote-request}-detail-view.tsx`, `components/blog/blog-engagement.tsx`, `components/pro-assistant/pro-assistant.tsx`.
- **Notification settings: "Seasonal maintenance reminders" is now "Home maintenance reminders"** (client request), with a hint that it covers the customer's own reminders and the ones Pros add. File: `components/account/customer-notification-settings.tsx`.
- **Maintenance reminders are now sent (text changes).** Why: the API now sends them, so the pages should say so.
  - Notification settings: "Seasonal maintenance reminders" explains when it is sent (the "We don't send these yet" note goes away with the new API). The add-reminder window says we remind on the 1st of that month, every year.
  - Files: `components/account/customer-notification-settings.tsx`, `components/account/customer-home-dialogs.tsx`.
- **Warranties & reminders, Phase 3: added through the work (website).** Why: crews suggest them, the Pro decides, and the Pro is asked once before invoicing.
  - Technician and contractor: "Mark as complete" (jobs and fixed service orders) has an optional labor warranty / product warranty / maintenance reminder section. After a send-back, the earlier suggestions are filled in again.
  - Pro review: the suggestions can be changed, removed or added to before approving.
  - Pro: a "Warranties & reminders" card on completed jobs, completed orders and their invoices. Read only, with the reason shown, once the invoice is paid. Equipment comes from the customer's shared home list, or a typed name. Hidden when printing.
  - Prompt before "Convert to invoice" / "Send" when nothing is added yet. It can be skipped, isn't repeated for that job in the same browser session, and never blocks: if the check fails, invoicing goes on.
  - Fixed while testing: the order data mapping dropped the crew's suggestions, and the card wasn't on the job's Summary tab.
  - Files: `lib/api/home-entries.ts`, `components/portal/home-entries/{drafts-editor,entries-card,before-invoice}.tsx` (new), `app/(portal)/layout.tsx`, `components/api/ApiRoutesFile.ts`, `lib/api/{contractor-portal-client,order-crew-client}.ts`, `lib/types/provider-order.ts`, `store/{contractorPortalSlice,contractorReviewsSlice,providerOrdersSlice}.ts`, `components/contractor/complete-job-dialog.tsx`, `components/contractor/views/contractor-job-detail-view.tsx`, `components/technician/tech-job-completion.tsx`, `components/technician/views/technician-job-detail-view.tsx`, `components/portal/contractor-review-dialog.tsx`, `components/portal/orders/{order-requests-tab,order-crew}.tsx`, `components/portal/views/{record-detail-views,records-view,customer-detail-view,order-detail-page-view}.tsx`.
  - Checked in the browser as technician, contractor, Pro and customer (also at phone width); TypeScript clean. Deploy the backend first.
- **My home: labor and product warranties, and what Pros added** (client request, phase 2). New Warranties table in My home; the Warranties window on Service history shows the same table. It lists the customer's own (edit / remove), the ones a Pro added ("Added by [Pro name]", Hide only, with "Show hidden") and the single dates kept on equipment ("General"). New warranties are Labor, Product / equipment, Home warranty or Other; "Parts & labor" and "Manufacturer" stay on the ones saved with them. The equipment table lists each warranty of an item. Pro reminders show in the maintenance year with their date and can be hidden. A warranty now counts through its whole last day. The crew home panel lists labor / product warranties per item, and its "warranty until" no longer shows a day early in US time zones. Checked in a browser, desktop and 390px: no console errors. Needs the new backend. Files: `components/account/customer-warranties.tsx` (new), `components/account/{customer-my-home-view,customer-home-dialogs,customer-history-panels}.tsx`, `components/account/use-customer-home.ts`, `components/portal/crew-home-info-panel.tsx`, `lib/api/customer-portal.ts`, `components/api/ApiRoutesFile.ts`.
- **Equipment catalog: admin page and My home pickers** (client request, phase 1). Admin: Catalog & Coverage → Equipment Catalog, a table of categories; a category opens its own page with its items; add, edit, position, on / off, delete, and "Load starter list" while empty. My home: Add equipment now has Category and Item pickers from the catalog, with "Other" always offered; the name is filled in from the item and can be changed; the item's expected life is filled in when the admin set one. Equipment saved before opens as "Other" with its typed name. The crew home panel shows the category name from the API. Checked in a browser, desktop and 390px: no console errors. Files (admin): `src/pages/{equipment-catalog,equipment-category-detail}.jsx`, `src/components/equipment-catalog/{catalog-table,catalog-entry-dialog}.jsx`, `src/store/api/equipmentCatalogApi.js` (all new), `src/{App.jsx,store/store.js}`, `src/lib/{navigation,permissions,workspace-tabs}.js`. Files (webapp): `components/account/{customer-home-dialogs,customer-my-home-view}.tsx`, `components/portal/crew-home-info-panel.tsx`, `lib/api/customer-portal.ts`, `components/api/ApiRoutesFile.ts`.

### 2026-12-16

- **Admin: fuller record tables and a Login History tab on customer and Pro pages; website shares the sign-in location** (client request). Leads, Estimates, Orders, Jobs, Invoices and Reviews now have their own columns (customer or Pro, service, location, dates, amounts, payment) and a click anywhere on a row opens its detail page. Login History: where they are signed in now ("Current login" badge), a Google map, and every sign-in of the last 90 days with city, state, country, device, method, IP and sign-out time. Website: after sign-in the browser asks customers and Pros once for their location and sends it; blocking it changes nothing else. Checked in a browser: both admin pages, customer and Pro sign-in, location allowed and blocked, visitor (nothing sent). Files (admin): `src/components/admin-detail/{relation-tables (new),relation-ui}.jsx`, `src/components/support/{login-history-tab,login-map}.jsx` (new), `src/pages/{company-detail,user-detail}.jsx`, `src/store/api/supportApi.js`. Files (webapp): `components/auth/login-location.tsx` (new), `app/(portal)/layout.tsx`, `app/(marketing)/layout.tsx`, `app/(customer)/account/dashboard/layout.tsx`, `lib/api/customer-portal.ts`, `components/api/ApiRoutesFile.ts`.
- **Admin: no empty gaps on the Pro Overview and Profile & Settings tabs** (client request). Cards in a row now end at the same height whatever the Pro filled in; Activity Summary tiles fill the width; Services and Payment Methods sit side by side, and the jobs list is full width with as many columns as fit. Also fixed: Services said "No service categories selected yet" when the categories were saved as keys (`cat_plumbing`) instead of ids. Checked at 1700, 1100 and 390px with a full and an empty profile. Files (admin): `src/components/admin-detail/company-business-profile.jsx`, `src/pages/{company-detail,user-detail}.jsx`.
- **Admin: simpler Set password window and a "More" menu in the page headers** (client request). Set password has one password field with a placeholder (no "Type it again"), the sign-up rules (8+ characters, no spaces), and says which address gets the email; the owner is always emailed. Pro header: Active switch, Message, More (view on site, edit, set password, status, docs). Customer header: Message, Set password, Edit customer; below 1024px the last two move into More, and Back is the round arrow like on Pro pages. Replaces the key icon. Checked in a browser at 1400, 820 and 390px as an admin and a sub-admin: no console errors. Files (admin): `src/components/layout/header-more-menu.jsx` (new), `src/components/support/set-password-dialog.jsx`, `src/lib/account-password.js`, `src/pages/{company-detail,user-detail}.jsx`.
- **Admin: Support tab removed from customer and Pro pages, full Profile & Settings tab** (client request: support messages arrive in Contact Inquiries, so each page doesn't need its own support screen). The header has Message plus a small key button (Set password, admins and owners only). Profile & Settings now shows everything, with "Not added" for empty fields: business, owner and contact, location, status and verification, payment methods (Pro); contact, address, status, notes (customer, new tab). A Password & sign-in card there sets the password and signs out everywhere; unlock and phone verify show only when needed. The per-account Support actions table is gone; the Support Activity page keeps the full list in a box of at most 26rem that scrolls. Pro header buttons wrap on phones. Checked in a browser as an admin and two sub-admins, desktop and 390px. Files (admin): `src/components/admin-detail/settings-card.jsx` (new), `src/components/support/{account-security-card (was account-support-tab),set-password-dialog,support-history-table}.jsx`, `src/components/data-table/data-table.jsx`, `src/components/users/customer-edit-dialog.jsx`, `src/pages/{company-detail,user-detail}.jsx`, `src/store/api/supportApi.js`.
- **Admin: chat tabs and buttons follow the chat tab rights** (client request, with the backend change of the same day). The Messages tab on customer, Pro, request, estimate and order pages shows only with the Platform Conversations tab; Message / Chat with User buttons only with Direct Messages. Messages opens on an allowed tab straight away and never requests a blocked one. A sub-admin without the Direct tab gets a Support Chat menu item for their own line to support (they were sent to a tab they couldn't open). View-only staff see "You can read this conversation, but not reply." instead of a reply box on those pages. Checked in a browser as two limited sub-admins and an admin: no refused chat request, no console errors. Files (admin): `src/pages/{chats,support-chat,user-detail,company-detail,request-detail,estimate-detail,customer-order-detail,companies,UserManagement,inquiries,inquiry-detail}.jsx`, `src/components/{chat/admin-monitoring-chat-pane,support/support-tickets-panel,layout/admin-shell}.jsx`, `src/lib/workspace-tabs.js`.

- **Admin: Technician Chats follow the sub-admin's rights** (client request, with the backend change of the same day). The Technicians tab no longer loads before its right is checked, and its reply box shows only with the "create" right on Messages & Chats. The menu, pages and buttons of Tax, AI Pricing, Material Costs and AI Redesigner already followed the rights. Checked in a browser with three sub-admin types. Files (admin): `src/pages/chats.jsx`, `src/components/chat/technician-chats-panel.jsx`.

- **Admin: Support tab and Support Activity page** (client request). Customer and Pro detail pages have a **Support** tab: password, sign-in lock, phone and email state, last sign-in attempts, and the account's support history, with Set password (generate, show / hide, copy, rule checklist, reason, optional email), Unlock sign-in, Mark verified and Sign out everywhere. Set password and Mark verified show for admins / owners only. New sidebar page **Support Activity** (admins / owners) lists every support action, with a filter. Suspending a Pro needs a reason (optional for pending / inactive), and so does changing a customer's status in Edit customer. `DataTable` got a `hideSearch` option. Checked in a browser on an in-memory database: all actions, 390px width without overflow, no console errors. Needs the new backend. Files (admin): `src/components/support/{account-support-tab,set-password-dialog,reason-dialog,support-history-table}.jsx`, `src/pages/{support-activity,user-detail,company-detail}.jsx`, `src/components/users/customer-edit-dialog.jsx`, `src/components/data-table/data-table.jsx`, `src/components/auth/permission-guard.jsx`, `src/store/{store.js,api/supportApi.js}`, `src/lib/{account-password,navigation,workspace-tabs}.js`, `src/App.jsx`.

- **Header search works in the customer portal; Pro search finds pages and module words** (client request; backend entry same day). `components/portal/global-search.tsx` is now one dropdown with a config per portal: `GlobalSearch` (Pro, as before) and new `CustomerGlobalSearch`. The customer header box ("Search records…") used to only open Estimates filtered by the text on Enter. It's now the same live dropdown as the Pro one: grouped results (Quote requests, Estimates, Orders, Invoices, Payments) from `user/search`, arrow keys, Enter, Esc, Ctrl/⌘ K, and "See all" to the list page. Each result opens its record: an estimate opens by its share link, and orders, invoices and payments open their detail page. Both portals also get a **Pages** group at the top when the text names a menu page ("estimate" → Estimate / All estimates / Estimate templates, "pay" → Payments). So on Pro, "estimate" now shows the Estimate pages plus the latest estimates, where before it showed "No results". Enter with nothing picked keeps the old behavior on each side. The empty-state hint mentions status words. `tsc` and `eslint` are clean. Files: `components/portal/global-search.tsx`, `components/account/customer-shell.tsx`, `components/api/ApiRoutesFile.ts`.

- **"Continue with Google" on Customer Login and Pro Login only** (client request; backend entry same day). New `components/auth/google-sign-in-button.tsx` loads Google Identity Services once and shows our own "Continue with Google" button, with the same border, radius and focus ring as the form fields, full width and the height of Sign in (client: "use the border we use in fields"). Google's own button is laid over it, nearly invisible and scaled to cover it, so every click and keyboard press goes to Google. It sends the ID token to `auth/social/google` with `expectedRole` `customer` (`/login`) or `pro` (`/pro/login`). It is not on any sign-up page, and with no `NEXT_PUBLIC_GOOGLE_CLIENT_ID` it isn't shown. `AuthForm` (login mode) now shares one success path between password and Google sign-in (session, wrong-page safety net, toast, same redirects). While either sign-in runs, the email and password fields, the show-password eye, Sign in, Forgot password, Sign up and the Google button are all locked. Google errors use the same toast as password login, so a Pro on the customer page gets the "Pro sign-in" button. There is a loading placeholder, a "Signing in with Google…" overlay, and a short note if Google can't load. Checked on the running dev server, with auth calls held in the browser (nothing reached the API): the button renders on both pages, everything locks while signing in and unlocks after, and there's no overflow at 390px. `tsc` and `eslint` are clean. Files: `components/auth/{google-sign-in-button,auth-form,password-input}.tsx`, `components/api/ApiRoutesFile.ts`.

- **All verification code screens use 6 digits** (client request; backend entry same day). Webapp: `REGISTRATION_OTP_LENGTH` is now 6, so the code boxes, paste, auto-advance and checks on signup (Customer and Pro), forgot password, the quote / marketplace phone check, the Pro phone dialog and profile phone check all take 6 digits. All "4-digit" text now says 6-digit (forgot password, Pro signup, verify pages, phone gate and dialog, profile, claim business). The claim form takes its lengths from the API. Admin: forgot password (yup schema, 6 boxes made a little smaller so they fit on a phone, paste, arrows, copy) and the login "code sent" message. `tsc` and `eslint` are clean (only 4 old admin warnings, on lines not changed). Files: `lib/auth/pending-registration.ts`, `app/(auth)/{verify-otp,pro/verify-otp}/page.tsx`, `components/api/ApiRoutesFile.ts`, `components/auth/{auth-form,forgot-password-otp-form,provider-register-wizard}.tsx`, `components/claim-business/claim-business-actions.tsx`, `components/portal/{phone-verification-dialog,phone-verification-gate}.tsx`, `components/portal/views/profile-view.tsx`, `admin/src/pages/{forgot-password,login}.jsx`.
- **My home: "Addresses your pros have on file" shows 4, then "Show all N"** (client: the card was far too tall next to "People at this home"). The first 4 addresses show, and a small "Show all N" / "Show less" button opens the rest. Nothing changes with 4 or fewer. `tsc` and `eslint` are clean. Files: `components/account/customer-my-home-view.tsx`.
- **My home map: homes without a saved pin are geocoded** (client request: "Map not available" even for a valid saved address). Cause: the lookup used Google *autocomplete*, which can't find plus codes ("C422+752 …") or addresses with a wrong state. Now it uses the Maps JS Geocoder, with the same loader and key as the map and the address fields (`lib/google-maps.ts`). It tries the full address, then street + city, then plus code + city, then the street alone, and falls back to the Places proxy if the Geocoder can't run. Results are cached per browser tab under a new key, so old cached misses are ignored. The found pin is not written to the home record; picking the address in Edit saves it. "Map not available" now shows only when every try fails, and the reason goes to the dev console (`[My home map]`). Checked in a browser on a throwaway database with the real key: a plus-code home with state "AL" and no pin showed in Faisalabad with 0 proxy calls, and a Google pick saved lat/lng (39.733, -104.879) and showed the map on desktop and mobile. `tsc` and `eslint` are clean. Files: `components/account/{home-location-map,customer-my-home-view}.tsx`.
- **My home map: uses the pin from the Google pick; current location by default; no plus codes** (client follow-up: a home picked with "use my location" showed "Map not available"). Cause: the pick kept only the text ("C422+752, 1 1 Batala Colony", a Google plus code), then the map searched that text again and Google found nothing. Now the address block in Edit home details and the technician notes keeps the coordinates of a Google pick (typing by hand drops them), saved as `lat` / `lng` on the home, and the map uses them without any lookup; older homes are still looked up by address. An empty address there fills from the current location when the window opens (skipped quietly if location is blocked). "Use my location" everywhere now prefers a street result over a plus code. Needs the backend restart. Checked in a browser on a throwaway database: saved pin shown with 0 lookups, bad coordinates refused, empty address auto-filled. Files: `components/shared/{google-address-autocomplete,address-fields}.tsx`, `components/account/{customer-home-dialogs,customer-my-home-view,home-location-map}.tsx`, `lib/api/customer-portal.ts`.
- **My home: Google address field in "Notes for your technician"** (client request). The same address block as Edit home details (Google suggestions, city, US state, ZIP) is now at the top of the notes window as "Home address (shown on the map)", so a wrong address can be fixed from the map card. It saves to the same home address. The "Map not available" hint now says to click Edit and pick the address from the suggestions. Checked in a browser on a throwaway database: the address saves, Home details updates and the map appears. Files: `components/account/customer-home-dialogs.tsx`, `components/account/home-location-map.tsx`.
- **Customer My home: cleaner header, map of the home** (client request). Header: the type ("House") stays above the title; the size, rooms and year built move below it in place of the address, with only the filled-in parts (no stray dots). "For your technician" now starts with a Google map with a "Home" pin, above the notes; Edit is unchanged. Homes have no saved coordinates, so the address is looked up once per browser tab with the existing `/api/google-places` proxy and the same Google key (no new env variable, no backend change). No match → "Map not available" with a hint to check the address. Checked in a browser on a throwaway database (desktop 1400px, phone 390px, a home Google can not find; no console errors; Places answers faked). Files: `components/account/home-location-map.tsx` (new), `components/account/customer-my-home-view.tsx`.
- **Admin Professionals: rows per page (10, 25, 50, 75, 100)** (client request). A dropdown before the category filter; 10 by default. Changing it loads that many from the API and goes back to page 1; Previous / Next, the page count and "Showing … of …" follow it with search and filters. The API already allowed up to 100, so no backend change or restart. Checked in a browser on a throwaway database (258 Pros): 10/25/100/50 rows, search, 390px, no console errors. File: `admin/src/pages/companies.jsx`.

### 2026-12-15

- **Admin app: Scrape History on Pros by State & City** (client request). Needs the backend change of the same date. New tab (`/companies/coverage?tab=history`): a table of scrape runs with the key ending, credits, new pros, duplicates and status, a search and a state filter. Each run has its own page (`/companies/coverage/scrapes/:id`) with its states and cities.
  - Files (admin): `components/shared/scrape-history.jsx`, `pages/scrape-run-detail.jsx`, `lib/scrape-runs.js` (new); `pages/pro-coverage.jsx`, `App.jsx`, `lib/workspace-tabs.js`, `store/api/companiesApi.js`.
- **Settings: Close account at the top right of the page** (client request). It moved out of the tab: customers see it in the profile header, Pros beside "Edit profile". The last tab is now "Your data" with only the PDF (still `?tab=data`). The fields of the confirm window now have placeholders, and it no longer says that records are kept or that booked jobs are not cancelled (client: sensitive). Pros still see what happens to their open work.
  - Files: `components/account/{account-security-panels,account-settings-view}.tsx`, `components/portal/views/business-profile-detail-view.tsx`.
- **Admin app: Restore asks first** (client request). Restore on Customers, Professionals and both detail pages opens a window with the name, who deleted the account and when, and what comes back. It replaces the one-click restore in the entry below. The button only shows for deleted accounts.
  - Files (admin): `components/shared/deleted-account.jsx`, `pages/{UserManagement,user-detail,companies,company-detail}.jsx`.
- **Settings: Save at the top right, "Your data and account" in its own tab** (client request). "Save profile" now sits at the top right of the Profile tab and "Back to home" is gone. Download PDF and Close account moved out of the Profile tab into a last tab (`?tab=data`), for customers and Pros. This replaces the placement in the entry below.
  - Files: `components/account/account-settings-view.tsx`, `components/portal/views/business-profile-detail-view.tsx`.
- **Settings in tabs, paged sign-ins, data as PDF, close account with a way back; admin Deleted filter + Restore** (client request). Needs the backend change of the same date.
  - Customer Settings: Profile, Password, Preferences, Notifications, Recent sign-ins. Pro Business Profile page: Business profile, Password, Recent sign-ins. The open tab is in the address (`?tab=sign-ins`). On phones the tabs scroll sideways.
  - Recent sign-ins is a table, 10 per page, each page loaded when it is opened.
  - "Your data and account" at the end of the Profile tab: Download PDF, and Close account (says how many days there are to come back; Pros also see the 7-day hold on open work; the password field only shows when the account has one).
  - After closing the account or changing the password, the login page confirms it (`lib/signed-out-notice.ts`). The password tab used to say "You will stay signed in", which was wrong: the server ends every session, so the user is now sent to sign in.
  - Admin app: "Deleted" in the status filter of Customers and in Show on Professionals, with who deleted it, when, and until when the owner can sign in to restore. One-click Restore in the row and on the detail page. Deleted rows have no edit, status, delete or chat. Delete dialogs no longer say it can't be undone.
  - Files: `components/account/{settings-tabs,account-security-panels}.tsx`, `lib/signed-out-notice.ts` (new); `components/account/{account-settings-view,customer-account-controls}.tsx`, `components/portal/views/business-profile-detail-view.tsx`, `app/(customer)/account/dashboard/settings/page.tsx`, `lib/api/customer-portal.ts`, `lib/data/customer-nav.ts`, `store/redux-provider.tsx`. Admin: `components/shared/deleted-account.jsx` (new), `components/shared/pro-access-warnings.jsx`, `pages/{UserManagement,companies,company-detail,user-detail}.jsx`, `store/api/{usersApi,companiesApi}.js`.
- **Customer Settings > Notifications: "Tell me when…" matrix with Text / Email / App** (client request). Needs the backend change of the same date.
  - Rows: the seven client events plus Messages and Support inquiries (already there). A box changes at once and saves by itself; "Saving / Saved" sits in the header (no toast, no layout shift); a failed save goes back. Other open tabs update live. Notes say what isn't sent yet (texts, seasonal, offers) and that the reminder goes out on the morning of the visit.
  - Kept from before: whole-channel switches and the night hold-back for push (default times now 9 PM to 7 AM).
  - App off for an event also stops the website pop-up (`silent` on socket events). The bell list keeps everything.
  - Files: `components/account/customer-notification-settings.tsx` (new), `use-customer-preferences.ts`, `customer-account-controls.tsx`, `components/realtime/realtime-provider.tsx`, `components/socket/socket-api.ts`, `lib/api/customer-portal.ts`.

- **Referral credit balance for customers, credit on approval in admin** (client request). Needs the backend change of the same date.
  - Plans & rewards: "Your credit balance" and "$25.00 credit added" on each approved friend. Billing & payments: "Referral credit" card, shown once there is credit. Both say credit isn't taken off invoices automatically, because nothing spends it yet.
  - Admin > Referrals: Approve adds the credit (the confirm window says so), the Reward column shows "Credit added" with the date, rejecting an approved referral warns that the credit is taken back. "Mark reward as given" is gone; "Add credit" shows only for referrals approved before this change. "Reward given" is now "Completed".
  - Files (web): `components/account/customer-plans-view.tsx`, `customer-billing-view.tsx`, `lib/api/customer-portal.ts`. Files (admin): `src/pages/referrals.jsx`, `src/store/api/referralsApi.js`.

- **Refer a friend: code at sign-up, admin approval, statuses on Plans & rewards** (client decision: "Not automatically, Admin will do after approve"). Needs the backend change of the same date.
  - `/register`: "Referral code (optional)" field, filled from `?ref=` and editable. The code is checked before the SMS is sent; a wrong or own code shows under the field. If a code stops working between the form and the SMS step it is removed so the sign-up can finish. "Go back to sign up" keeps the code.
  - Plans & rewards: "Refer a friend, get $25" (amount from the API), link + code, joined / waiting / approved counts and each friend (first name + initial) with a status. The text says the reward is not automatic.
  - Admin: new `/referrals` page (People > Referrals, sidebar badge = pending): table with referrer, new customer, code, reward, status, joined, decision; search, status dropdown, sort, pages. Approve / Reject / Mark reward as given, each with a confirm window and an admin-only note. New sub-admin permission module `referrals` (view, edit).
  - Files (web): `components/auth/customer-register-form.tsx`, `otp-verification-form.tsx`, `components/account/customer-plans-view.tsx`, `components/portal/status-pill.tsx`, `lib/auth/referral-code.ts` (new), `lib/auth/pending-registration.ts`, `lib/api/customer-portal.ts`, `components/api/ApiRoutesFile.ts`. Files (admin): `src/pages/referrals.jsx` and `src/store/api/referralsApi.js` (new), `store.js`, `App.jsx`, `navigation.js`, `permissions.js`, `workspace-tabs.js`, `search-index.js`, `use-admin-sidebar-counts.js`, `admin-shell.jsx`, `permission-guard.jsx`.

- **Admin: a review opens on its own page, not in a side panel** (client request; no side panels for record details from now on). New route `/reviews/:id`: review with photos, conversation with the admin reply form, customer, professional and order cards; Approve / Flag / Edit / Delete in the header. Old `/reviews?id=` links go to the new page. The list keeps its page, filter, search and sort in the URL, so Back returns to the same view. Files (admin): `src/pages/review-detail.jsx` (new), `src/pages/reviews.jsx`, `src/components/reviews/review-dialogs.jsx` and `star-rating.jsx` (new), `src/lib/reviews.js` (new), `src/App.jsx`, `src/lib/workspace-tabs.js`, `src/lib/permissions.js`.

- **Admin Reviews & Feedback: analytics above the table, filter dropdown, new column order** (client screenshots). The two tabs are gone: the rating breakdown and moderation metrics always show above the table. The filter pills (All / Approved / Flagged / 5 Stars / Critical, with counts) are now a dropdown on the right of the search. Columns start with Customer and Professional, then Rating, Review, Order, Status, Date. The shared status dropdown now opens above the row "Options" buttons (they showed through it). Files: `admin/src/pages/reviews.jsx`, `admin/src/components/data-table/data-table.jsx`.

- **Admin Reviews & Feedback is a table** (client screenshot). The review cards are now the shared `DataTable`: rating, review, customer, professional + service, order, status, date. Sort by clicking a header (replaces the sort dropdown); a row click opens the details; Approve / Flag / Edit / Delete are in the row menu. File: `admin/src/pages/reviews.jsx`.

- **Pro profile reviews: search, star filter, sort, pages; admin Reviews & Feedback fixed** (client request).
  - Pro profile ("What customers say"): new `ProviderReviewsBrowser` on live profiles. Summary with clickable star rows, search (text, headline, service, customer), star and sort dropdowns, 5 reviews per page. Each review names the Pro and shows service, date, photos and the Pro's reply. Rating-only reviews are listed too, so the list matches the count. Half stars are drawn as halves. The listing-source rating stays separate.
  - Admin `/reviews`: pages of 10 and sorting (only the first 50 loaded before), `/reviews?id=` links open that review, "4.5.0" → "4.5", half stars, Edit saves half-star and rating-only reviews, Pro name links to the company, no made-up "Austin, TX" when the city is missing.
  - Files: `components/marketplace/provider-reviews-browser.tsx` (new), `provider-reviews.tsx`, `provider-profile.tsx`, `components/shared/rating.tsx` ("1 review"), `components/api/ApiRoutesFile.ts`, `admin/src/pages/reviews.jsx`, `admin/src/store/api/reviewsApi.js`. Needs the backend change of the same date.

- **Service history: API search, filter dropdowns, Documents / Warranties as header buttons** (client screenshots). Search box on the left like Invoices (job title, number, service, pro, address; 350 ms debounce, `GET /orders?group=completed&search=`, already supported by the API). The service chips are now a dropdown on the right beside Export (year dropdown when there is more than one year). "Documents" and "Warranties" are blue buttons in the page header and open in a window with the same add / edit / remove; they load when opened, so `useHistoryPanelsReady` (added earlier today) was removed and the page no longer waits for them. The heading count and dropdown options stay fixed while searching. Files: `components/account/customer-service-history-view.tsx`, `customer-history-panels.tsx`, `use-customer-orders.ts`, `store/ordersSlice.ts`.

- **Dashboard: "Coming up" no longer a tall empty card** (client screenshot). It was stretched to the height of the visit tracker plus the whole "Needs your attention" list. Now it is as tall as the tracker beside it, lists every upcoming visit (was 3) and scrolls inside; "Needs your attention" is full width below, shows all rows (was 6 and a "+N more below" text) and scrolls after about 5. Files: `components/account/customer-dashboard-view.tsx`, `customer-dashboard-advanced.tsx`.

- **Service history is a table with a job detail page** (client screenshots: empty space on the right). The big job cards are now a full-width table (job, professional, service, date, status, your rating, total; 10 per server page, same service / year filters). Documents and Warranties share a row under it instead of a short side column. A row opens `/account/dashboard/history/[id]`: the existing order detail page, with the back arrow and sidebar on Service history, plus "Book again". The order detail page (both routes) also shows the rating the customer gave. Invoice and Book again are in the row menu. No API change. Files: `components/account/customer-service-history-view.tsx`, `customer-order-detail-view.tsx`, `customer-visit-ui.tsx`, `lib/customer-paths.ts`, `lib/orders/customer-visits.ts`, `app/(customer)/account/dashboard/history/[id]/page.tsx`.

- **Customer portal: button widths, Appointments layout, one loading state, Invoices cache** (client screenshots). (1) "Book a service" buttons are normal-width buttons in a row and "Other ways to reach us" is a compact block (max 24rem): the two chat buttons side by side, the email button under them with the same edges. (2) Appointments: with a visit to track, "Book a service" and "Need to change a visit?" sit beside it at the same height and the list below is full width; without one the two cards share a row under the list, so there is no empty right column. Phones keep visit, list, cards. (3) First load of Appointments and Service history shows one spinner, then everything together; Service history also waits for Documents and Warranties (`useHistoryPanelsReady`, same cache, no extra request). (4) Invoices showed its spinner on every visit because the dashboard and Billing wrote their full list into the same slice fields. `customerInvoicesSlice` now keeps the full list (`items`) and the table pages (`pages`, by page + search, max 30) apart: a page already loaded shows at once and refreshes silently, and a payment updates both. This also stops Billing totals from briefly using only one page of invoices. Memory only, cleared on sign-out / account switch. Files: `store/customerInvoicesSlice.ts`, `components/account/customer-invoices-dashboard-view.tsx`, `customer-appointments-view.tsx`, `customer-service-history-view.tsx`, `customer-history-panels.tsx`, `customer-help-panels.tsx`, `customer-visit-ui.tsx`.

- **Customer portal: blue buttons and a light blue inquiry notice** (client markup). Now the standard dark blue button with white text and icons (default `Button` variant, was `outline`): Appointments "Request a quote" (header and "Book a service" card), "All orders", "Service history"; Help & support "Message your pros", "Chat with support", the support email and the "New inquiry" button (shared with the Pro support page). The "inquiry is awaiting review" notice is light blue (was amber), with dark mode colors. Links, texts and sizes unchanged. Files: `components/account/customer-appointments-view.tsx`, `components/account/customer-help-panels.tsx`, `components/account/customer-support-view.tsx`.

- **Kitchen & Bath fallback photo restored**. `public/images/home/rs-ai-kitchen-repair.jpg` (deleted in `3c63d28`) is the showcase photo on `/kitchen-bath-design` when the admin has no before/after pair or it fails to load; it was a 404. Restored byte-for-byte from the commit before, no code changed. `RsAiShowcase` in `components/home-concepts/next-step-layout.tsx` also names it, but no page renders that section. Landing banner / slider not touched. Files: `public/images/home/rs-ai-kitchen-repair.jpg`.

- **Order lifecycle stepper: 7 steps in one row with a connecting line** (customer order detail). The grid had 6 columns for 7 steps, so "Settled" wrapped to a second line. The stepper is now its own component: one row when its card has 576px or more (every desktop width, sidebar open), a compact vertical list below that. The line is primary up to the last step reached and grey after; the current step has a ring and `aria-current`. Width comes from a container query because the sidebar takes part of the screen. Step rules and texts are unchanged. Only this page uses the stepper (Pro portal and admin show status pills; the dashboard visit tracker is a separate 5-step design). Checked: tsc and eslint clean; component rendered with the site CSS at 5 widths, light and dark. Files: `components/account/order-lifecycle-stepper.tsx` (new), `components/account/customer-order-detail-view.tsx`.

- **Login photo restored** (client screenshot). `public/images/home/hero-home.jpg` was deleted in commit `3c63d28` while `HERO_HOME_IMAGE` still pointed to it, so the customer login panel (also the quote, request-service, blog and FAQ images and the category / provider fallback) had a missing photo. Restored byte-for-byte from the commit before; no code changed. The same commit also deleted `rs-ai-kitchen-repair.jpg` (restored later the same day, see above). Files: `public/images/home/hero-home.jpg`.

### 2026-12-14

- **Admin Pro detail: "View on site" button** (client screenshots). The admin Pro page header (next to Message / active toggle / Edit profile / Change status) has a "View on site" button that opens the Pro's customer-side public profile in a new tab (`noopener,noreferrer`). The link comes from the API's new `publicProfile` (site URL from the backend .env, nothing hardcoded). When customers can't see the Pro (deleted, pending / inactive / suspended, or owner account not active) the button is disabled and its tooltip says why; with an older API (no field) it is hidden. Also cleared the file's 3 existing eslint errors: the tab list and the "fall back to Overview" rule are now plain derived values instead of `useMemo` + a `setState` effect (same behaviour). Customer-side public Pro page not changed; its API data checked for the 6 public Pros (gallery, portfolio, fixed services, coverage, hours). Checked: admin eslint clean on the file. Files: `admin/src/pages/company-detail.jsx`.

- **Customer portal: real server pages (10 per request) for Appointments, Service history and Documents** — the lists loaded every order page on first open, then paged in the browser. Now each page is one request (`GET /orders?group=…&page=&limit=10`, `GET /user/documents?page=&limit=10&kind=`) made when the page / tab / filter changes. Each page is cached on its own (going back is instant, refreshed quietly); while the next page loads the current one stays on screen dimmed instead of a full spinner; tabs, counts and the side panels stay visible. Tab counts, the tracker card visit and the history service / year filters come from the server. After adding or removing a document every cached documents page is dropped (`invalidateCached`) and the page on screen reloads; an emptied last page steps back; a kind filter with nothing left goes back to All. My home equipment and warranties keep paging in the browser: they are part of the one My home record (max 100 each) that is already loaded and saved as a whole, so there is nothing extra to fetch. The dashboard tracker card still uses `fetchAllCustomerOrderPages(2)` (unchanged). Needs the backend restarted (new `group` / documents `page` params). Checked: tsc clean; eslint clean on changed files; appointments, history, my-home and dashboard pages 200. Not clicked through in a browser. Files: `lib/client-cache.ts` (`invalidateCached`, reload when an entry is dropped), `store/ordersSlice.ts` (`fetchCustomerVisitPage`), `lib/api/customer-portal.ts` (`listCustomerDocumentsPage`), `components/account/use-customer-orders.ts` (`useServerPage`, `useCustomerVisitPage`; `useCustomerOrders` removed), `customer-appointments-view.tsx`, `customer-service-history-view.tsx`, `customer-history-panels.tsx`.

- **Customer portal: "Remove" asks in the project's confirmation modal, not the browser popup** — client: the "localhost:3000 says … OK / Cancel" box should be our modal. New `useConfirmRemove` hook wraps the existing `DeleteConfirmDialog` (red warning icon, Cancel / Remove); it stays open with "Removing…" until the save finishes. Used for removing a property, equipment, a person at the home and a reminder (My home), and a document and a warranty (Service history), each with its own title and a line naming the item. No `window.confirm` left in `components/account`. Same save calls as before. Checked: tsc clean; eslint clean on the changed files; My home page 200. Not clicked through in a browser. Files: `components/account/use-confirm-remove.tsx` (new), `customer-my-home-view.tsx`, `customer-history-panels.tsx`.
- **My home: photo fields use the project's drop-zone upload look** — client: the small square + "Add photo" button didn't match the rest of the app. `PhotoField` (home photo, equipment photo) now matches the portal attachment uploaders: full-width dashed box, primary icon, "Drop a photo here or browse", "JPG, PNG, WebP or GIF up to 25 MB", drag & drop, spinner while uploading. Once a photo is set it shows as a wide 16:9 preview with Replace / Remove underneath. Same upload endpoint, URL check and saved data as before. Checked: tsc + eslint clean; My home page 200. Not clicked through in a browser; no test upload (live bucket). Files: `components/account/customer-home-dialogs.tsx`.
- **Landing hero: removed the duplicate closet photo** — client: "You inserted two the same images, please remove one", keep the one they re-sent (the "Closet Organizer System" box photo). The first slide / `HERO_BANNER_IMAGE` is now `Handyman Installing White Closet Shelving.jpg`; the near-duplicate `Handyman Installing a Custom Closet Organizer.jpg` (DeWalt bag) is no longer used (file left on disk). Slideshow is 5 slides: handyman, cleaning, roofing, painting, plumbing; CSS back to a 40s cycle (8s per slide, same fade and zoom). Checked: tsc clean; landing page 200 and only the shelving photo is loaded. Files: `lib/site.ts`, `components/home/hero-section.tsx`, `app/globals.css`.
- **Customer portal: 10-per-page lists, cached loading, home photos, sharing; "Home info" tab for Pro / technician / contractor** — pages re-fetched everything with a full spinner on every visit and long lists rendered at once. New `lib/client-cache.ts` (stale-while-revalidate: first visit shows the spinner, later visits and page switches render saved data at once and refresh quietly; a failed refresh keeps the data; same-key loads share one request; cleared on sign-out / account switch from `clearRequestCaches`). Appointments and Service history share one cached order list (`useCustomerOrders`); My home, documents, preferences and rewards are cached too. `fetchAllCustomerOrderPages` loads page 1, then the rest in parallel (was one by one). Pagination at 10 per page (`PortalPagination`): Appointments Upcoming ("Also booked") / Past, Service history (replaces "Show earlier jobs"), Documents, Warranties, My home equipment. My home: "People on this account" → "People at this home"; the property form uses the shared address block (Google suggestions + US state dropdown) plus Unit; optional photo of the home and of each piece of equipment (existing image upload); new "Shared with your pros" card (master switch + per-pro allow list for their CRM jobs); dialog wording says the Pro and crew can read it. Pro / technician / contractor: new read-only "Home info" tab on order pages (all three portals), Pro job and technician job pages, and a "Home info" card on contractor job pages: home (photo, address, details), notes for the technician, gate code only while the job is open at the saved address, equipment with photos, people at the home (names only). The Customer tab and every other tab are unchanged. Checked: tsc clean; eslint clean on new/changed files (older warnings in record-detail-views.tsx and an older prefer-const error in apiFuntions.ts untouched); 12 customer / Pro / tech / contractor pages 200. Not clicked through in a browser; photo upload not tried (uploads go to the live bucket). Files: `lib/client-cache.ts`, `components/account/use-customer-orders.ts`, `use-customer-preferences.ts`, `customer-home-sharing.tsx`, `components/portal/crew-home-info-panel.tsx` (new), `components/account/use-customer-home.ts`, `customer-my-home-view.tsx`, `customer-home-dialogs.tsx`, `customer-history-panels.tsx`, `customer-appointments-view.tsx`, `customer-service-history-view.tsx`, `customer-plans-view.tsx`, `customer-account-controls.tsx`, `components/portal/views/order-detail-page-view.tsx`, `record-detail-views.tsx`, `components/technician/views/technician-job-detail-view.tsx`, `components/contractor/views/contractor-job-detail-view.tsx`, `components/api/ApiRoutesFile.ts`, `components/api/apiFuntions.ts`, `lib/api/customer-portal.ts`, `store/ordersSlice.ts`.
- **My home dialogs: placeholders on every field** — empty boxes gave no hint what to type. Added example placeholders to the property (name, address, city, state, ZIP, sq ft, beds, baths, year built), technician notes, equipment (brand, model, years, notes), person (name, email, "Mobile number" — no sample phone number), reminder notes, warranty (from) and the document name in Service history. Checked: tsc + eslint clean. Files: `components/account/customer-home-dialogs.tsx`, `components/account/customer-history-panels.tsx`.
- **Customer portal — Phase 2: My home, documents & warranties, Plans & rewards, billing preferences, account controls** — everything is saved by the customer through new authenticated APIs; empty sections say so, and no scores, points or prices are made up. **My home** (`/account/dashboard/my-home`): properties (address, type, size, rooms, year built; tabs when more than one), "For your technician" notes (access, gate code shown as "Saved (hidden)", parking, pets, shut-offs, filter size), equipment table (life-used bar only when both the install year and expected life are entered; warranty date), people on the account (a listed contact with an access note: no login, nothing sent), a 12-month maintenance grid from reminders, and the addresses pros keep on their own records (read-only). **Service history**: side column with Documents (upload PDF/photo through the existing scanned `/upload-file`, then saved to the account; type chips with counts; remove) and Warranties (add / edit / remove; ending within 60 days highlighted; equipment warranty dates from My home listed too). **Plans & rewards** (`/plans`): membership labels pros set on their customer record, invite link `/register?ref=CODE` with Copy and the real count of people who joined with it. Sign-up reads `?ref` (letters/numbers 4–20) and sends `referralCode` with the customer register call. **Billing**: preferred payment method and financing interest (notes only; no card stored, nothing charged). **Settings**: contact method, language, visit times; notifications — master Email / App switches, per-topic Email / App table (visits, reminders, estimates & change orders, invoices & payments, messages, support), quiet hours for push with the browser time zone; recent sign-ins (last 15); Download my data (JSON); Close account (password unless Google-only + type CLOSE, then sign-out). Not built: text-code sign-in (no OTP login exists), a Text column (customers get no SMS notifications), household invites/logins, reward points, saved cards / autopay, per-device sign-out for customers. Sidebar: My home, Plans & rewards under Services. Checked: tsc clean; eslint clean on all new/changed files; the 5 customer pages + /register 200. Not clicked through in a browser; no writes tested on the live DB. Files: `components/account/customer-my-home-view.tsx`, `customer-home-dialogs.tsx`, `use-customer-home.ts`, `customer-history-panels.tsx`, `customer-plans-view.tsx`, `customer-account-controls.tsx` (new), `customer-service-history-view.tsx`, `customer-billing-view.tsx`, `customer-shell.tsx`, `components/auth/customer-register-form.tsx`, `components/api/ApiRoutesFile.ts`, `lib/api/customer-portal.ts` (new), `lib/auth/pending-registration.ts`, `lib/customer-paths.ts`, `lib/data/customer-nav.ts`, `app/(customer)/account/dashboard/{my-home,plans}/page.tsx` (new), `.../settings/page.tsx`.

- **Customer portal redesign — Phase 1 (existing data only)** — layout ideas from the client's reference screens, in our own colors; nothing unbacked (no home health, plan savings, warranties, autopay, financing, emergency phone). New pages: **Appointments** (`/account/dashboard/appointments`: Upcoming / Past tabs built on orders, the current visit as a tracker card with progress steps Booked → Confirmed → On the way → Arrived & working → Done, call / message the pro, links to the existing booking and quote flows), **Service history** (`/history`: completed orders newest first, service chips + year filter, proof-of-work photos and your rating where the order has them, Invoice / Book again / Rate or report a problem → order page), **Billing & payments** (`/billing`: balance due, paid this year from succeeded payments, open invoices, invoices table with Pay / View / Receipt-PDF → invoice page, recent payments, paid vs. due, spending by professional). Dashboard: quick actions (Book → /services, Pay → the due invoice or Billing, Quotes, Home → site), tracker card for the visit happening now (arrival time only when the pro's "on the way" estimate exists, labelled "not live tracking"), "Needs your attention" back with lighter row actions (change orders, invoices due, estimates, unread messages), "Coming up" list. Help & support: customer FAQs from `GET public/faqs?audience=customer` (hidden when none) and "Other ways to reach us" (chat + support email from site config, no phone); quick-reply chips in customer chats. Sidebar: Services (Appointments, Service history), Billing & payments, Help & support. Orders list parser now keeps `transitDetails` / `arrivalDetails` / `completionDetails` (photos, rating) from the existing API; `fetchAllCustomerOrderPages()` loads all orders (pages of 50) without touching the paged store list. No backend or DB changes. Checked: tsc clean; eslint clean on all touched files except older errors already in `customer-messages-view.tsx`; the 4 new/changed routes + dashboard return 200; visit-helper logic check 8/8. Not clicked through in a browser. Files: `components/account/customer-visit-ui.tsx`, `customer-appointments-view.tsx`, `customer-service-history-view.tsx`, `customer-billing-view.tsx`, `customer-help-panels.tsx` (new), `customer-dashboard-view.tsx`, `customer-dashboard-advanced.tsx`, `customer-support-view.tsx`, `customer-messages-view.tsx`, `customer-shell.tsx`, `lib/orders/customer-visits.ts` (new), `lib/customer-paths.ts`, `lib/data/customer-nav.ts`, `lib/types/order-booking.ts`, `store/ordersSlice.ts`, `app/(customer)/account/dashboard/{appointments,history,billing}/page.tsx` (new), `.../support/page.tsx`.
- **Order materials: "Vendor for all lines" is now a bulk action; no more "Same as above"** — before, a line's vendor was "" meaning "same as the top", so the top and per-line choices fought each other. Now every line holds its own vendor. Picking a vendor at the top sets it on every ticked line (it overwrites per-line picks; it shows a toast if nothing is ticked). The top dropdown shows the vendor all ticked lines share, or "Mixed vendors" when they differ, so changing one line below never changes other lines and the top never claims a vendor it doesn't have. Ticking a line with no vendor gives it the shared vendor (none when mixed). Line dropdowns show plain vendor names plus "+ Add vendor". POs are still grouped one per vendor; the "no vendor" error now says how many ticked lines need one. Checked: tsc + eslint clean; a scratchpad simulation of the rules (bulk apply, override one line → mixed, re-apply bulk, tick/untick) passed 6/6. Not tested in a browser. Files: `components/portal/purchase-orders/po-from-materials-dialog.tsx`.
- **Order materials dialog: aligned line layout + "Add vendor" in the vendor dropdowns** — on a line without a cost, the "No cost on the estimate…" note sat inside the Qty / cost block, which pushed the Vendor field out of line. Each line is now: checkbox, title and details on the left, the amount right-aligned on the same row; below it one row of Qty, Your unit cost and Vendor (desktop `6.5rem / 8.5rem / rest`; mobile Qty + cost side by side, Vendor full width); the note and the "only N left" warning go under that row. Lines with a known cost show "Qty × your cost" with Change in the same slot. Vendor for all lines + Needed by sit in a soft panel; the summary has a soft border. Both vendor dropdowns end with "+ Add vendor" (and say "No vendors yet" when empty); it closes the dialog without creating a PO and opens `/pro/dashboard/vendors?add=1`, where the Vendors page now opens its Add vendor form (same `takeAddParam` as Technicians / Contractors). Checked: tsc + eslint clean on both files. Files: `components/portal/purchase-orders/po-from-materials-dialog.tsx`, `components/portal/views/people-directory-views.tsx`.
- **/locations: rendered fresh from the backend on every request** — the hub was server-rendered from `GET public/locations` with a 60s Next data cache, so the list was in the HTML before the browser's own `locations` call and could lag Admin changes by up to a minute. New `getLiveLocationDirectory()` (same loader, `cache: "no-store"`); the hub uses it with `dynamic = "force-dynamic"` (was `revalidate = 60`), so every refresh asks the backend (response `Cache-Control: no-store`). The browser call stays. State / city pages and the sitemap keep the 60s cached `getLocationDirectory()`. Fallback to the static list only when the API fails. Checked: tsc + eslint clean; /locations 200 twice with `Cache-Control: no-store` and 318 city links; /locations/al and /al/mobile 200. Files: `lib/data/locations.ts`, `app/(marketing)/locations/page.tsx`.
- **/locations rows tightened; "All pros in {state}" link and the state page's first-city services grid removed** — the "All pros in {state}" link under every row only led to the state page, and that page showed "Popular services in {first city}" (e.g. Birmingham on the Alabama page), which was confusing. Removed the link from every hub row (the state name still links to its page) and removed the first-city services grid from `/locations/[state]` (the city pages have the full services directory). Hub rows are more compact: smaller padding, name and "AL · 3 cities" on one line on mobile, city links in a calmer ink with an underline on hover. Checked: tsc + eslint clean; /locations 200 with 318 city links and no "All pros in"; /locations/al 200 without "Popular services in" and with its city links; /locations/al/mobile 200. Files: `components/locations/locations-directory.tsx`, `app/(marketing)/locations/[state]/page.tsx`.
- **/locations redesign: open rows instead of cards; live data from the backend in the browser** — the card grid and the sticky search box looked heavy next to the rest of the site. Now each state is an open row with soft dividers: state name (link), code and city count on the left, every city as a plain wrapped link on the right, and an "All pros in {state}" link. No card boxes, no clipped lists or fade overlay. The search, state jump (Select) and A–Z letters sit in a light toolbar at the top of the list (not sticky); the count line shows next to the letters. Live data: the server still renders every link from `GET public/locations` (fallback: the static list only when the API is down), and the browser now also calls `GET public/locations` (`getData`, `NEXT_PUBLIC_API_BASE_URL`, anonymous, no cache) on load and swaps in the result, so Admin changes show at once; if that call fails the server list stays. New `lib/data/location-api.ts` (`parseLocationStates`), shared by the server loader and the browser. Checked: tsc + eslint clean; /locations 200 with 51 state rows and 318 city links; /locations/al, /al/mobile, /al/mobile/plumbing 200, unknown state 404 (city page pinned location unchanged); the parser reads the live payload (51 / 318) and returns [] for bad bodies. Files: `components/locations/locations-directory.tsx`, `lib/data/location-api.ts` (new), `lib/data/locations.ts`.
- **Admin Locations: status filter is a dropdown** — the All / Active / Hidden pill buttons are replaced by the admin `Select` (All statuses, Active, Hidden), like other admin list filters. File: admin `src/pages/locations.jsx`.
- **City pages keep their own location (e.g. Mobile, AL)** — on `/locations/[state]/[city]` (and city × service / job pages) the directory only filled the location field when it was empty, so a saved place or a browser lookup (e.g. Faisalabad, Punjab) won, and a lookup that finished late could replace the city. New store action `setRouteLocation` sets the field to the route's City + State and marks it `routePinned`, so a late `detectCurrentLocation` result is ignored; any user change (pick, type, clear) unpins it. `ServicesDirectory` gets a `pinRouteLocation` prop (only the location pages pass it) that uses this action and skips the browser location prompt. The API calls, query params and the /services page path (`hydrateLocationIfEmpty`) are unchanged. Checked: tsc clean; eslint shows no new problems (the existing ref / deps findings in services-directory.tsx are untouched); store test 6/6 (stale Faisalabad → Mobile, AL; late lookup ignored; state name → code; user choice unpins). Files: `store/locationSlice.ts`, `components/marketplace/services-directory.tsx`, `components/locations/location-pages.tsx`.
- **/locations restyled to the site design; Admin Locations: states table + state detail page** — /locations used CSS columns, so cards had uneven heights and read top-to-bottom (Alabama, Kansas, North Dakota…), and the jump-to-state picker showed blank. Now: the search + state jump + A–Z letters sit in one sticky card (project card style: `rounded-xl border-border-card shadow-sm`, ui `Input`); states form a uniform A–Z grid (left to right) where every card has the same height, showing about 3 rows of city chips (site chip style) with a fade, a `Show all N` toggle, and a `View {state}` link (all city links stay in the HTML). Searching opens every matching card. `OptionSelect` shows its placeholder for `""` when there is no empty option (fixes the blank picker). Admin: the Locations page is a table of states (URL, cities, Pros, status) with a 3-dot menu (View details & cities, Add city, Hide/Show, Remove) instead of raw switches; a row opens the new state page `/locations/:stateSlug`: header with Add city and state actions, a State details card (code, page URL, status, city counts, Pros total/active, site/scraped, source, updated), and a cities table (URL, ZIP, Pros, status, menu: View & edit, Hide/Show, Remove). A city opens a details dialog with all its data and the name / ZIP edit form. Files: `components/locations/locations-directory.tsx`, `components/ui/option-select.tsx`; admin: `src/pages/locations.jsx`, `src/pages/location-detail.jsx` (new), `src/components/locations/location-ui.jsx` (new), `src/lib/location-utils.js` (new), `src/hooks/use-toggle-location.js` (new), `src/store/api/locationsApi.js`, `src/App.jsx`.
- **Admin-managed Locations; /locations redesign with instant search; city page cleanup** — the /locations directory was built only from static lists in the repo. It now reads `GET public/locations` (Admin → Locations), with the old static list kept as a fallback when the API is down or not configured. `lib/data/locations.ts` exposes `getLocationDirectory()` (React `cache` + fetch revalidate 60s) with `getState / getCity / findCity / citiesInState / nearbyCities / activeMarkets`. `resolveLocationRoute` is now async. Every caller was moved over: the /locations hub, the state and city pages, city × service and city × job pages, /pros/locations, the Pro landing market links, the Pro profile city link, the /services canonical, and the sitemap (`sitemapIds` is now async). /locations: new client `LocationsDirectory` with sticky instant search (state name, code or city, match highlighted), jump-to-state Select, A–Z letter jump, state cards with city counts and spacious city pills (all links still in the server HTML). City page (`/locations/[state]/[city]`): removed the "Popular services in {city}" card strip above the directory. Admin (`admin/`): new Locations page under Catalog & Coverage (`/locations`) with search, state filter, Active / Hidden filter, collapsible states, add state / add city (U.S. city suggestions), edit city name / ZIP, show / hide toggles and remove, gated by the new `locations` permission module. Checked: 318 city links in /locations HTML; unknown state / city → 404; a real backend payload parsed (51 states, hidden city gone, admin-added city present); tsc + eslint clean; admin vite build OK. Files: `lib/data/locations.ts`, `lib/data/location-routes.ts`, `lib/data/location-directory-cities.ts`, `lib/sitemap-entries.ts`, `components/locations/locations-directory.tsx` (new), `components/locations/location-pages.tsx`, `components/pro/pro-seo-landing.tsx`, `components/api/ApiRoutesFile.ts`, `app/(marketing)/locations/**`, `app/(marketing)/pros/locations/[state]/[city]/page.tsx`, `app/(marketing)/pros/[...path]/profile-page.tsx`, `app/(marketing)/services/page.tsx`, `app/sitemap.xml/route.ts`, `app/sitemaps/sitemap.ts`; admin: `src/pages/locations.jsx` (new), `src/store/api/locationsApi.js` (new), `src/store/store.js`, `src/App.jsx`, `src/lib/navigation.js`, `src/lib/permissions.js`, `src/lib/workspace-tabs.js`, `src/lib/search-index.js`, `src/components/auth/permission-guard.jsx`.
- **Support inquiry opens on its own page (Customer + Pro)** — clicking an inquiry opened a side panel; it now opens a detail page like other records: `/account/dashboard/support/[id]` and `/pro/dashboard/support/[id]`, with back arrow, status, your message, the team response, a details card and Continue in Chat. Uses `GET /api/support-inquiries/:id` and refreshes on the resolve / reject notification. Old `?inquiry=<id>` links redirect to the new page. Files: `components/account/support-inquiry-detail-view.tsx` (new), `app/(customer)/account/dashboard/support/[id]/page.tsx` (new), `app/(portal)/pro/dashboard/support/[id]/page.tsx` (new), `components/account/customer-support-view.tsx`, `app/(portal)/pro/dashboard/support/page.tsx`.
- **Our Select instead of browser dropdowns (Customer + Pro)** — the Contact form subject (also in the Support "New inquiry" dialog) and the remaining portal NativeSelects showed the plain browser list. They now use the styled Select. New `OptionSelect` wrapper takes a simple options list and maps "" (All / Any) to an internal value, since Radix forbids empty item values. Replaced: Contact subject, Customer orders status filter, vendor payment terms, expense filters (payment, type) and expense category / paid, PO payment method, Daily alerts number pickers. Public marketplace pages left as they were. Files: `components/ui/option-select.tsx` (new), `components/contact/contact-form.tsx`, `components/account/customer-orders-view.tsx`, `components/portal/create-person-dialogs.tsx`, `components/portal/purchase-orders/expenses-view.tsx`, `components/portal/purchase-orders/po-action-dialogs.tsx`, `components/portal/views/reminders-alerts-view.tsx`.
- **Chats: newest conversation on top; Support "New inquiry" stays in the portal** — chat lists put unread threads above everything, so an old unread chat sat above a message sent just now. Lists (Pro messages, Customer messages, dashboard recent messages) now sort by latest message time (else updatedAt); unread only breaks ties. On Customer and Pro Support, "New inquiry" opened the public /contact page; it now opens the Contact form in a dialog and refreshes the list after sending (ContactForm takes an optional onSubmitted). Files: `lib/chat-format.ts`, `components/account/customer-support-view.tsx`, `components/contact/contact-form.tsx`.
- **Pro Support page + Contact form for signed-in users** — Pros had no place to see their Contact Us inquiries or the team's response (only Customers had `/account/dashboard/support`). New `/pro/dashboard/support` (sidebar → Office → Support) reuses the support view with the Pro admin chat link; the view takes `chatHref` / `eyebrow` props. Contact form: name and email are prefilled for signed-in people (still editable; form remounts once the session loads), and the "View in Support" toast action now also works for Pros. Files: `app/(portal)/pro/dashboard/support/page.tsx` (new), `components/account/customer-support-view.tsx`, `components/contact/contact-form.tsx`, `lib/pro-paths.ts`, `lib/data/portal-nav.ts`.
- **Admin: Contact Inquiries show who sent them; Support tickets tab** — inquiry rows and the detail page show a Customer / Pro / Guest badge. New "Support tickets" tab on `/blog-posts` (`?tab=tickets`): tickets raised from blog comments were only reachable through the API. Status filter + search, status change, internal notes, Message (opens direct chat when the sender has an account), sender role badge; the list refetches after an update. Removed unused code flagged by lint in `inquiries.jsx` and `blog-posts.jsx`. Files (admin): `src/components/support/support-tickets-panel.jsx` (new), `src/pages/blog-posts.jsx`, `src/store/api/commentsApi.js`, `src/pages/inquiries.jsx`, `src/pages/inquiry-detail.jsx`, `src/components/chat/chat-role-badge.jsx`.
- **Admin Customers + Professionals tables: chat icon + 3-dot menu; cleaner row menu** — the OPTIONS cell now shows a chat icon button (opens `/chats` on that person; Pros only when claimed with an owner account) next to a compact 3-dot button (`aria-label="More options"`) instead of the "Options …" button; Message moved out of the menu. Row menu tidied for every admin table: even item height/padding, smaller section headings (Set status / Docs status), full-width soft dividers, soft border. Edit item reads "Edit customer" (Customers) / "Edit" (Pros). Other tables keep the "Options" button. New DataTable props: `rowQuickActions`, `actionsTrigger="icon"`, `editLabel`. Files (admin): `src/components/chat/row-chat-button.jsx` (new), `src/components/ui/dropdown.jsx`, `src/components/data-table/data-table.jsx`, `src/pages/UserManagement.jsx`, `src/pages/companies.jsx`.
- **Admin /chats: list shows only real conversations** — the Direct Chat list (all filters and its search) now shows only Customers / Pros who have at least one message, newest first; empty threads (created when an admin only opened a chat) and people never messaged no longer appear ("No preview" rows). New chat still searches everyone; Message / New chat still opens a person who has no messages yet. Empty state now says "No conversations yet — use New chat". Files (admin): `src/pages/chats.jsx`.
- **Admin: Message buttons → chat opens on that person** — "Message" in the row Options menu of Customers (`/users`) and Professionals (`/companies`, claimed Pros with an owner account only), and a Message button on the Customer and Pro detail pages. Opens `/chats?tab=direct&userId=…`; the person is added to the conversation list even when they weren't on the loaded page. Files (admin): `src/lib/chat-links.js` (new), `src/pages/UserManagement.jsx`, `src/pages/user-detail.jsx`, `src/pages/companies.jsx`, `src/pages/company-detail.jsx`, `src/pages/chats.jsx`.
- **Admin /chats: New chat search, Customers + Pros by default, role badges** — "New chat" button (Direct Chat) opens a search by name, email, phone, @username or business name with All / Customers / Pros filters; picking someone opens the conversation at once. The list now defaults to All = Customers + Pros (filters: All, Customers, Pros, Sub-Admins; was Sub-Admins first), recent conversations first. Every row and the conversation header show a Customer / Pro / Sub-Admin badge (Pros also show the business name). Removed unused code there (lint). Files (admin): `src/components/chat/new-chat-dialog.jsx` (new), `src/components/chat/chat-role-badge.jsx` (new), `src/pages/chats.jsx`.
- **Admin: full Customer edit, no required fields** — one "Edit customer" dialog (Update in the `/users` row menu, "Edit customer" on `/users/:id`): photo, first / last name, email (blank keeps the current), phone, address with Google autocomplete (street, city, state, ZIP, country, pin), account status, verification, email verified, admin notes. Nothing is required; saves with any field blank and the list / detail update at once. Replaces the old unused edit dialog. Files (admin): `src/components/users/customer-edit-dialog.jsx` (new), `src/pages/UserManagement.jsx`, `src/pages/user-detail.jsx`.
- **Upload pre-checks in the browser (admin + website)** — before a file is sent: real type from the first bytes (renamed .exe / .html / .svg refused), blocked names in any dotted part, per-type size caps matching the API (image / PDF 25 MB, audio / video 50 MB). Admin: one axios interceptor covers every `/upload-*` call, plus the category image helper and the CKEditor adapter; chat attachments too. Fixed admin chat PDF attachments: they went to `/upload-doc`, which the API doesn't have, so they always failed — now `/upload-file`. Website: `uploadFile` / `uploadDoc` / `uploadAnyFile` run the same check; the image list no longer offers SVG / HEIC / TIFF (the server refuses them) and the attachment cap is 50 MB (was 500 MB). Files: admin `src/lib/upload-precheck.js` (new), `src/api/apiFunctions.js`, `src/api/uploadApi.js`, `src/lib/category-image.js`, `src/lib/ckeditor-upload-adapter.js`; webapp `lib/upload-precheck.ts` (new), `components/api/uploadFile.ts`.
- **/locations: added Delaware, Maine, New Hampshire, Vermont, West Virginia and Wyoming (110 cities)** (client list). The directory is static data in the repo (no DB table, no admin screen): `lib/data/locations.ts` merges the Pro Service Areas neighborhood list, the explore markets, and a new directory-only list `lib/data/location-directory-cities.ts` (city + state, no map pins). States and cities are sorted A–Z, so the new states land in order; all 50 states + DC now have pages. New city pages render on demand like the rest (`generateStaticParams` returns none below the state level) and are in the sitemap. Same-name cities in different states (Dover DE / NH) get separate pages. Checked: `/locations` lists DE 12, ME 23, NH 29, VT 10, WV 15, WY 11; sample city pages return 200. tsc and eslint clean. Files: `lib/data/location-directory-cities.ts` (new), `lib/data/locations.ts`.

- **Kitchen & Bath hero: larger Before / After card** (client: "Update Bath and Kitchen design size to larger"). On desktop the hero grid gives the card more room (`5fr / 7fr`, was `3fr / 4fr`), the photo cap (`max-h 440px`) is gone, the frame is `16/10` on desktop, and the card reaches 5vw into the right page margin (the container is 80% wide, so it stays on screen). At 1440px the card is about 716px wide (was about 630px). Hero height is unchanged (38rem / 43rem); text and buttons are not overlapped; mobile and tablet are unchanged. tsc and eslint clean; checked at 1440, 1024 and 500px. File: `app/(marketing)/kitchen-bath-design/page.tsx`.

- **Admin blog delete: plain "Delete" wording** (client). The article delete dialog says "Delete this article?" with a "Delete" button (was "Delete Permanently?" / "Delete Forever" / "cannot be undone"), and the toast says "Article deleted". Delete behaviour is unchanged. Files: `admin/src/pages/blog-posts.jsx`, `admin/src/pages/blog-detail.jsx`.

- **Admin shows the real reason when a save fails, not "Validation error"; blog button now says "See more"** (client). The API sends `message: "Validation error"` with the real reasons in `errors[]`, and admin pages only showed `message`. `rawBaseQuery` (every RTK Query call in the admin) now swaps a generic message for the field reasons in plain words (e.g. "Content must be at least 10 characters long."), so all admin forms benefit; specific API messages are left alone. New helper `admin/src/lib/api-error.js` (`apiErrorText`, `explainValidationError`); the blog save toasts use it. The "Write New Article" dialog also stops an empty or under-10-character article before sending. Website `/blog`: the load button reads "See more" (was "See more articles"). Files: `admin/src/lib/api-error.js`, `admin/src/store/api/baseQueryWithReauth.js`, `admin/src/pages/blog-posts.jsx`, `admin/src/pages/blog-editor.jsx`, `components/blog/blog-index.tsx`.

- **Admin Styles tab shows every style; larger style cards (admin + website); roomier blog filters with 18 articles per load** (client screenshots). Admin `/ai-redesigner?tab=styles`: the "Show more" button and the "Showing 10 of 12" line are gone. All styles for the room load in one request (`limit` 500, the API's cap), and cards are bigger (2 per row on desktop, taller photo, larger text); edit/delete, badges and dots are unchanged. Website `/kitchen-bath-design` style lookbook: at most 3 cards per row (was 4), with a taller photo on desktop and more padding, so 12 styles fill 4 even rows. `/blog` (and `/pros/blog`, category pages): 18 articles per load (was 9; the API allows 50). "See more articles" still loads the next 18 when there are more. The search bar and category pills have more space (taller search, bigger pills, wider gaps, more room above the grid), and the pill row no longer clips the last pill's border. tsc and eslint clean; `/blog` and `/kitchen-bath-design` checked in headless screenshots. Files: `admin/src/components/ai-redesigner/styles-tab.jsx`, `components/ai-redesigner/kitchen-bath-sections.tsx`, `components/blog/blog-index.tsx`.

- **Landing hero: lighter zoom + reframed slides** (client: photos looked over-zoomed, wider scene cut off from the start). Zoom is now `scale(1)` → `scale(1.04)` (was 1.02 → 1.1); resting state `scale(1)`, so each slide starts at the photo's real framing. `sizes` 110vw → 105vw to match. Focal points moved up so the band the wide, short desktop hero can show starts just above the worker's head and the scene (hands, tools, work area) fills the rest: handyman organizer `55% 10%` (was 30%), cleaning `68% 8%`, roofing `70% 6%`, painter `75% 4%`, plumber `48% 6%`, closet shelving `50% 18%`; the `/home-v1` still hero matches slide 1. Hero height unchanged (18rem / 24rem / 38rem / 43rem). Checked in headless Chrome: 1366×768 shows nearly the whole photo (head, shelves, tool bag); 1920 shows head to knees, no top crop; 500px phone has no horizontal overflow and the worker in view. tsc + eslint clean. Files: `app/globals.css`, `components/home/hero-section.tsx`.
- **Landing hero: only the new photos from `public/images/home/new/`** (client: use these 6 images only, previous ones not used). Slideshow is now 6 slides: Handyman installing a custom closet organizer (first, also `HERO_BANNER_IMAGE`, so `/home-v1`'s still hero uses it), Cleaning, Roofing, Painter, Plumber, Handyman closet shelving. Each has its own focal point (`object-[x%_y%]`) so faces stay in frame: desktop crops top / bottom, phones crop the sides; all subjects sit right of centre, clear of the copy. File names have spaces, so paths go through `encodeURI`. Hero height unchanged (min 18rem phones, 24rem sm, 38rem lg, 43rem xl); `fill` + `object-cover`, `sizes="110vw"` (covers the 1.1× zoom), first slide preloaded. CSS: 6 × 8s = 48s cycle (fade keyframes 3.333% / 16.667% / 20%, zoom to 20%, `nth-child(6)` delay 38.4s). The old hero files (`hero-pro-*.jpg`, `hero-slide-*.jpg`, `hero-banner.jpg`) are no longer referenced; left on disk. Source photos are 1672×941 (not 3840×2160): sharp up to ~1700px wide, slightly soft on very large screens. Checked: tsc + eslint clean; `/` and `/home-v1` 200; all 6 `/_next/image` URLs 200 `image/jpeg`; no old hero image referenced in the page. Files: `components/home/hero-section.tsx`, `lib/site.ts`, `app/globals.css`.
- **FAQ pages: hero follows the site's photo-hero pattern** (client: the flat navy banner didn't match the site). `/faq` and `/pros/faq` now use the same hero as How it works / Blog: full-width photo + navy gradient, approved height (17rem → 22rem sm → 38rem lg → 43rem xl), breadcrumbs, eyebrow, h1, short description, white primary + outline secondary button. Customer: `hero-home.jpg`, "Answers before you hire", Get a written estimate / Contact us. Pro: `split-provider.jpg` (`HERO_PRO_IMAGE`), "Answers for service companies", Join as a Pro / Talk to the team. The active topic name + question count moved from the banner to a heading above the questions (h2; topic cards use h3). `FaqCategoryView` takes a `hero` prop instead of `heading`. tsc + eslint clean; both pages 200 on the dev server with all 6 questions. Files: `components/shared/faq-category-view.tsx`, `app/(marketing)/faq/page.tsx`, `app/(marketing)/pros/faq/page.tsx`.
- **FAQ pages: "All questions" by default, cross links removed, tighter layout** (client: "we have multiple FAQs, why not shown"; remove the customer ↔ Pro links; fix the UI). The topic list now starts with **All questions** (default, no hash): every FAQ of that audience on one screen, one card per topic with its heading and an "Only this topic" link. Picking a topic still shows only that topic and sets `#topic`; picking All clears the hash. Removed the "Are you a Pro? Read the Pro FAQ" / "Looking to hire? Read the customer FAQ" links (`crossLink` prop gone). UI: shorter banner with a "N questions across M topics" line; less space under it; light grey page background; topics in a sticky card ("Browse by topic", active = solid navy with a count badge); questions in white cards with a round +/− icon. Checked on the dev server: `/faq` and `/pros/faq` both show all 6 questions on load; no cross link. tsc + eslint clean. Files: `components/shared/faq-category-view.tsx`, `app/(marketing)/faq/page.tsx`, `app/(marketing)/pros/faq/page.tsx`.
- **FAQ split: customer FAQ at `/faq`, Pro FAQ at `/pros/faq`, both in a category layout** (client: separate FAQ pages for customers and Pros, sorted by category, 2 columns). `/faq` now shows only `audience: customer` FAQs (the "For professionals" section is gone); new `/pros/faq` shows only `audience: provider` FAQs, with the Pro header / footer. Shared `components/shared/faq-category-view.tsx`: navy (`#003f7d`) banner with breadcrumbs, the page title (h1, small) and the active category name (large); category list on the left (sticky on desktop, horizontal scroll pills on mobile, question count per category; first category selected by default); questions on the right as an accordion with a +/− icon left of the question (several can be open; answers keep line breaks). The selected category is in the URL hash (`/faq#billing`), so it can be linked to. Categories are the admin's FAQ "Domain / Category" values that have active FAQs for that audience, in the admin's sort order. Nothing is hardcoded, so a new FAQ or category added in the admin shows up within 5 min (server fetch, `revalidate: 300`; SEO HTML + FAQPage JSON-LD). Display names are set in `lib/faq-categories.ts` (account → "Account & Profile", billing → "Billing & Payments", booking → "Booking & Requests", support → "Help & Support" …; unknown values are title-cased). If the server fetch fails, the view loads through the existing Redux FAQ slices (same `GET public/faqs?audience=`). Links: Pro header Resources "FAQ" and the footer "FAQ" on Pro pages → `/pros/faq`; `/pros` FAQ section has "See all Pro FAQs by topic"; each FAQ page links to the other one. `faq` added to `PRO_SITE_SECTIONS` (not a profile slug; skipped by the profile redirect); `/pros/faq` added to the sitemap. `components/shared/faq-page-content.tsx` is now unused (left in place). Checked on the dev server: `/faq` = Booking & Requests / Account & Profile / Billing & Payments / Help & Support (6 customer FAQs); `/pros/faq` = Account & Profile / Billing & Payments / Booking & Requests / Verification (6 provider FAQs). tsc + eslint clean. Files: `app/(marketing)/faq/page.tsx`, `app/(marketing)/pros/faq/page.tsx` (new), `components/shared/faq-category-view.tsx` (new), `lib/faq-categories.ts` (new), `lib/data/public-faqs.ts` (`fetchPublicFaqs`; `fetchFaqsForDomain` unchanged in output), `lib/pro-paths.ts`, `lib/data/pro-nav.ts`, `lib/sitemap-entries.ts`, `components/layout/site-footer.tsx`, `components/pro/pro-faq-section.tsx`.

### 2026-12-12

- **Admin: Pros by State & City search goes through the API** (client). The search box (debounced 300 ms) sends `?search=` to `GET /admin/companies/geo-breakdown`, so state code ("CO"), full / partial state name ("Texas", "colo"), any part of a city ("springs") and "Denver, CO" all work; a spinner shows in the box while it loads and the last result stays on screen. Cities found by a city search auto-open under their state, and that state's count adds up to just the matching cities; a line shows "N pros in X cities across Y states for “query” · Clear search". Copy summary copies what's shown. Refresh now asks the API for fresh counts (`fresh=1`, skips its 60s cache). State labels use the API's `fullName (code)`. Files: `admin/src/components/shared/pro-geo-breakdown.jsx`, `admin/src/store/api/companiesApi.js`.
- **Admin: "Pros by State & City" moved to its own page** (client: separate page, not on top of the Professionals list). New route `/companies/coverage` (`admin/src/pages/pro-coverage.jsx`, Professionals **view** permission, so sub-admins with Professionals access see it too); sidebar item under Catalog & Coverage, its own workspace tab, and a "Pros by State & City" button in the Professionals page header; the card is gone from the list page. `ProGeoBreakdown variant="page"` = always open, no collapse header. Sidebar items can now list `activeExclude` paths so Professionals doesn't light up on `/companies/coverage` (`admin-shell.jsx`). Saved workspace tabs on a fixed route now take the current `ROUTE_TAB_MAP` label (a tab first saved as "Company" becomes "Pros by State & City"). Files: `admin/src/pages/pro-coverage.jsx` (new), `admin/src/App.jsx`, `admin/src/pages/companies.jsx`, `admin/src/components/shared/pro-geo-breakdown.jsx`, `admin/src/lib/{navigation,workspace-tabs}.js`, `admin/src/components/layout/admin-shell.jsx`.
- **Admin panel → Professionals: "Pros by State & City" card** (boss; moved to its own page, see above). Collapsible card above the list (remembers open / closed on the device): tiles for Total / Scraped / Unclaimed / Site Pros / Active / States / Cities; a Count switch (All, Scraped, Unclaimed, Site Pros, Active); search by state or city (matching states auto-open); each State row shows its count, share bar and % and expands to its cities with their own counts (first 24, then "Show all N cities"); Expand all / Collapse all; Copy summary (plain-text breakdown for a message); Refresh. Data from the new `GET /admin/companies/geo-breakdown` (RTK `getCompanyGeoBreakdown`, refetched after 60s on revisit). Existing list, filters and actions unchanged. Files: `admin/src/components/shared/pro-geo-breakdown.jsx` (new), `admin/src/pages/companies.jsx`, `admin/src/store/api/companiesApi.js`.
- **Landing hero: house photo removed** (client: service images only, no houses). The house exterior slide is gone; the slideshow is now 5 slides (painter, living room, electrician, kitchen, plumber) on a 40s loop (8s each, same 1.6s fade + slow zoom; keyframes 4% / 20% / 24%, delays -1.6s … 30.4s). `HERO_BANNER_IMAGE` now points to `hero-pro-painter.jpg`, so `/home-v1`'s still hero no longer shows the house either. `public/images/home/hero-banner.jpg` stays on disk, unused (not deleted). Files: `components/home/hero-section.tsx`, `lib/site.ts`, `app/globals.css`.
- **Leaflet removed — every map is native Google Maps** (client: remove Leaflet and its dependencies). New `components/shared/google-map.tsx`: `<GoogleMap>` (google.maps.Map roadmap, same props as the old LeafletMap: center / zoom / showZoom / zoomPosition / scrollWheelZoom / fitBounds*; dark theme via a Google style array) plus Google-native pieces — `MapMarker` (HTML marker via OverlayView: our pills / pins / flags, anchor bottom / center / point + pixel offset, hover `tooltip`, click `popup` card, one popup open at a time, closes on map click), `MapCircleMarker`, `MapPolyline` (solid or dashed), `FitMapBounds`, `RecenterMap`, `paddedBounds` / `fitWithin`. Same key and one-time loader as the address autocomplete (`lib/google-maps.ts`). No key / script error / `gm_authFailure` → the map box shows "Map unavailable — Google Maps couldn't load right now." (page keeps working). Moved: pro profile service area (`service-area-map.tsx`, Office + city pills, labels now HTML-escaped), customer job-site map, route map (`route-location-map-inner.tsx`), worker tracking (`worker-map.tsx`: pins, flags, arrows, pings, event dots, popups), Find a Professional (`provider-map.tsx`: markers, hover, card beside marker, fit / focus / scroll-sync rules unchanged; flyTo → panTo + zoom). Deleted `components/shared/leaflet-map.tsx`, `lib/google-base-map.ts`, `lib/maps.ts` (OSM tile config), all `.leaflet-*` CSS (dark-mode + popup rules; the `.bg-white` dark exception now targets `.rs-gm-popup`); added `.rs-gm-*` marker / tooltip / popup CSS. `npm uninstall leaflet react-leaflet @types/leaflet` (lockfile has no Leaflet left). The route map still uses OSM Nominatim / OSRM for geocoding + road route (data services, not Leaflet). Checked in headless Chrome on the dev server: pro profile (7 pills, popup on Office click), Find a Professional (10 markers, card opens on click), Google blocked → "Map unavailable"; 0 `.leaflet-container` left. tsc clean; eslint clean on the map files (one old unused-var warning in the route map). Files: `components/shared/google-map.tsx` (new), `components/marketplace/{provider-map,service-area-map}.tsx`, `components/portal/{customer-location-map,route-location-map-inner}.tsx`, `components/tracking/worker-map.tsx`, `app/globals.css`, `package.json`, `package-lock.json`; deleted `components/shared/leaflet-map.tsx`, `lib/google-base-map.ts`, `lib/maps.ts`.
- **[Superseded the same day by the native Google Maps rewrite above — `lib/google-base-map.ts` deleted]** **All maps now use Google Maps (roadmap) as the base** (client). New `lib/google-base-map.ts` (`attachGoogleBaseMap`): puts a `google.maps.Map` (roadmap, no Google UI / gestures, pointer-events none) under each Leaflet map and keeps it on the Leaflet view (move / zoom / zoomanim / resize; same Web Mercator zoom levels). Leaflet keeps every marker, Office badge, circle, popup, fit-bounds and the chips, so layouts are unchanged. Same key and one-time loader as the address autocomplete (`lib/google-maps.ts`: `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` or `NEXT_PUBLIC_GOOGLE_PLACES_API_KEY`) — no second script, no new npm package. Leaflet's own credit box is hidden while Google shows (Google's "Map data / Terms" stay readable). Fallback: no key, script load error or `gm_authFailure` (Maps JavaScript API not enabled / domain not allowed / billing) → OpenStreetMap tiles + a small "Google Maps unavailable — showing OpenStreetMap" note; never crashes. Dark mode: same invert filter on the Google layer as the old tiles. Wired in `components/shared/leaflet-map.tsx` (pro profile service area, customer location, route map, worker tracking) and `components/marketplace/provider-map.tsx` (Find a Professional). Checked in headless Chrome on the dev server: pro profile + Find a Professional render Google tiles with markers / Office badge / chips; Google blocked → OSM fallback with the note. Files: `lib/google-base-map.ts` (new), `components/shared/leaflet-map.tsx`, `components/marketplace/provider-map.tsx`, `app/globals.css`.
- **Matching professionals card: cleaner, shorter, whole card clickable; Book blocked for unclaimed listings** (client). List card with photo (`ProviderCard`, used under Matching professionals): removed the right-hand column (Pricing / Quote on request / Typical start / Direct booking / Registered pro) — only View profile stays; padding p-5 → p-4, photo min height 13.5rem → 11.5rem and width w-72/lg:w-80 → w-64/lg:w-72, tighter text gaps. A click anywhere on the card (all three card variants) now opens the profile; inner links / buttons keep their own action, a caller's `onClick` still wins, selected text or clicks inside a portal don't navigate, Ctrl / ⌘ opens a new tab. Fixed Service detail page: if the provider is an unclaimed scraped listing, Book this service (logged in or not) and `?book=1` show the "Not accepting requests yet" toast instead of checkout (order dialog not rendered); same guard on the Pro profile's fixed-service catalog Book button. `PublicFixedServiceProvider` keeps the API's `isUnclaimedScrapedPro` / `isScraped` / `isClaimed`. Live check: 0 of 28 fixed services belong to an unclaimed listing today. Files: `components/shared/provider-card.tsx`, `components/marketplace/public-fixed-service-detail.tsx`, `components/marketplace/fixed-service-catalog.tsx`, `store/publicFixedServicesSlice.ts`.
- **Clean SEO Fixed Service URLs** (`/services/{category}/{service}`, e.g. `/services/handyman/general-handyman-services`). `publicFixedServicePath` (store) and the related-service / request-form / request-service redirects use the API's `seoPath`. `proxy.ts` 301s old `/services/{category}/{slug-with-suffix}` URLs, old clean keys and wrong case to the clean URL (query kept; static job pages pass through, API 404s cached 5 min). New `app/(marketing)/services/[slug]/[job]/layout.tsx`: 308 fallback + real 404 for unknown live services (static job pages untouched); `page.tsx` resolves the clean URL to the API slug and uses the canonical path for metadata / JSON-LD. Services sitemap now lists live Fixed Services at their clean URL (`GET /public/fixed-services/sitemap`). Works with an older backend (falls back to the old flow). Files: `proxy.ts`, `lib/data/fixed-service-seo-path.ts` (new), `lib/data/public-fixed-service-seo.ts`, `lib/sitemap-entries.ts`, `store/publicFixedServicesSlice.ts`, `components/marketplace/{public-fixed-service-detail,request-service-form}.tsx`, `app/(marketing)/request-service/page.tsx`, `app/(marketing)/services/[slug]/[job]/{layout,page}.tsx`.

- **Sitemap build timeout fixed** (`/sitemaps/sitemap/pros.xml` hung `npm run build` past 60 s). `app/sitemaps/sitemap.ts` is now `dynamic = "force-dynamic"` (sections built per request, not at build; API data still cached 1 h via fetch revalidate). The pros section now makes one call to the new `GET /public/professionals/sitemap` (`fetchProSitemapPaths` in `lib/data/pro-seo-path.ts`) and falls back to the old 50-per-page list paging if that endpoint is missing. Verified: `npm run build` passes (static pages in 8.8 s); on the new build pros.xml answers in ~0.7 s with 1,839 `/pros/colorado/...` URLs; old pro URLs 301 (query kept), new URLs 200 with matching canonical. Files: `app/sitemaps/sitemap.ts`, `lib/sitemap-entries.ts`, `lib/data/pro-seo-path.ts`.

- **Clean SEO Pro URLs: `/pros/{state}/{city}/{category}/{company}`** (e.g. `/pros/colorado/denver/plumbing/joes-plumbing`). Client request: SEO-friendly profile links, no ids or hashes. The API now sends `seoPath` on pros (list, detail, related, portfolio, fixed-service providers); every link, the sitemap, canonical tags and JSON-LD use it, falling back to `/pros/{slug}`. The route moved from `pros/[slug]` (+ `projects/[project]`) to one catch-all `pros/[...path]` (Next allows one dynamic folder per level): `layout.tsx` checks the Pro exists and redirects non-canonical URLs; `page.tsx` renders the profile or a project (`profile-page.tsx`, `project-page.tsx` are the old pages as helpers). **301s:** `proxy.ts` answers old `/pros/{slug}`, `/pros/{id}`, `/pros/{slug}/projects/{p}`, a Pro's old clean URL (after a move) and wrong-case URLs with a real 301 to the canonical URL (query kept; 5-min memory cache; any API failure lets the request through, and the layout then redirects with 308 or renders as before). Seeded demo Pros keep `/pros/{slug}`. Files: `proxy.ts`, `lib/pro-profile-path.ts` (new), `lib/data/pro-seo-path.ts` (new), `lib/public-paths.ts`, `app/(marketing)/pros/[...path]/*`, `lib/sitemap-entries.ts`, `lib/json-ld.ts`, `lib/types/index.ts`, `lib/data/public-professional-seo.ts`, `store/publicProfessionalsSlice.ts`, `store/publicFixedServicesSlice.ts`, `components/shared/provider-card.tsx`, `components/marketplace/{services-directory,public-professional-detail,public-fixed-service-detail,provider-projects,project-detail,request-service-form}.tsx`, `components/locations/location-sections.tsx`, `components/bot-ai/{types.ts,cards/ProviderCardCarousel.tsx}`.
- **Kitchen & Bath style library shows every style:** the "See more styles" button and the 10-per-page limit (which left empty grid slots) are gone. File: `components/ai-redesigner/kitchen-bath-sections.tsx`.
- **Landing hero: 3 contractor photos added** (painter, electrician, plumber; client's files, renamed `public/images/home/hero-pro-{painter,electrician,plumber}.jpg`). The slideshow alternates home and pro photos (6 slides) with the same cross-fade + slow zoom; the cycle is 48s (8s per slide, as before). Files: `components/home/hero-section.tsx`, `app/globals.css`.

### 2026-12-11

- **"Unclaimed listing" text removed from the /services pro cards** (client request: customers must not see it). File: `components/shared/provider-card.tsx`.
- **/services "Matching professionals" list cards match the service cards:** rating line, trade + city sentence when the bio is under 60 characters, up to 3 factual checkmarks, "Based in …" footer, and a status block on the right ("Quote on request / Unclaimed listing", or the real starting price / "Direct booking" + "Registered pro"). Unclaimed listings no longer say "Available now"; "Owner for Greeley homes." now names the trade. Rating is the listing's stored one, as on the Find a Professional cards. Files: `components/shared/provider-card.tsx`, `store/publicProfessionalsSlice.ts`.
- **/services lists every matching professional:** the page showed the first 10 and counted only those. It now shows the API's real total and a Load More button ("Showing 10 of 195"), also when there are 0 services. Several ticked services all filter the pros (was: the first only); `?service=cat_electrical` or a category name opens the right filter; the skeleton stays until the pros arrive; a sub-service nobody lists offers "Show all … professionals". Files: `components/marketplace/services-directory.tsx`, `app/(marketing)/services/page.tsx`.
- **Scraped listings show again; pending pros are hidden.** User request; API change, see the backend log.
  The "not accepting requests" toast is unchanged. Files: `lib/unclaimed-listing.ts` (comment only).

- **AI assistant: compact cards in the expanded chat.** User request: stretched pro and service cards were
  mostly empty. They now keep the small-chat card design at 20rem wide, side by side, wrapping to new rows;
  the buttons fill the card. Files: `components/bot-ai/cards/` (CarouselRail, ProviderCardCarousel, ServiceCardCarousel).

- **AI assistant: expanded chat full width again.** User request: the centered 64rem column left empty
  sides. Header, messages, quote form and input now use the whole window; option cards share the
  full row. Compact and phone views unchanged. Files: `components/bot-ai/` (BotChatWindow, BotInputBar,
  cards/CarouselRail, cards/PathChoiceCard, quote/QuoteBriefCard).

- **Pro results: only pros who can take jobs; category filter fixed.** User request. The API now hides
  unclaimed listings and matches `cat_<slug>` categories (see the backend log). Local city + service
  pages now filter pros through the API; before, they matched on category names the list never
  returns, so they always showed none. The "pros" sitemap drops unclaimed listings as a result.
  Files: `lib/data/location-routes.ts`, `lib/data/public-professional-seo.ts`, `lib/unclaimed-listing.ts` (comment).

- **AI assistant: expanded view, pro grid, responsive forms.** Client feedback.
  - Expanded chat: messages, header and input share a centered 64rem column. Pro and service cards
    become a 2-3 column grid (container queries); compact and phone views keep the swipe row.
  - "View Profile" / "Select Pro" and the quote form use normal-size buttons and a two-column form.
  - Unclaimed listings (`contactable: false`) are view only: no "Select Pro", no "Background reviewed".
  - "Skip & show pros" pill is now "Skip questions" (pros show only when asked; see the backend log).
  - Files: `components/bot-ai/{BotChatWindow,BotInputBar}.tsx`, `types.ts`, `cards/*`, `quote/QuoteBriefCard.tsx`.

- **Style lookbook: 10 per page with a centered "See more styles" button.** Client uploaded more
  styles but only 8 showed, because the page cut the list at 8. Each click adds 10; switching room
  resets to 10. Backend checked, no change needed: the public catalog returns every active style
  (12 kitchen, 6 bathroom). File: `components/ai-redesigner/kitchen-bath-sections.tsx`.

- **Designer "Which room?" toggle: primary selected pill.** User asked for it to match the lookbook
  toggle. The selected room is now primary blue with white text in a soft pill-shaped tray.
  File: `components/ai-redesigner/redesigner-steps.tsx`.

- **Kitchen & Bath hero: wider Before/After card.** Client request. Removed the 36rem cap and made
  the desktop columns 3fr / 4fr (text column at least 25rem, so it never overlaps). The card is now
  about 795px at 1900px wide (was 576px). Image height cap on desktop 400px to 440px; the 1440x810
  photos stay crisp. Hero height unchanged. File: `app/(marketing)/kitchen-bath-design/page.tsx`.

- **Shared gray lightened to `#f1f5f9`; desktop bot dim halved.** The user found `#e3e6ea` still
  too dark, with the bot both open and closed. `--backdrop-gray` is now `#f1f5f9` (01–07 step boxes
  and "Built for homeowners"). The bot overlay on desktop is `sm:bg-slate-900/5`, was `/10`; mobile
  is unchanged. Dark mode token unchanged. Files: `app/globals.css`, `components/bot-ai/BotModal.tsx`.

- **Shared gray set to `#e3e6ea` (user pick).** Pixel sampling of the live-site screenshot with
  the bot open showed `#d5d7d9`: the old `black/15` overlay over white. That shade had already been
  rejected as too dark. `--backdrop-gray` is now `#e3e6ea`, which is exactly how the page looks
  behind the new `slate-900/10` bot backdrop. The 01–07 step boxes, the "Built for homeowners"
  section and the bot dim now share one cool tone. The bot backdrop is kept at `slate-900/10`.
  Dark mode, the 12 pro cards and the hidden section are unchanged. File: `app/globals.css`.

- **Shared gray set to cool `#eef2f6`; bot backdrop lightened.** `--backdrop-gray` changed from
  `#e5e7ea` (too heavy and muddy) to `#eef2f6`, a crisp, cool-tinted light slate like the live site.
  It applies to the 01–07 step boxes and the "Built for homeowners" section. The customer bot's
  overlay now uses `bg-slate-900/25` (mobile) and `sm:bg-slate-900/10` (desktop) instead of
  `bg-black/30` and `sm:bg-black/15`. It is a subtle, clean, cool dim, with no muddy gray. Dark
  mode, text contrast, the 12 pro cards and the hidden "Peace of mind" section are unchanged.
  Files: `app/globals.css`, `components/bot-ai/BotModal.tsx`.

- **Shared gray set to a balanced `#e5e7ea`.** `--backdrop-gray` changed from `#eff1f3`, which the
  user found too pale next to the dimmed backdrop shown when the bot is open. The new tone is
  lighter than `#d5d7d9` and clearly off-white. It applies to the 01–07 step boxes and the
  "Built for homeowners" section. Text contrast, dark mode (`#1e293b`), the 12 pro cards and the
  hidden "Peace of mind" section are unchanged. File: `app/globals.css`.

- **Shared gray lightened again: `--backdrop-gray` → `#eff1f3`.** The user found `#dfe1e4` too
  dark. Earlier tries: `#d5d7d9` (exact bot backdrop), `#e8eaed`, `#dfe1e4`. This is a very soft
  neutral gray for the 01–07 step boxes and the "Built for homeowners" section. Dark mode is
  unchanged. File: `app/globals.css`. `tsc` OK, `next build` exit 0.

- **Shared gray set to `#dfe1e4`** (user's pick). The exact bot backdrop tone, `#d5d7d9`, sampled
  again from the user's FAQ screenshot with the bot open, was too dark; `#e8eaed` was too light.
  The midpoint applies to the 01–07 step boxes and the "Built for homeowners" section. Dark mode is
  unchanged. File: `app/globals.css`. `tsc` OK, `next build` exit 0.

- **Lighter shared gray: `--backdrop-gray` `#d5d7d9` → `#e8eaed`** (user review: too dark and heavy in
  the browser). This affects the 01–07 step summary boxes and the "Built for homeowners" section on
  the landing page, now light and airy whether the bot is open or closed. Text contrast improves
  (muted text is now about 5.5:1). Dark mode is unchanged (`#1e293b`). The 12 pro cards and the
  hidden Peace of Mind section are untouched. File: `app/globals.css`. `tsc` OK, ESLint 0 errors,
  `next build` exit 0.

- **Landing: soft-gray step cards + homeowners section, 12 pro cards, Peace of Mind section
  hidden.** User request, with screenshots of the open customer bot.
  - **Color:** new token `--backdrop-gray: #d5d7d9`, exposed as `bg-backdrop-gray`. That is the
    exact tone the page takes behind the open customer bot (`BotModal` overlay `sm:bg-black/15` over
    `--background`), sampled from the user's screenshot. Dark mode maps it to `#1e293b` (same as
    `--muted`), and both places also keep their old `dark:` tint, so dark mode looks as before.
    - The 01–07 step summary boxes ("Plumbing — Select the category…", "Request sent", "3 local
      pros", …) use `bg-backdrop-gray` (was `bg-muted/70`). The text stays `text-primary` /
      `text-muted-foreground`, about 4.5:1.
    - The "Built for homeowners" section (`FeaturedProvidersSection variant="homeowners"`) uses
      `bg-backdrop-gray` (was the tone="muted" `bg-muted/60`). The default variant (`/home-v1`) is
      unchanged.
  - **12 pro cards (3 rows of 4 on desktop; 2 columns on tablet, 1 on phone):**
    `HOMEOWNERS_PROVIDERS_LIMIT` goes from 8 to 12. The list API's default page size is 10, so
    `fetchPublicProfessionals` now takes an optional `limit` for a fresh load. The landing page asks
    for 12; everyone else still gets 10.
    - The cache reuses a loaded list only if its page size covers the caller, or there's no next page.
    - Appends keep the loaded page size, so pagination stays consistent.
    - The backend caps at 100.
  - **"Built for your peace of mind — Hire With Confidence. Stay in Control.":** commented out on
    the landing page (the JSX and its import), with a restore note. The component file is kept.
  - Files: `app/globals.css`, `components/home-concepts/peace-of-mind-timeline.tsx`,
    `components/home/featured-providers-section.tsx`, `store/publicProfessionalsSlice.ts`,
    `app/(marketing)/page.tsx`.
  - Verified: `tsc` OK; ESLint 0 errors (2 old exhaustive-deps warnings in
    featured-providers); `next build` exit 0; the compiled CSS has both `--backdrop-gray` values and
    the utility. Not checked in a browser (bot open/closed, 12 cards).

- **Landing hero: 3-image cinematic backdrop (cross-fade plus slow zoom, no slide).** User request,
  landing page only.
  - **Images:** the existing house exterior (`hero-banner.jpg`, 3200 px, unchanged) plus two new local
    photos:
    - `public/images/home/hero-slide-living.jpg`: sunlit living room, 2560×1920, Unsplash
      photo-1600210492486.
    - `public/images/home/hero-slide-kitchen.jpg`: light open-plan kitchen, 2560×1707, Unsplash
      photo-1600585152220.
    The repo had no other high-res landscape interior (the rest were portrait, at most 1400 px, or
    showed a pro at work), so these were added. No existing image was changed.
  - **Motion:** pure CSS (`@utility hero-slide` + `hero-slide-fade` / `hero-slide-zoom` keyframes in
    `app/globals.css`), with no JS or hydration.
    - A 24s loop: each photo holds about 8s, then cross-fades over 1.6s (opacity, ease-in-out).
      Meanwhile it slowly zooms from 1.02 to 1.1 (linear; `will-change: transform, opacity`). The
      zoom resets only while the photo is invisible.
    - No translate or slide at all.
    - Slide 1 is fully visible on first paint (negative delay); slides 2 and 3 stay hidden until
      their turn.
    - `prefers-reduced-motion: reduce` turns the animation off and shows slide 1 only.
  - **Quality:** `object-cover` with a per-photo focal point. `sizes="110vw"` so the 1.1× zoom
    still gets a sharp source. Only slide 1 is preloaded.
  - **Unchanged:** the existing navy scrim and gradients (copy stays readable on all three), the
    38 / 43rem height, the search dock and all other sections.
  - **Scope:** `HeroSection` gets an opt-in `slideshow` prop, passed only by
    `app/(marketing)/page.tsx`; `/home-v1` keeps the single photo.
  - Files: `components/home/hero-section.tsx`, `app/(marketing)/page.tsx`, `app/globals.css`, and
    the 2 new images.
  - Verified: `tsc` OK, ESLint clean, `next build` exit 0, and the compiled CSS contains the slide
    and reduced-motion rules. Not checked in a browser.

- **Shared hero height reduced by 2rem: now 38rem desktop / 43rem wide** (user review of the
  45rem version). This applies to Home, Get a quote, Request service, Blog / Pro blog, How it works,
  Kitchen & Bath and the Pro landing, all with the same values (`lg:(min-)h-[38rem]
  xl:(min-)h-[43rem]`). Kitchen & Bath content plus padding still fits inside, so all heroes stay
  identical. The files are the same as the entry below. `tsc` OK, `next build` exit 0.

- **All photo heroes share one height: 40rem desktop / 45rem wide (matches Kitchen & Bath).**
  - **Why:** the user saw that Kitchen & Bath (padding + content, about 45rem) was taller than the
    home hero (fixed 40rem). They want every hero the same, and the Kitchen & Bath height is the
    approved one.
  - **Home:** `lg:h-[40rem] xl:h-[45rem]`.
  - **Quote / Request service / Blog / How it works:** `lg:min-h-[40rem] xl:min-h-[45rem]`.
  - **Kitchen & Bath:** now pinned with the same min height (`lg:min-h-[40rem] xl:min-h-[45rem]`,
    `content-center`). Padding is reduced to 16 / 20 so the min height sets the height, not the
    content; it looks the same as before.
  - **Pro landing (no-screenshot variant):** `lg:flex lg:min-h-[40rem] lg:items-center
    xl:min-h-[45rem]`; the Container gets `w-full`. The screenshot variant is unchanged.
  - Phone and tablet sizes are unchanged. No images were touched.
  - Text-only heroes (Contact, Pro SEO) keep their padding; they have no photo banner.
  - `tsc` OK, ESLint clean, `next build` exit 0.

- **Hero banners one step taller: the client-approved height.** The user asked for "a little more"
  after reviewing the first increase, then confirmed this matches the client's reference look (a
  premium full-width photo hero that fills most of the first screen). Treat these sizes as the
  baseline. Only spacing changed; the images are untouched.
  - **Home:** `sm:h-[24rem] lg:h-[36rem] xl:h-[40rem]` (was 22 / 32 / 35rem).
  - **Photo heroes:** `sm:22rem lg:30rem xl:34rem` (was 21 / 27 / 30rem).
  - **Pro landing:** `lg:pt-36 lg:pb-40 xl:pt-44 xl:pb-48`; the screenshot variant gets
    `lg:pt-32 xl:pt-40`.
  - **Kitchen & Bath:** `lg:py-28 xl:py-32`.
  - **Contact:** `lg:py-24`. **Pro SEO pages:** `lg:pt-12 lg:pb-24`.
  - Banners are still wider than each photo's aspect ratio, so the extra height adds no upscaling.
  - Same files as the entry below. `tsc` OK, `next build` exit 0.

- **Taller hero banners across the site** (user request): a grander, more spacious hero on large
  screens. Only height and vertical padding changed; images, overlays, copy, nav, colors and the
  search dock are untouched.
  - **Home (and /home-v1):** `sm:h-[22rem] lg:h-[32rem] xl:h-[35rem]` (was 20 / 26 / 28rem). The
    `pb-18` bottom padding still clears the overlapping search dock (`-mt-16`).
  - **Photo heroes (Get a quote, Request service, Blog / Pro blog, How it works):** min height
    `sm:21rem lg:27rem xl:30rem` (was 19 / 21rem). The image wrapper and Container stay in sync.
  - **Pro landing (`ProHero`):** `lg:pt-32 lg:pb-36 xl:pt-36 xl:pb-40` (was `lg:pt-24 lg:pb-28`). The
    screenshot variant only gets more top padding (`lg:pt-28 xl:pt-32`), so the overlapping
    screenshot stays where it was.
  - **Kitchen & Bath Design:** `lg:py-24 xl:py-28` (was 16 / 20).
  - **Text heroes (Contact, Pro trade and city SEO pages):** `lg:py-20` / `lg:pt-10 lg:pb-20`.
  - **Images:** none replaced or re-encoded. All keep `fill` + `object-cover`, their existing focal
    position and `sizes="100vw"`. Every banner is still wider than the photo's aspect ratio, so
    the scale is set by the viewport width and the extra height doesn't upscale them further.
    The Kitchen & Bath (1280 px) and Pro (1400 px) photos were already upscaled on viewports
    wider than their width, before this change.
  - Phone and tablet sizes are unchanged except the `sm` step on photo heroes (+2rem).
  - Files: `components/home/hero-section.tsx`, `components/marketplace/quote-hero.tsx`,
    `components/marketplace/request-service-hero.tsx`, `components/blog/blog-hero.tsx`,
    `components/home/how-it-works-content.tsx`, `components/pro/pro-hero.tsx`,
    `components/pro/pro-seo-landing.tsx`, `app/(marketing)/kitchen-bath-design/page.tsx`,
    `app/(marketing)/contact/page.tsx`.
  - Verified: `tsc` OK, ESLint clean on the edited files, `next build` exit 0. Not checked in a
    browser.

### 2026-12-09

- **Find a Professional + Pro Profile UI polish** (user request, with screenshots).
  - **Directory cards:** the outer border is slightly darker (`border-border-card`, #cbd5e1 light /
    #3b4b61 dark, instead of the soft border), passed through the `className` prop, so only the
    directory changes; the Job detail and map-popup cards keep the soft border.
  - **"Hide Map" / "Show Map":** capital M; the primary filled button (was outline) so it stands out
    from Sort; `h-9` (was `h-10`).
  - **Sort:** `data-[size=default]:h-9` (was 40 px; a plain `h-9` loses to the select's own size rule).
  - **Pro Profile:** the divider under "Business information" and "Get a written estimate" uses
    `border-border-soft` (#e2e8f0). Outer card borders and button borders are unchanged.
  - **Lint fix:** in `provider-profile.tsx`, `live?.coverageAreas` / `live?.areaLabels` are hoisted
    into locals for the `areaItems` memo. This fixes the existing React-compiler
    "preserve-manual-memoization" error with no behavior change.
  - **Verified:** `tsc` OK; ESLint 0 errors (4 old warnings in `category-explorer.tsx`); `next build`
    exit 0.
  - Files: `components/marketplace/category-explorer.tsx`, `components/marketplace/provider-profile.tsx`.

- **Material pricing UI: no expiry labels, no "Home Depot" text, fields lock while a price loads** (user request).
  - **Admin → Material Costs (`admin/src/pages/material-costs.jsx`):**
    - The Freshness column shows "Checked <date>" (or "Edited <date>") instead of "Expires <date>".
    - Badges are Up to date / Re-check due / No price yet / Admin price. Show filters: No price yet, Up to date, Re-check due.
    - Dialog: "Last checked" and "Weekly sync" replace "Expires"; "Supplier price" replaces "Home Depot price"; "View product" link; unpriced rows stay listed.
    - Home Depot text was removed from the page description, the navigation and the permission descriptions.
  - **Webapp: no "Home Depot" label anywhere.**
    - The tag under Cost reads "Catalog price".
    - The suggestion rows show "Catalog price".
    - The button is "Fetch Material Costs", and its toasts, the Co-pilot card's cost line and its tooltips use neutral wording.
  - **Price lookup lock:**
    - While a material line's price lookup runs, its Cost, Profit % and Price inputs are disabled, with a spinner and a "Fetching the material price…" tooltip. They re-enable as soon as the lookup ends (found, not found, timed out or failed).
    - The Co-pilot card's Rate locks the same way.
    - Client timeout is 12 s; the server answers within 9 s.
    - A timed-out ("pending") line stays unpriced and the next blur asks again (by then the price is in the DB).
  - **No silent skips:** one-word materials are now sent too (previously 2+ words were required). The server decides what is too vague to price, at no credit cost.
  - **Checks:** `tsc` passes, eslint is clean (pre-existing `_drop` warning only), and `next build` passes. Admin eslint and `vite build` pass.
  - **Files:** `components/portal/line-items-editor.tsx`, `use-material-auto-price.ts`, `material-suggest.tsx`, `estimate-v2/fetch-home-depot-costs-button.tsx`, `estimate-v2/new-estimate-workspace-view.tsx`, `pro-assistant/estimate-draft-card.tsx`, `lib/api/material-pricing-client.ts`; admin `src/pages/material-costs.jsx`, `src/lib/navigation.js`, `src/lib/permissions.js`.


- **Material suggestion pick: instant fill with no extra API call; the price follows the new material** (user request, screenshot: after a pick, the old faucet price $151.38 stayed and a lookup spinner ran).
  - **Priced suggestion:** description, Cost and Price are filled at once, with no lookup call (the job-ZIP re-check was removed).
  - **Suggestion with no saved price:** exactly one lookup runs (DB first, Home Depot on a miss).
  - **Price rule:** a price that came from the old material (empty, filled by us, equal to the old cost, or cost × profit %) follows the new cost and keeps the Pro's profit % on estimate spreadsheet lines. A hand-typed price stays, and only the profit % follows.
  - **Unpriced pick:** the old material's cost and its derived price are cleared while the lookup runs. The kept profit % is re-applied when the price arrives.
  - **Co-pilot draft card:** a derived rate follows the pick; a typed rate stays.
  - **Files:** `components/portal/use-material-auto-price.ts`, `components/portal/line-items-editor.tsx`, `components/portal/material-suggest.tsx`, `components/pro-assistant/estimate-draft-card.tsx`.
  - **Checks:** `tsc` passes, lint is clean (pre-existing `_drop` warning only), and `next build` passes.


- **Material autocomplete on estimate, template and Co-pilot material lines, with the price filled on pick** (user request).
  - **Dropdown (`components/portal/material-suggest.tsx`, new):** typing at least 2 characters in a material description opens it, after a 180 ms debounce, with a skeleton or "Searching…" while the API runs. Rows are grouped by trade ("Plumbing", "Toilet repair", "Other trades"). Each row shows the name, the Home Depot title or brand, and the price with its zip, or "Price on select". Arrow keys move the highlight, Enter or click picks, and Escape closes only the list (caught before a surrounding dialog sees it). Free text is never blocked: Enter only picks a highlighted row.
  - **Portal behaviour:** the list is portaled with fixed position, so table cells and dialogs don't clip it. It uses the `data-searchable-select-menu` marker, so dialogs don't treat a click on it as outside.
  - **Client cache:** results are cached for 60 s per query + trade (`suggestMaterials` in `lib/api/material-pricing-client.ts`).
  - **Estimate builder and Create-estimate dialog (`LineItemsEditor`):** suggestions are scoped to the line's section, then the estimate's category / sub-category, using the existing `materialPricing` context.
    - Picking a priced item fills the description and Cost. While the price is still the automatic one, Price is filled too with 0% profit; a typed price is kept and only the profit % follows.
    - A pick without a saved price, or priced for another zip, runs the job-site lookup at once (DB first) with the spinner. A pick never wipes a saved price when that lookup misses.
    - The new `applySuggestion` in `use-material-auto-price.ts` cancels any lookup still running for the old description. A later blur doesn't re-fetch.
  - **Templates:** the template editor passes its category and sub-category, so it gets suggestions and auto-price. Only the price is saved, and it is filled on pick when empty.
  - **AI Co-pilot estimate draft:** material lines get the same dropdown (trade = the card's category / sub-service, zip from the chosen customer's address). A priced pick fills the internal cost and the rate (only if the rate is empty). Otherwise one `/lookup` call runs, with a spinner in Rate, and an answer for an older pick is dropped.
  - **Unchanged:** quantity and price stay editable everywhere, and labour / equipment lines, locked estimates, jobs and invoices get no suggestions.
  - **Checks:** `tsc --noEmit` passes and the touched files lint clean (one pre-existing `_drop` warning).
  - **Files:** `components/portal/material-suggest.tsx`, `components/portal/use-material-auto-price.ts`, `components/portal/line-items-editor.tsx`, `components/portal/views/estimate-templates-view.tsx`, `components/pro-assistant/estimate-draft-card.tsx`, `lib/api/material-pricing-client.ts`, `components/api/ApiRoutesFile.ts`.


- **Admin tables show loading on every search / filter / page fetch.** Material Costs showed old rows (or nothing) while a search was running; it now shows the table loading state while the user types (debounced search not sent yet) and during every fetch. Same fetch-loading fix on AI Pricing, Premium (payments + subscribers) and Pro Wallets. Files: `admin/src/pages/material-costs.jsx`, `ai-pricing.jsx`, `premium.jsx`, `pro-wallets.jsx`.

- **Admin Material Costs: search placeholder** now reads "Search material, category, price, SKU or ZIP…" (backend search extended to category names and price). File: `admin/src/pages/material-costs.jsx`.

- **Admin Pro Overview — grid rows instead of stretched columns; one loading skeleton.**
  - The Overview is now rows of matching cards at their natural height (nothing stretched to fill a column): Business profile | Account · Activity Summary (all tiles in one row) · About + Coverage | Working hours · Premium | Wallet · Services + Payment Methods | Jobs you offer (two-column list) · Gallery · Portfolio. Previously "Jobs you offer" was stretched to fill an empty column.
  - Loading: the page now fetches the profile alongside the record and shows one skeleton (tab bar + the Overview's rows) until both are in — no second, differently shaped skeleton. The header no longer flashes "Professional Detail / Pending / Inactive" while loading (title placeholder; badges and actions appear once loaded).
  - Files: `admin/src/components/admin-detail/company-business-profile.jsx`, `admin/src/pages/company-detail.jsx`.

- **Admin Pro Overview: Premium + wallet, coverage count, layout; webapp rating/team-size/map fixes.**
  - Admin Overview coverage chips now list one chip per covered city ("Austin, TX"), the same rows as the editor's Coverage card (was showing every neighborhood, e.g. 8 chips vs 3 cities).
  - Admin Overview gains the Pro's "Premium Business Profile" card (Standard/Premium, price, expiry / renewal / given-by-admin, wallet balance, Premium payments list) with Give Premium / Add days / End Premium (same dialogs as Finance → Premium, now exported) and the "Current wallet balance" card (money in / out breakdown, awaiting-confirmation note, link to the full ledger). Columns rebalanced and the last card in each column fills down — no empty space.
  - Team size: a saved value outside the list (e.g. "2-10" from imports) now shows instead of a blank select, in the Pro editor and the admin editor; admin maps the "Just me" default to its option; placeholder "Select team size". No data rewritten.
  - Customer side: the rating no longer says "Google" (profile header pill, reviews summary "N reviews", card tooltip "Business rating").
  - Map popup "Request Quote" was blue text on the blue button: the default Button has no `data-variant`, so the popup CSS now also matches `a[data-slot="button"]:not([data-variant])`.
  - Files: `admin/src/components/admin-detail/company-business-profile.jsx`, `admin/src/components/admin-detail/company-premium-wallet.jsx` (new), `admin/src/pages/premium.jsx`, `admin/src/pages/company-profile-edit.jsx`, `admin/src/store/api/companiesApi.js`, `admin/src/store/api/financeApi.js`, `request_service_webapp/components/portal/views/profile-view.tsx`, `components/marketplace/provider-profile.tsx`, `components/marketplace/provider-reviews.tsx`, `components/shared/provider-card.tsx`, `app/globals.css`.

- **Admin — Pro detail & editor now match the Pro's own screens.**
  - Company detail header: "Back to professionals" is now an icon-only round back button left of the title (`PageHeader` gained `onBack` / `backLabel`).
  - Overview tab rebuilt to mirror the Pro's Business Profile page: Business profile card (owner, role, phone, email, address, website), About the company with years / team / Licensed / Insured chips, Coverage areas ("Neighborhood · City, ST"), Working hours, Services, Jobs you offer, Main business gallery (banner + photos, "N of 7"), Project portfolio table. Each card links to the matching editor step. Admin-only Account (owner link, status, plan, rating, identity, slug, dates), Activity Summary and Payment Methods stay in the right column.
  - Editor Hours step: Pro-style rows — "Open" checkbox, two 15-minute time dropdowns (12-hour labels, stored "HH:mm"), "Closed" text when off, warning when closing ≤ opening.
  - Editor Portfolio step: Pro-style "Add portfolio project" form (title, category → subcategory, description, "Upload photos" dropzone, cover / remove) and a "Project portfolio" table (thumb, title, description, category, subcategory, status, Show/Hide, edit, delete) with search and CSV export. Subcategory is now saved (API already supported it).
  - Editor loading skeleton tightened: real step labels and actions inside cards, no empty band between header and form.
  - Files: `admin/src/components/layout/logo.jsx`, `admin/src/pages/company-detail.jsx`, `admin/src/components/admin-detail/company-business-profile.jsx` (new), `admin/src/pages/company-profile-edit.jsx`.
- **Admin Material Costs edit dialog cleaned up** (user: "what is this"). Files: admin/src/pages/material-costs.jsx.
  - The header shows the product name (falls back to the search text). The card shows "Estimate search" + the query.
  - "Home Depot price" shows the current price on API rows; it showed "—" before because only admin-overridden rows store `apiUnitCost`.
  - Admin price and Note fields are top-aligned: flex columns + `items-start`, where a stretched grid had pushed the price input below its label.
  - Removed 10 fake `qamxd923v6…` / `qamxd93j14…` rows (SKU Q1SKU, mocked prices) from `material_cost_cache` on cluster0.cirxmlq, with the user's OK. My 2026-12-07 QA "aborted transaction" runs had actually written them. Only those 10 `_id`s were deleted; 10 real rows remain. Note: `.env` now points to cluster0.cirxmlq (switched 2026-12-09); the 96-row Colorado seed is on the previous cluster0.gykyn8t.
- **Admin Coverage card now uses the Pro's "Add service area" dialog** (user request: same as the Pro side).
  - "Add service area" opens a dialog: a searchable State picker (defaults to the Pro's business state), then a searchable multi-select of every city in that state (`GET /public/us-cities?state=XX&limit=5000`, the same list as the Pro dialog; ZIP Code counts show in the menu). The button reads "Add city" / "Add N cities".
  - Adding saves right away (POST `/admin/companies/:id/service-areas`), like the Pro side. × on a chip asks for confirmation, then removes the city right away (DELETE …/:areaId).
  - Only the coverage rows update locally, so unsaved edits on other steps are kept.
  - This replaces the earlier autocomplete + save-on-Update version; the unused `regionsOnly` autocomplete mode was removed.
  - Files: admin/src/pages/company-profile-edit.jsx (`CoverageSection`, `AddServiceAreaDialog`), admin/src/store/api/companiesApi.js (`getUsStateCities`), admin/src/components/shared/google-address-autocomplete.jsx.
- **Admin Pro editor: working Coverage card; skeleton loaders** (user request). Files are in admin/ (no separate admin log).
  - Coverage card (`pages/company-profile-edit.jsx`, Business step):
    - Admins add a city or ZIP Code with the City/ZIP autocomplete (new `regionsOnly` mode in `components/shared/google-address-autocomplete.jsx`: `(regions)` predictions, never businesses).
    - Cities can be removed with × on each chip. New chips are marked "New"; duplicates are refused.
    - Changes are part of the form and save with Update / Submit, like the other fields: removed cities → DELETE `/admin/companies/:id/service-areas/:areaId`; added cities → POST `/admin/companies/:id/service-areas { state, cityNames }`, one call per state. The profile is then refetched.
    - New RTK mutations: `addCompanyServiceAreas`, `deleteCompanyServiceArea` (`store/api/companiesApi.js`).
  - Loaders: the top-left "Loading profile…" text is replaced with `ProfileEditorSkeleton`, shaped like the header, step bar, actions and Account form. The Services jobs list, the Portfolio grid and the company-create jobs list use skeletons instead of "Loading…" text (`pages/company-create.jsx`).
  - Audit: every other admin page already loads with skeletons (tables, detail pages, dashboard) or centered spinners (`CenteredSpinner` / `TabLoading`, comments, reviews, users, chat panes). Spinners left inside buttons and toggles are action feedback, not page loaders.
  - Verified read-only against the live DB, with a script that blocks every DB write:
    - Mian Home Services' profile and coverage (Round Rock, Austin) load.
    - City lookup and body/param validation behave as expected, and both new routes are registered.
    - Pro search (Austin, TX) returns results, and a material-cost cache lookup returns the stored price with no SerpApi call.
    - No live edit-and-revert test was run (live DB).
- **Admin Professionals list: Email column** (user request). New sortable "Email" column after Address. The email is a mailto link, with "—" when there is none; unclaimed placeholders are already blanked by the API layer. It is included in search and CSV export. Files: admin/src/pages/companies.jsx; backend allows `sortBy=email` (see backend log).

### 2026-12-08
- **Admin editor: Work email always editable, unclaimed listings included** (user request). Removed the "No email yet" / "Set when the business owner claims this listing" state; placeholder `name@company.com`. Backend: see backend log. Files: admin/src/pages/company-profile-edit.jsx.
- **Location search: no businesses; fake unclaimed emails hidden; Pro profile fields optional and email editable; admin placeholders and pointer cursor** (user request).
  - Autocomplete (`components/shared/google-address-autocomplete.tsx`): City/ZIP search fields (`preferCityDisplay` / `preferCityZipDisplay`) ask Google for `(regions)` only (cities, ZIPs, states, areas). Street-address fields ask for `geocode` (addresses only). Any `establishment` / `point_of_interest` prediction is also dropped. The server proxy `app/api/google-places/route.ts` uses `types=geocode` with the same filter.
  - Placeholder emails: new `lib/placeholder-email.ts` (`isPlaceholderEmail`, `displayEmail`, `scrubPlaceholderEmails`). Every axios response (`components/api/apiFuntions.ts`) and the server fetchers (`lib/data/public-professional-seo.ts`, `claim-businesses.ts`, `public-fixed-service-seo.ts`) blank any `…@unclaimed-listing.invalid` value, so it never renders. JSON-LD omits it (`lib/json-ld.ts`).
  - Pro editor (`components/portal/views/profile-view.tsx`):
    - Name, company and gallery are no longer required on Next, Update or Submit. A blank company name keeps the saved one.
    - Work email is editable (with a placeholder) and saves through PUT /provider/profile, which also changes the sign-in email. A typed email must be valid.
    - `billing-settings-view.tsx` hint now points to where the email can be changed.
  - Admin (in `admin/`; no separate admin log):
    - The same email scrub runs in `store/api/baseQueryWithReauth.js` and `api/apiFunctions.js` (`lib/placeholder-email.js`). The autocomplete uses `geocode` and drops businesses.
    - `pages/company-profile-edit.jsx`: placeholders on all inputs; no required-field gates; Work email is editable and sent to PUT /admin/companies/:id/account. It is disabled with "No email yet" for unclaimed listings.
    - `index.css`: global `cursor: pointer` for buttons, links and other clickable controls (Tailwind v4 had dropped it); disabled controls get `not-allowed`.
- **Pro card follow-up: distance and Verified on the right, capitalized places, darker coverage text** (user request).
  - The location row and the rating row use `justify-between` again: location on the left with the distance pill on the right; rating on the left with Verified on the right.
  - New `capitalizeWords()` capitalizes the first letter of each word in the location and the covered names ("mobile, AL" → "Mobile, AL"); letters already capitalized stay as they are.
  - The "Covers …" text is now `text-foreground` (black) instead of 80% opacity.
  - tsc 0 errors, eslint clean, `next build` passes. File: `components/shared/provider-card.tsx`.
- **Pro card: header with the category under the name, left-aligned rows, covered city names** (user request and follow-up).
  - **Header:** the logo and name align to the top, and the category chip sits directly under the name. Previously the chip was pushed to the right edge, or sat in the location row on the logo card.
    - Follow-up fix: the name is now one line with the full name on hover (was 2 lines reserved), which removes the empty gap above the chip. Logo, name and chip are one block of the same height on every card.
  - **Rows:** they flow from the left with one gap and nothing is pushed to the right edge.
    - Location, then the distance pill (both card variants; the distance no longer shows on the coverage row).
    - Rating or "No reviews yet", then Verified.
    - Coverage: "Covers Denver, Boulder, Aurora..." with up to 3 names and "..." when there are more. It falls back to "Covers N ZIP codes" only when the listing has no names.
  - **Area names:** new `Provider.coverageAreaNames`, mapped in `publicProfessionalsSlice`. It is built from coverage cities, named neighborhoods (a ZIP-only title uses its city), operating cities, then known ZIP area names; ZIPs and ids are skipped.
  - Buttons, the soft border and spacing are unchanged.
  - tsc 0 errors, eslint clean on the changed files, `next build` passes. Files: `components/shared/provider-card.tsx`, `store/publicProfessionalsSlice.ts`, `lib/types/index.ts`.
- **Manual estimate: "closest cached size" hint, never auto-applied.** When a material's exact size has no Home Depot price (no match, or the live lookup can't run), the backend's `closest` result shows under the description: "No exact price for this size. Closest cached size: 12 in. x 24 in. porcelain floor tile ($34.27) — not applied." (`data-testid="material-size-hint"`). The Cost and Price fields stay blank for the Pro. The hint clears on the next lookup for that line. Files: `components/portal/use-material-auto-price.ts`, `line-items-editor.tsx`, `lib/api/material-pricing-client.ts`. tsc 0 errors, `next build` passes.
- **Manual estimate: material price auto-fill when a material description loses focus.**
  - New hook `components/portal/use-material-auto-price.ts` is opt-in through the `materialPricing` prop on `LineItemsEditor` / `SectionedLineItemsEditor`. It is on in the estimate workspace (fills **Cost**, spreadsheet) and the Create Estimate dialog (fills **Price**), and off for jobs, leads and locked views.
  - On blur it calls the existing DB-first `lookup-lines` (job-site ZIP, customer address, trade) for that one line. When the line has no price, or a price this hook filled, the price follows the cost at 0% profit; a price the Pro typed is kept and the profit % follows.
  - It is fast and safe:
    - descriptions are normalized, and unchanged, already-priced or in-flight ones are skipped;
    - it never fetches over a cost the Pro typed;
    - each line has a request token, so only the latest answer applies;
    - the answer is dropped if the description changed, the line was removed or a cost was typed meanwhile;
    - "no match" clears only a Home Depot cost left from the previous description.
  - A spinner shows on the Cost or Price field while the lookup runs (`data-testid="material-price-spinner"`, `aria-busy`).
  - Files: `components/portal/use-material-auto-price.ts` (new), `line-items-editor.tsx`, `estimate-v2/sectioned-line-items-editor.tsx`, `estimate-v2/new-estimate-workspace-view.tsx`, `create-work-dialogs.tsx`. tsc 0 errors; eslint shows no new findings.
- **Fix: landing (logo) Pro card squeezed its rating row.** "No reviews yet" was cut to "reviews" and the distance pill wrapped ("1,263 mi / away"), because the logo variant put the distance in the rating row beside Verified.
  - Now that variant shows the distance at the right of the coverage row.
  - The distance pill, "No reviews yet" and the Verified badge are `whitespace-nowrap` + `shrink-0`, so they never wrap or get crushed; the coverage text truncates instead.
  - tsc, eslint and `next build` pass. File: `components/shared/provider-card.tsx`.
- **Location input: × clear button (shared), immediate reset on Find a Professional.** Client request: clearing needed deleting the text and clicking outside.
  - `GoogleAddressAutocomplete` (shared by the landing search bar, Find a Professional and the portal address fields) shows a small × whenever the field has a value; it sits left of the crosshair, or at the edge when that is hidden.
  - The × is `type="button"` (never submits), and its pointer-down is kept from the input, so the suggestion menu, the blur timer and the GPS button aren't triggered.
  - It clears the text and the suggestions, calls `onChange("")` (both search bars already clear the Redux location on an empty value), then the new optional `onClear`, and refocuses the field.
  - Find a Professional `onClear`: clears the location (text, coordinates, city / state / ZIP), so the list refetches page 1 with no location filter at once. It also removes the location from the URL (`router.replace`, keeping service / job), so a refresh doesn't bring it back, and refits the map.
  - Landing search: the × clears the selected location, ready for a new one or a Search with no location.
  - tsc, eslint (no new findings) and `next build` pass. Files: `components/shared/google-address-autocomplete.tsx`, `components/marketplace/category-explorer.tsx`.
- **Find a Professional: softer page borders; Pro card medium spacing.** Client feedback: the dividers were too dark and the card too cramped.
  - Borders: the lines under the filter bar and the results header, the filter footer and the map divider use `border-border-soft` (#e2e8f0, as on the Pro estimate views) instead of the default `--border` (#969fab).
  - Card: title → metadata group and metadata group → buttons are 12px each (`gap-3`); the location / rating / coverage rows are 6px apart (`gap-1.5`, a medium step between the earlier 24px+6px rows and the 0px gap). Verified badge, distance pill, coverage text and card border are unchanged.
  - tsc, eslint (card clean, explorer no new findings) and `next build` pass. Files: `components/marketplace/category-explorer.tsx`, `components/shared/provider-card.tsx`.
- **Pro card spacing: tight metadata rows, equal gaps above and below them.** Client feedback.
  - Location (`Serves …` + distance pill), rating (+ Verified, unchanged) and coverage are now one group of 22px rows with no gap between them (previous: 24px rows + 6px gaps).
  - The title → group gap stays as it was (the card body's `gap-1.5`). The group → buttons gap now matches it (the extra `pt-1` above the buttons is removed).
  - The home "logo" variant's location + category row moved into the same group.
  - tsc, eslint and `next build` pass. File: `components/shared/provider-card.tsx`.
- **Fix: hard refresh of `/find-a-professional?state=CO` showed 0 results; bogus "7,845 mi away"; map flying out of the state.**
  - Cause of the empty list: `locationSlice.hydrateLocationIfEmpty` set `city = address` when no city was given, so the state-only hydration (`address: "Colorado", state: "CO"`) became `city=Colorado&state=CO` (no matches). Picking the location by hand sent only `state=CO`, which is why that worked.
  - Fix: the reducer keeps a whole-state search state-only. A city or address that is a US state name ("Colorado") becomes `state`, and the city stays empty. This also covers the landing search form, which passes the place as `city`. "Mobile, AL" and "Denver" are unchanged.
  - Distance: the browser position (permission already granted) is used only when within 250 mi of the listed Pros, so a visitor far away no longer gets "7,845 mi". The centre fallback on a state search uses that state's Pros only.
  - State search keeps out-of-state Pros that serve the state, placed inside it (user request: "Colorado" must zoom on Colorado, yet a Pro based in Florida or Alabama that serves Colorado is still listed). `category-explorer.tsx` (`placedResults`) puts such a Pro at the middle of the state's listed Pros in a city it serves (`location.operatingCities`, e.g. Denver), else the middle of all of them. The map pins, the state fit, the scroll sync and the card distance use that point (previous: the office, e.g. Apex Advisory Group in Florida, which pulled the map out of Colorado and gave "1,590 mi away").
  - Map scroll sync ignores listed Pros outside the searched area (a Colorado search lists "Faisal Master Plumbers", office in Alabama, which flew the map to Selma, AL).
  - tsc and `next build` pass; eslint shows only findings that were already there (`provider-map.tsx` refs in render, explorer deps). Files: `store/locationSlice.ts`, `lib/use-distance-origin.ts`, `components/marketplace/category-explorer.tsx`, `components/marketplace/provider-map.tsx`.
- **Pro card: coverage line back; distance on every card whenever any reference point exists.** Client feedback: "Covers N ZIP codes" and "X.X mi away" were missing (state searches had no distance).
  - Coverage: `coverageSummary` restored as a fixed-height row on every card, after the rating: "Covers Boulder, Louisville +3 more" from coverage areas, else "Covers N ZIP codes", else a muted "Service area on profile" so the structure stays identical.
  - Card rows (site Pros and scraped alike): photo · name + category · location + distance · rating + Verified · coverage · buttons.
  - Distance origin: new `lib/use-distance-origin.ts` (`useDistanceOrigin`) picks the first available of: a searched city / ZIP point; the browser position (only when location permission is already granted, so no prompt on load); the searched state's coordinates; the map centre (mean of the listed Pros).
  - Used by Find a Professional (`category-explorer.tsx`) and the home featured section. The map fit still uses only a searched point (`cardOrigin`), so a state search still fits the state.
  - tsc, eslint (no new findings) and `next build` pass. Files: `components/shared/provider-card.tsx`, `lib/use-distance-origin.ts` (new), `components/marketplace/category-explorer.tsx`, `components/home/featured-providers-section.tsx`.
- **Pro card: one compact structure for site Pros and scraped listings.** Client feedback: site Pros showed a services text block and "New on Request Service" while scraped cards showed coverage lines, leaving gaps above the buttons.
  - The photo card now has the same fields in the same order for every Pro: photo · name (2 lines reserved) + category chip · location with the distance pill beside it · rating slot + Verified · View Profile / Request Quote.
  - Removed: the 2-line services / coverage / tagline block, "New on Request Service" and the now-unused `coverageSummary`.
  - Rating slot: "4.8 ★ (6,444 reviews)" (our reviews, else the listing's Google rating, source in the tooltip), or a muted "No reviews yet". One line, fixed height.
  - Distance: shown in the location row (the meta row on the home "logo" variant) on every card whenever there's an origin point (detected location or a searched city / ZIP); still not for a state-only search.
  - The location and rating rows have fixed heights, so cards in a row match and the buttons sit right under the content.
  - tsc, eslint (file clean) and `next build` pass. File: `components/shared/provider-card.tsx`.
- **Find a Professional: map focuses the searched area and follows the list; Show / Hide map; unified compact cards; one rating format; Google rating on the profile.** Client feedback.
  - Map (`provider-map.tsx`): the fit now uses the searched area. A state-only search uses that state's Pros (`focusState`); a city / ZIP / detected point uses Pros within 60 mi (`focusPoint`). The outer 5% of lat/lng is trimmed and the padding is 0.12 (previous: every Pro, padded 50%, so far-away offices zoomed it out). Appending a page by infinite scroll no longer refits.
  - Scroll sync: after the list is scrolled (debounced 280 ms), the explorer passes the first ≤4 cards at least half in view (`focusIds`), and the map `flyToBounds` to them. Paused for 6 s after the user drags, zooms or wheels the map; Re-center and a new search reset it.
  - Results header: a **Hide map / Show map** button next to Sort. Hidden, the list goes full width at 2 / 3 / 4 columns (sm / lg / 2xl); the map stays mounted and resizes when shown again.
  - Card (`provider-card.tsx` photo variant): soft border (`border-border-soft`, as on the estimate views; previous `border-border-card`) and tighter gaps (2.5 / 1.5).
  - Every card now has the same rows: name (2 lines reserved), category chip, location, a meta row (rating or "New on Request Service" · distance · Verified), then a 2-line details row (services, else coverage, else "Category · free quotes, no obligation").
  - One rating format: "4.8 ★ (6,444 reviews)" for our reviews and for the listing's Google rating ("on Google" removed; the source is in the tooltip).
  - Pro profile (`provider-profile.tsx`, `provider-reviews.tsx`): the header shows the Google rating in the same format with a small "Google" tag, instead of "0.0 (0 reviews)" plus "4.9 on Google". The Reviews section shows a labelled Google rating summary (when present) above our own reviews or the empty note.
  - Checked: tsc and `next build` pass. eslint: no new findings; the remaining errors in `provider-map.tsx` (refs read in render) and `provider-profile.tsx:93` (memoization) were there before these changes.
  - Files: `components/marketplace/provider-map.tsx`, `components/marketplace/category-explorer.tsx`, `components/shared/provider-card.tsx`, `components/marketplace/provider-profile.tsx`, `components/marketplace/provider-reviews.tsx`.
- **Pro cards (landing + Find a Professional): equal heights, distance pill, no repeated category text; infinite scroll instead of "See more".**
  - Card (`ProviderCard` photo variant): the badge row now also shows a **distance pill** ("3.3 mi away") when the page has a point (detected location or a searched city / ZIP; not a state-only search). It is measured to the Pro's location, because the API's `location.distanceMiles` is 0 for every Pro whose area covers the point. A listing with no reviews here shows its labelled source rating ("4.9 on Google (N reviews)").
  - When a Pro has no services beyond its category (scraped listings showed "Plumbing" under a "Plumbing" chip), the middle section shows coverage ("Covers Boulder, Louisville +3 more" / "Covers N ZIP codes"), "New on Request Service" (no rating at all) or "Free quotes for … work", at the same height. Pros with real services keep the 2-line services text.
  - List items are `h-full` and the buttons stay pinned at the bottom (`mt-auto`), so cards in a row are equal height.
  - Find a Professional: the "See more" button is replaced by an `IntersectionObserver` sentinel. The root is the list on desktop (it scrolls inside itself) and the viewport on mobile. A spinner shows "Loading more professionals…", and loading stops when `hasNextPage` is false. Duplicate requests and items are blocked by the existing thunk condition and the reducer's id de-dupe. A new search, filter or sort resets to page 1 and scrolls the list to the top.
  - Checked: tsc, eslint (no new warnings) and `next build` pass. Read-only API check: `state=CO` gives 59 results over 6 pages; a Boulder point gives 17 over 2 pages (`hasNextPage` true → false); Bernie's card shows 3.3 mi from Boulder center.
  - Files: `components/shared/provider-card.tsx`, `components/marketplace/category-explorer.tsx`, `components/home/featured-providers-section.tsx`, `store/publicProfessionalsSlice.ts` (`distanceMiles`), `lib/types/index.ts`.
- **Admin: edit Pro profiles with the Pro's own 7 steps, Active toggle, list filters.** (Web app unchanged: a deactivated / deleted Pro is signed out by the existing 401/403 handling in `components/api/apiFuntions.ts` on their next request or token refresh. An instant socket sign-out was added and then reverted the same day.)
  - Admin (`admin/`): new `/companies/:id/edit` (`pages/company-profile-edit.jsx`) with the same steps and fields as `/pro/dashboard/profile` (Account, Business, Profile + gallery, Hours, Services, Sub-services, Portfolio; Update / Next / Submit, same validation). Saves through `/admin/companies/:id/{account,profile,office-hours,portfolio}`, which run the Pro's own backend services on the same records. Work email shown read-only. Keep it in step with `components/portal/views/profile-view.tsx`.
  - `components/shared/pro-active-toggle.jsx` (new): Activate / Deactivate switch (confirm + optional reason on deactivate) in a new **Active** column of the Professionals table, on the Pro detail header and in the editor. "Edit profile" on the detail page and "Update" in the row menu open the editor.
  - Professionals table: search placeholder covers name, business, owner, email, phone; new filters Category, Source (Platform / Scraped), Claim (Claimed / Unclaimed) kept in `professionalsListSlice` and sent by `companiesApi`; Scraped badge; delete dialog explains the soft delete.
  - Checks: admin `vite build` OK, eslint clean on the new / changed admin files.
  - Files: `admin/src/pages/company-profile-edit.jsx` (new), `admin/src/components/shared/pro-active-toggle.jsx` (new), `admin/src/pages/companies.jsx`, `admin/src/pages/company-detail.jsx`, `admin/src/store/api/companiesApi.js`, `admin/src/store/slices/professionalsListSlice.js`, `admin/src/App.jsx`.
- **Unclaimed listings from record fields (no env flag).** New `isUnclaimedListing(provider)` in `lib/unclaimed-listing.ts`: true when the API's `isUnclaimedScrapedPro` is set or `isScraped === true && isClaimed === false`; `blockUnclaimedListing` uses it, so Request Quote / Chat / Book buttons render like any Pro but show the toast and stop the action. A claimed listing (`isClaimed: true`) behaves as a normal Pro automatically. `Provider` / `PublicProfessional` types gain `isScraped` / `isClaimed`; the store mapper and the professional / fixed-service detail mappers carry them; provider card and profile use the helper. Claim UI stays paused (`CLAIM_PAGES_PUBLIC = false`; backend counterpart is now the code constant `CLAIM_WORKFLOW_ENABLED`, `BUSINESS_CLAIM_ENABLED` removed). `tsc --noEmit` clean. · `lib/unclaimed-listing.ts`, `lib/types/index.ts`, `store/publicProfessionalsSlice.ts`, `components/marketplace/public-professional-detail.tsx`, `components/marketplace/public-fixed-service-detail.tsx`, `components/marketplace/provider-profile.tsx`, `components/shared/provider-card.tsx`, `lib/data/claim-businesses.ts`, `app/(marketing)/claim-business/[slug]/page.tsx` (comments).

### 2026-12-07
- **Unclaimed-listing toast made compact** (user: still too big, no buttons). Two lines only — "Not accepting requests yet" / "This business hasn't activated its profile." — small icon + close ×, no action buttons, Toaster's default width, 5 s. Files: components/shared/unclaimed-listing-toast.tsx, lib/unclaimed-listing.ts.
- **Unclaimed-listing toast redesigned** (user: the old one looked unprofessional — long two-line title, description cut off by the Toaster's 3-line clamp). New `components/shared/unclaimed-listing-toast.tsx` rendered via Sonner `toast.custom` from `lib/unclaimed-listing.ts`: brand-tinted clock icon, short title "Not accepting requests yet", full description "This profile is based on public business listings and hasn't been activated by the owner. Quotes, chat and booking open once it is.", **Find another Pro** (→ /find-a-professional) + Dismiss + close; 420px card on desktop, full width on mobile, 9 s, same id (no stacking). Checked in headless Chrome at 1440px and 375px.
- **Claim pages fully paused; toast names the data source; Admin Business Claims actions hidden while paused.**
  - **Toast** (`lib/unclaimed-listing.ts`): title "This business hasn't activated its profile yet", description "This profile was created from public business directory data and hasn't been claimed or activated by the business owner yet, so quotes, chat and bookings aren't available. Please choose another Pro for now." (same as the API 403).
  - **Claim pages:** `/claim-business/:slug` now always redirects to the business's Pro profile while `CLAIM_PAGES_PUBLIC` is false — Set Password and outreach links included (the API refuses claim / setup calls unless `BUSINESS_CLAIM_ENABLED=true`).
  - **Admin** (`admin/src/pages/scraped-businesses.jsx`): when stats report `claimWorkflowEnabled` false — "Send Outreach Emails" button and Approve / Reject menu items hidden, amber "Claiming is paused" note shown; stats and lists stay viewable.
  - Files: lib/unclaimed-listing.ts, lib/data/claim-businesses.ts, app/(marketing)/claim-business/[slug]/page.tsx, admin/src/pages/scraped-businesses.jsx.
- **Scraped Colorado businesses show inside Pro search, cards and /pros/:slug; actions blocked with a toast until claimed; claim pages paused.**
  - **Data:** `PublicProfessional` / `Provider` gain `isUnclaimedScrapedPro` and `externalRating` (store/publicProfessionalsSlice.ts normalizer + mapper; related-Pro mappers in public-professional-detail / public-fixed-service-detail). Unclaimed listings don't get the "Since <record year>" fallback (no invented years).
  - **Toast:** new `lib/unclaimed-listing.ts` — `blockUnclaimedListing(provider, event)` stops the click and shows one Sonner info toast ("This listing hasn't been claimed yet" — "Messages, quote requests and bookings open once the business owner activates it. Please choose another Pro for now."; fixed id so clicks don't stack). Buttons stay visible. Used by: profile **Request a quote**, **Chat with this pro** (button + floating icon), **Book service** (`BookServiceProvider.openBooking`), card **Request Quote** / **Request service**. No Claim button anywhere.
  - **Profile (/pros/:slug):** "Business Verified" hidden for unclaimed listings; Google rating shown labelled ("4.8 on Google (18,284 reviews)"), our own rating untouched; no profile-view lead tracking for them. Owner / Team / payment rows already hide when empty. Portfolio: section still hidden with no photos, and photos that fail to load are now dropped from the slider (no blank grey tiles; section hides if none load). Compact card skips the "0 years in business · team" line for listings.
  - **Claim pages paused** (`CLAIM_PAGES_PUBLIC = false` in lib/data/claim-businesses.ts): `/claim-business` → redirect to Find a Professional (noindex); `/claim-business/<slug>` → redirect to the business's `/pros/<proSlug>`, except the approved owner's Set Password step (approval-email link) which still renders; footer "Claim Your Business" commented out.
  - Files: `lib/unclaimed-listing.ts` (new), `lib/types/index.ts`, `lib/data/{claim-businesses,navigation}.ts`, `store/publicProfessionalsSlice.ts`, `components/marketplace/{provider-profile,provider-chat,book-service-panel,provider-projects,public-professional-detail,public-fixed-service-detail}.tsx`, `components/shared/provider-card.tsx`, `app/(marketing)/claim-business/{page,[slug]/page}.tsx`.
- **Claim your business pages (public, no login).**
  - `/claim-business`: open (unclaimed) Colorado businesses as cards, search by name / city, pagination (fresh fetch each request so a claimed business drops off at once). Footer → Pros → "Claim Your Business".
  - `/claim-business/[slug]`: SEO page (metadata, breadcrumb + LocalBusiness JSON-LD) with name, category / sub-category, address, city, state, ZIP, phone, website, rating + reviews, hours. Action panel by `actionState`: **Claim Business** (dialog: name, email, mobile, notes) → **Claim pending review** → **Set Password** (dialog: Send codes → 4-digit text code + 6-digit email code + new password; resend countdown; auto-opens from the approval email's `?setup=1`) → **Claimed** badge + **Pro Login**.
  - Files: `app/(marketing)/claim-business/page.tsx`, `app/(marketing)/claim-business/[slug]/page.tsx`, `components/claim-business/{claim-business-card,claim-business-actions}.tsx`, `lib/data/claim-businesses.ts`, `lib/public-paths.ts`, `components/api/ApiRoutesFile.ts`, `lib/data/navigation.ts`.
- **Admin panel (separate `admin/` app): Professionals → Business Claims** (`/scraped-businesses`, permission `companies`): stat cards (total, claimed / password set, pending claims, awaiting password, unclaimed, outreach sent / eligible), Claim requests table (Approve… / Reject… with reason), Scraped businesses table (claim + outreach status, public page link), **Send Outreach Emails** dialog (batch size, city, preview with rendered email, send). Files: `admin/src/pages/scraped-businesses.jsx`, `admin/src/store/api/scrapedBusinessesApi.js`, `admin/src/store/store.js`, `admin/src/App.jsx`, `admin/src/lib/navigation.js`.
- **Home Depot material costs in the estimate builder + Co-pilot card.**
  - **Fetch Home Depot Costs** button (Tag icon, loading state) in the estimate workspace's Line items header (`data-testid="fetch-hd-costs"`): the Pro's explicit refresh → `POST provider/material-pricing/lookup-lines` with `overwrite: true` for this job (property ZIP, customer / address ids, template category + sub-service). Fills **Cost only**; price and profit % never change. Toast says how many lines were priced, which ZIP, and how many had no exact match / were too general.
  - **Ready-made template applied** → its material lines are looked up in the background (`overwrite: false`) and costs patched into the current lines (functional `setLines`, so edits made meanwhile are kept).
  - Cost column shows a small orange **Home Depot** tag under a fetched cost (tooltip: SKU · ZIP · date, `data-testid="hd-cost-tag"`). Typing a cost marks it `costSource: "manual"` and drops the SKU / ZIP / date.
  - Line fields `costSource`, `costSku`, `costZip`, `costFetchedAt` added to `LineExtras` / `lineExtras()` (sent on every save path that already sent unitCost), `EstimateItem` + `mapEstimateItems` (survive reload) and the sheet "unsaved changes" signature.
  - Co-pilot estimate card: material lines keep the Co-pilot's Home Depot cost through Save Draft, Create and Update (`draftCostFields`), with a "Home Depot cost $x" tag on the row (`data-testid="pa-hd-cost"`).
  - Files: `lib/api/material-pricing-client.ts` (new), `components/portal/estimate-v2/fetch-home-depot-costs-button.tsx` (new), `components/portal/estimate-v2/new-estimate-workspace-view.tsx`, `components/portal/line-items-editor.tsx`, `lib/estimate-line-extras.ts`, `lib/types/index.ts`, `lib/api/crm-mappers.ts`, `components/api/ApiRoutesFile.ts`, `components/pro-assistant/pro-assistant-api.ts`, `components/pro-assistant/estimate-draft-card.tsx`. `tsc` clean, ESLint 0 errors. Browser test pending (backend was not running).

### 2026-12-04
- **Order materials: Chrome E2E (desktop 1440 + 375px) + section label fix.** Verified: EST-369 Kitchen faucet shows "Fully ordered", locked, both buttons disabled; new sample estimates EST-414 / EST-167 (5× PEX, 2× valve, 1× HVAC duct kit with no cost) — qty/cost prefilled, blank cost editable, app Select dropdowns with no group headings and "Recommended" tags, per-line "Same as above (Austin Plumbing Supply)", 2-vendor split → PO-1011 + PO-1012 (Create & Send, both emailed), reopen shows PEX "3 left" at qty 3, 4 blocked ("Only 3 ea left"), 3 saved as draft PO-1013, then every line locked; CO JOB-535 CO-001 → PO-1014 and JOB-415 → PO-1015 (sent + emailed), then locked; dialog fits 375px, no page overflow, no API errors. Fix: section labels keep short acronyms ("HVAC" no longer shows as "Hvac"). Test data kept (EST-414, EST-167, PO-1010…PO-1015). Files: `components/portal/purchase-orders/po-from-materials-dialog.tsx`.
- **Order materials: no re-ordering a fully ordered line.** Lines whose needed qty is already on POs (draft or live, cancelled excluded) show a "Fully ordered" tag with the checkbox disabled; partly ordered lines default to the qty still left, the qty input is capped at it, and over-ordering is blocked with "Only N left to order". If every line is already ordered, the summary says so and Save as Draft / Create & Send PO are disabled. Why: PO-1007/1008/1009 were all created for one Kitchen faucet (needs 1) on EST-369. Files: `components/portal/purchase-orders/po-from-materials-dialog.tsx`.
- **Order materials: compact success screen.** After creating POs the dialog shrinks to `sm:max-w-md` and shows a check icon, "Purchase order created & sent" / "saved as draft" with a one-line note on emailing, each PO (number, vendor, total) with a "View PO" button, and a Done button — instead of the wide 3xl modal with a bare "Created:" list. Why: user feedback that the result modal was too wide. Files: `components/portal/purchase-orders/po-from-materials-dialog.tsx`.
- **Order materials vendor dropdowns use the app Select.** Replaced the browser-native vendor selects (top "Vendor for all lines" and per line) with the shared `components/ui/select` dropdown, and removed the "All vendors" / "All other vendors" group headings — the list is just vendors (name, trade), with trade matches first and tagged "Recommended". The per-line "Same as above (Vendor)" option only appears once a vendor is chosen above; otherwise the line shows "Select vendor". Why: user feedback — the native dropdown looked out of place and the group labels were noise. Files: `components/portal/purchase-orders/po-from-materials-dialog.tsx`.

- **Purchasing refinements: vendor catalog, receipts everywhere, clearer Order materials, Create & Send PO.**
  - **Vendor → Inventory:** the manual SKU stock form is gone; a vendor is an outside supplier. The tab now lists the
    items bought from the vendor (from sent POs): orders, qty, average and last unit cost, last PO. Each item has
    "Reorder", and you can tick several and click "Reorder (n)". Both open a new PO for that vendor with the items
    filled in. Stock entered with the old form is shown read-only below; nothing was deleted.
  - **Receipts and bills:**
    - Record payment now has "Payment receipt (optional)" upload.
    - "View bill" / "View receipt" badges appear on the vendor's Payments rows and Items & deliveries rows, and on the
      PO's Deliveries and Payments.
    - The vendor's Attachments tab lists every PO bill and payment receipt (PO #, date, amount, link) above the
      manual attachments.
  - **Order materials** (estimates, jobs, change orders):
    - Vendor dropdowns group "Recommended for <trade>" (vendor category matches the line's section or item) above
      "All other vendors", and each vendor shows its trade.
    - A line with no own vendor reads "Same as above (<vendor>)" instead of "None".
    - A summary says what will be created, e.g. "Creates 2 POs: 1 for Austin Plumbing Supply, 1 for Lone Star HVAC
      Wholesale", with lines and total per vendor, and flags vendors with no email.
    - Qty and your unit cost come from the record and show as text with "Change". When the estimate has no cost, the
      inputs show with the customer price as a hint.
  - **Create PO buttons:** the PO form and Order materials now use "Save as Draft" (no email) and "Create & Send PO"
    (Ordered, and the itemized PO is emailed when the vendor has an email; the timeline logs it). The toast says
    whether it was emailed.
  - Files: `components/portal/purchase-orders/{po-from-materials-dialog,po-editor-dialog,po-action-dialogs,
    po-detail-view,vendor-purchasing}.tsx`, `components/portal/views/partner-detail-views.tsx`,
    `lib/api/purchase-orders-client.ts`.

- **Estimate workspace: "Order materials (vendor PO)" in More actions.** Opens the same Order materials dialog
  (material / equipment lines → one purchase order per vendor, linked to the estimate), including on a sent estimate.
  Previous: it was only a small button on the Estimate summary card below the line items, and the Pro could not find
  it. File: `components/portal/estimate-v2/new-estimate-workspace-view.tsx`.

- **Purchasing: fixes from the Chrome run (desktop 1440 + phone 375).**
  - The flow was run in Chrome on the QA Pro: create vendor (duplicate name / email rejected), PO from a job, an
    estimate and an approved change order, mark ordered (no email), partial receive, partial pay, overpay blocked,
    final pay to $0, vendor tabs, job costing, and Expenses filters and manual add / edit / delete. No API or
    console errors, and no page overflow at 375px. Test records were removed (backup in the backend's
    `notpushfolder/qa-db-backups`).
  - Estimates opened in the classic estimate page (Labour & Material tab) now have "Order materials" too.
    Previously it was only in the estimate workspace summary. File: `components/portal/views/record-detail-views.tsx`.
  - PO page on phones: items show as cards with the totals underneath. Previously the table scrolled sideways and
    hid the received count, cost and total. File: `components/portal/purchase-orders/po-detail-view.tsx`.
  - Expenses vendor filter reads "All vendors" when none is picked (was "None"). Files: `po-ui.tsx` (new
    `clearLabel`), `expenses-view.tsx`.
  - Vendor tiles: "N orders · M drafts" (drafts no longer counted as orders). Files: `vendor-purchasing.tsx`,
    `lib/api/purchase-orders-client.ts`.

- **Vendor procurement UI: purchase orders, vendor billing, job costing and Expenses (new).**
  - **Vendor page:** Purchase orders / Items & deliveries / Payments tabs with Total purchased, Paid and
    Balance due. The Account tab gets Payment terms (COD / Net 15 / 30 / 60) and Tax ID, and the old balance is
    relabelled "Opening / other balance". The Vendors list has a "Balance due" column.
  - **Create vendor:** adds Contact person, Payment terms and Tax ID. Fixed: placeholder email / phone were being
    saved, and the contact name was wiped on every save.
  - **Purchase order page** (`/pro/dashboard/purchase-orders/[id]`):
    - Edit, email to vendor, mark ordered
    - Receive items (per line, with bill # and file upload)
    - Record payment (capped at the balance, safe to retry)
    - Cancel, delete draft
    - Items, deliveries, payments and timeline
  - **Order materials:** creates one PO per vendor from a job, an estimate (summary header) or an approved
    change order.
  - **Job → "Costing & POs" tab:** revenue, vendor materials, labour and net profit / margin.
  - **Money → Expenses** (`/pro/dashboard/expenses`, new sidebar item):
    - KPI tiles
    - Monthly stacked chart (vendors & materials / crew payouts / other) and a top-vendors paid-vs-due chart, each
      with hover detail, a legend and a table view (colours checked for colour-blind safety)
    - Filters for vendor, PO #, job #, payment status, type and date range
    - Ledger with clickable vendor / PO / job badges, pagination and phone cards
    - Add / edit / delete for manual expenses
  - Files:
    - New: `components/portal/purchase-orders/*` (po-ui, po-editor-dialog, po-action-dialogs,
      po-detail-view, vendor-purchasing, po-from-materials-dialog, job-costing-panel, expenses-view),
      `lib/api/purchase-orders-client.ts`, `app/(portal)/pro/dashboard/purchase-orders/[id]/page.tsx`,
      `app/(portal)/pro/dashboard/expenses/page.tsx`
    - Changed: `components/api/ApiRoutesFile.ts`, `lib/data/portal-nav.ts`, `lib/data/crm-people.ts`,
      `lib/api/crm-mappers.ts`, `lib/api/crm-client.ts`, `components/portal/views/partner-detail-views.tsx`,
      `components/portal/views/people-directory-views.tsx`, `components/portal/create-person-dialogs.tsx`,
      `components/portal/views/record-detail-views.tsx`, `components/portal/job-change-orders-panel.tsx`,
      `components/portal/estimate-v2/new-estimate-workspace-view.tsx`

- **Cleanup: removed unused `deno.lock`.** Nothing in the web app uses Deno (Next build + Netlify plugin only); the
  file was a leftover tool lock. Files: `deno.lock` (deleted).

- **Site header "Dashboard" button matches.** The customer's Dashboard button on the public site is now the same
  round pill as the dashboard's "Back to site" (blue disc with a dashboard icon + "Dashboard" + ↗, fills blue on
  hover), keeping its red pending-count badge. Previous: a plain outlined text button. Phone menu unchanged.
  File: `components/layout/site-header.tsx`. Checked in Chrome at 1440 (`.qa-tmp/pw/site-header-shot.mjs`).

- **Customer dashboard header tidied.** Removed the separate Messages icon from the top bar: Messages (with the
  unread count) is already in the avatar menu, and the avatar keeps the unread badge. "Back to site" is now a round
  pill at the start of the bar (house icon + "Site" + ↗, tooltip "Back to site", fills blue on hover) with a divider
  before the record tabs; previously an outlined text button between the search and the icons. On phones it stays in
  the side menu. File: `components/account/customer-shell.tsx`. Checked in Chrome at 1440 and 375
  (`.qa-tmp/pw/header-shot.mjs`, read-only).

- **Customer orders: Invoiced → Payment sent → Settled.** New status label `PAYMENT_PENDING` = "Payment sent –
  awaiting Pro" (`lib/orders/order-status.ts`, `portal/orders/order-status-pill.tsx`; amber tone in
  `account/customer-orders-dashboard-view.tsx`, whose "Completed" filter is now "Completed / invoiced"). The order
  detail timeline (`account/customer-order-detail-view.tsx`) splits "Invoiced & settled" into **Invoiced** ("Awaiting
  your payment" / "Payment sent – awaiting the Pro's confirmation") and **Settled** (only when the Pro confirmed
  payment in full). Previous: an invoiced job counted as settled. Backend sends the new `displayStatus`.

- **Clock card shows "Clocked out" with times.** After clock-out, the "Time on this job / estimate" card said "Not
  clocked in." It now shows **Clocked out** with Checked in / Checked out (date + time) and the total worked time
  (plus the session count when there's more than one). "Not clocked in yet." only shows before the first clock-in.
  `ClockControl` takes a `history` prop (this worker's sessions on the record), and it also keeps the session it just
  closed until the refetch arrives. Files: `components/technician/tech-ui.tsx`,
  `views/technician-job-detail-view.tsx`, `views/technician-estimates-view.tsx`. The backend now moves the job to In
  progress on the first clock-in (see backend log).

- **Crew portals: lists ordered by last update, with a "Last update" date + time column.**
  - **Why:** the owner asked that a job or estimate that just changed (accepted, completed, visit done, crew changed) goes to the top and shows when it changed.
  - **Technician estimates:** new "Last update" column showing `lastActivityAt`. The server already returns rows in that order.
  - **Technician and contractor Jobs (jobs and orders merged):** `CrewWorkTable` sorts by `lastUpdate()` and shows a "Last update" column.
    - Jobs use `updatedAt`.
    - Orders use the later of `updatedAt` and when you were assigned.
    - Before: jobs were sorted by creation date (contractor: by start date), and orders by assignment.
  - Files: `components/portal/orders/crew-work-list.tsx`, `components/technician/views/technician-jobs-view.tsx`, `components/technician/views/technician-estimates-view.tsx`, `components/contractor/views/contractor-jobs-view.tsx`, `lib/api/technician-client.ts`, `lib/api/contractor-portal-client.ts`, `lib/api/order-crew-client.ts`.

- **"Mark complete" stays locked until the first clock-in, and reads "Pending office approval" once sent (technician + contractor job pages, crew order page).**
  - **Why:** on JOB-611 a technician who had never clocked in could press Mark complete. After "Sent for approval" the green button still looked active.
  - **Rules:** `completionState(status, completion, hasClockedIn)` in `tech-job-completion.tsx` is shared by the technician and contractor job pages.
    - Never clocked in: the button is disabled with a lock icon, plus the note "Clock in on site first to unlock Mark complete." (`ClockInFirstNote`, visible on phones, where tooltips don't show).
    - Submitted: the button is disabled and reads "Pending office approval", also after a refresh.
    - Approved: the button reads "Work approved".
    - Re-work: the button reads "Resubmit work".
  - **No double send:**
    - Technician page: marks the job pending as soon as Send is pressed, until the refetch arrives.
    - Contractor page: already did this in its store.
    - Order: the dialog stays busy until the order is reloaded as pending.
  - **Order page:** for crew, Mark complete also needs the viewer's own clock-in (`order.viewerClock.hasClockedIn` from the API), with the same note under the clock card.
  - **Older API:** without the new fields, the job pages fall back to the person's own time entries on the job, and the order page keeps its previous rule.
  - Files: `components/technician/tech-job-completion.tsx`, `components/technician/views/technician-job-detail-view.tsx`, `components/contractor/views/contractor-job-detail-view.tsx`, `components/portal/views/order-detail-page-view.tsx`, `lib/api/technician-client.ts`, `lib/api/contractor-portal-client.ts`, `lib/types/provider-order.ts`, `store/providerOrdersSlice.ts`.

- **People forms show the backend's duplicate name / email error once, in plain words.**
  - **Why:** the API now refuses a second customer, employee, contractor or vendor with the same name or email in one Pro's lists (see the API log). Before this change, a failed save showed two toasts: the global request-error toast, then the form's own. The customer forms' second toast read "Request failed with status code 409".
  - **Change:**
    - New `toastApiError(error, fallback)` shows the server's message with a message-based toast id.
    - The global `notifyRequestError` uses the same id, so the same error shows one toast.
    - Used in the add and edit forms for all four People modules: customer create, edit and file save; employee add, edit and settings; contractor add, edit and settings; vendor add, edit and settings.
  - Files: `components/api/toast-api-error.ts` (new); `components/api/apiFuntions.ts`; `components/portal/create-contractor-dialog.tsx`, `create-employee-dialog.tsx`, `create-person-dialogs.tsx`; `components/portal/views/customer-detail-view.tsx`, `contractor-detail-view.tsx`, `partner-detail-views.tsx`, `team-view.tsx`, `employee-detail-view.tsx`.

### 2026-12-03

- **Multi-crew on estimates, jobs and fixed-service orders, all with the same crew cards (owner request).** Supersedes the single-person estimate note in "Crew assignment UX" below.
  - **Estimate:** holds several technicians and several contractors (backend entry of the same date).
    - The header always shows **+ Add technician** and **+ Add contractor**. More actions has the same two items on phones and before the estimate is built.
    - The crew dialog adds a person, or on Change swaps that one person in place. People already on the estimate are left out of the list. "Also assign open site visits" shows only when the lead technician or primary contractor changes, since a visit carries one person.
    - Remove takes off only that person, after a confirm. Was: `employeeId: null`, which cleared the role.
  - **Same card everywhere:** new `components/portal/crew-member-card.tsx`.
    - Each card shows avatar initials, a role badge (Lead technician / Technician / Contractor), the real name linked to the team or contractor profile, and the trade.
    - Buttons: **Chat · Change · Remove**. A disabled Chat with the reason shows when the person has no portal login. On a phone the buttons share one row, with the lock reason as text.
    - Used on the estimate, on the job (lead, extra technicians and contractors), and on the fixed-service order (technicians and contractors).
  - **Job:**
    - Extra technicians are full cards. Was: name chips with Chat and ×.
    - Change on an extra technician swaps them in place. `AddTechnicianDialog` takes `replacingName`, and the in-card "Add technician" link is gone because the header has it.
    - Contractors are cards, with Pay and **Edit** (scope / time / pay) next to Change and Remove. Change swaps the contractor the way the order page already did: assign the new one, then remove the old one.
    - The mapper adds `assignedEmployeeTrades` for the trade line.
  - **Fixed-service order:**
    - Contractors are cards too. Was: a list with pencil, swap and bin icons.
    - The header buttons use a plus icon, like the job.
    - The technician dialog says "Add technician" / "Change technician". Was: Assign / Add / Replace employee.
    - Change keeps the person's place in the crew. Was: removed and appended at the end.
  - Files:
    - `components/portal/crew-member-card.tsx` (new)
    - `components/portal/estimate-v2/new-estimate-workspace-view.tsx`, `components/portal/estimate-v2/estimate-crew-dialog.tsx`
    - `components/portal/job-technician-crew.tsx`, `components/portal/job-crew.tsx`, `components/portal/views/record-detail-views.tsx`
    - `components/portal/orders/order-crew.tsx`
    - `lib/api/estimate-v2-client.ts` (`EstimateCrewMember`, add / replace / remove inputs), `lib/api/crm-mappers.ts`, `lib/types/index.ts`

- **Crew assignment UX: estimates, jobs and fixed-service orders (owner request).**
  - Checked the data model:
    - An estimate has ONE technician and ONE contractor (`assignedEmployeeId` / `assignedContractorId` on the opportunity).
    - Jobs take several technicians (a lead plus `assignedEmployees`) and several contractors.
    - Orders take several employees and contractors.
  - **Estimate:**
    - The header shows **Assign technician** / **Assign contractor** only while nobody is assigned. Once someone is, the header button and the More actions item go, because the card has Change / Remove. Previously the header said "Change technician" / "Change contractor", duplicating the card.
    - Cards show the real name (from the server, with a fallback to the team list) and the trade.
    - The contractor card now matches the technician card: avatar, ASSIGNED CONTRACTOR, name links to the contractor, trade, and Chat · Change · Remove. Previously it was a plain box with pencil / bin icons and no Chat. Chat opens the contractor's general thread, because the server lets contractors chat only about jobs and payments.
  - **Job:**
    - The header says **Add technician** and **Add contractor**, both with a + icon. Previously it said "Change technician" (which replaced the lead) and "Assign contractor" when there were none.
    - With a lead assigned, Add technician opens the crew card's add dialog and appends to the crew. With no lead, it assigns the lead.
    - The extra technician chips show real names from the job (new `assignedEmployeeNames`). Previously they fell back to "Technician" when the team list wasn't loaded.
  - **Fixed-service order:** the header says **Add contractor** · **Add technician** (previously "Assign / Add employee").
  - **Set schedule is optional:** Preview & send no longer stops with "Set the schedule first". Instead there is a one-time reminder per estimate ("Schedule not set (optional)"), and the send dialog opens. The server never required a schedule.
  - Tested in Chrome (desktop and 375px) on a throwaway estimate and job, plus a read-only look at an open order. These passed: the header buttons, the optional schedule reminder (first time only), the job Add technician appending without replacing the lead, removing the added technician, the Add contractor dialog, the phone menu and the order header labels. The real-name check waits for the backend restart. The throwaway records were deleted with a backup in `request-service-backend/.qa-tmp/`.
  - Files: `components/portal/estimate-v2/new-estimate-workspace-view.tsx`, `components/portal/views/record-detail-views.tsx`, `components/portal/job-technician-crew.tsx`, `components/portal/orders/order-crew.tsx`, `lib/api/estimate-v2-client.ts`, `lib/api/crm-mappers.ts`, `lib/types/index.ts`.

- **Estimate action bar: no Preview button; crew as two separate buttons (owner request).**
  - Removed the **Preview** button from the top bar, because Preview is already in the sidebar.
  - Replaced the **Assign crew ▾** dropdown with two separate buttons: **Assign technician** and **Assign contractor** ("Change …" once assigned). They show once the estimate is built or sent, and they leave More actions then, so they aren't listed twice.
  - Bar now:
    - Draft: Save as draft · Build estimate · More actions.
    - Ready to send: Assign technician · Assign contractor · Preview & send · More actions.
    - Sent: Save changes · Assign technician · Assign contractor · Send again · More actions.
  - Tested in Chrome: 13/13 (desktop and 375px). The throwaway records (1 opportunity, 1 estimate, 6 notifications) were deleted with a backup in `request-service-backend/.qa-tmp/`.
  - Files: `components/portal/estimate-v2/new-estimate-workspace-view.tsx`.

- **Estimate workspace: Draft → Build estimate → Ready to send lifecycle + balanced action bar (owner request).** Replaces the "no Save draft on a draft" entry below.
  - **Build estimate now builds:** saves the sheet, then moves the estimate Draft → **Ready to send** (server status `finalized`, the status the send step already requires). Previous: it only saved; the status stayed Draft.
  - **Action bar by state** (all existing actions kept; More actions unchanged):
    - Draft: **Preview · Save as draft · Build estimate · More actions**. Save as draft saves now and stays Draft.
    - Ready to send: **Preview · Assign crew ▾ (technician / contractor) · Preview & send · More actions**. Save as draft and Build hide.
    - Sent / changes requested: **Preview · Save changes · Assign crew · Send again / Preview & send update · More actions**.
    - Accepted: **Preview** plus the existing Convert to job / Create invoice / Open job / Open invoice.
    - Phones (375px): only More actions shows; its menu lists the bar's buttons first (existing MobileActionsMenu).
  - **Edit after Build (never sent):** the edit auto-saves and takes it back to **Draft**, so Save as draft + Build estimate return. Sent estimates are unchanged (E2E-002): edits are never auto-saved; Save changes puts it to Ready to send until the update is sent.
  - **Auto-draft:** switching browser tab now saves pending edits too (as leaving the page already did).
  - **Fixes found while testing:**
    - Auto-save could save against an older status. Right after "Copy share link" (Sent), an edit was auto-saved and moved the estimate back to Draft. The auto-save now follows the current estimate.
    - Older bug: on a sent estimate, a skipped auto-save marked the edits as saved, so **Save changes** saved nothing but still said "Estimate saved." Now only what was really saved counts, and the status line says "Unsaved changes — click Save changes".
  - Status card: "Built and ready to send…" for Ready to send, and "Edited after sending. Send the update…" when it was sent before. The auto-save line under a built estimate reads "All changes saved" (not "…as draft").
  - No backend change. E2E-002 and PRO-009 rules are untouched. The draft/finalized/sent/edit-after-send rules were checked against the DB in the UI test.
  - Tested in Chrome: 14/14 checks (desktop and 375px) covering fresh, auto-save, navigating away mid-edit, reopening, Save as draft, Build → Ready to send, the Assign crew menu, edit → back to Draft, Preview, share → Sent, edit after send not auto-saved, and Save changes → Ready to send. Throwaway records (3 opportunities, 3 estimates, 18 notifications) were deleted with a backup (`request-service-backend/.qa-tmp/est-lifecycle-cleanup-backup-1796300824494.json`).
  - Files: `components/portal/estimate-v2/new-estimate-workspace-view.tsx`, `components/portal/estimate-v2/project-panels.tsx`.

- **(Superseded by the entry above.) Estimate toolbar: no "Save draft" on a draft (owner request).**
  - A draft already auto-saves every edit ("All changes saved as draft"), so a Save draft button next to the Draft status was redundant.
  - Draft not built yet: **Build estimate · More actions**. After Build estimate (or reopening a draft): **Preview & send · More actions**. Status stays **Draft** until it is sent.
  - The button stays where it still does something: on a sent / changes-requested estimate (edits there are not auto-saved), now labelled **Save changes**; and as **Save draft** only when the background auto-save failed (retry).
  - Tested in Chrome 4/4 (fresh, typed line, after Build, reopened) on a throwaway estimate, which was then deleted with a backup (`request-service-backend/.qa-tmp/est-toolbar-cleanup-backup-1796299560334.json`).
  - Files: `components/portal/estimate-v2/new-estimate-workspace-view.tsx`.

- **Estimate toolbar: fewer buttons (owner request).**
  - **Notes & updates** moved from a toolbar button into **More actions** (same action: opens the Notes & updates card on Summary). The sidebar link stays.
  - **Preview & send** only shows once the estimate is saved: after **Save draft** or **Build estimate**, or when a saved estimate is opened later. It's hidden on a fresh sheet and on a sheet only auto-saved in the background (new `canPreviewSend`; `userSavedEstimateId` marks an auto-created draft the Pro then saved). Previously it was always shown.
  - **Chrome tests:**
    - Fresh sheet → Build estimate · Save draft · More actions.
    - Filled line, auto-saved → same, no Preview & send.
    - Build estimate → Save draft · Preview & send · More actions.
    - Save draft → Preview & send shown; More actions → Notes & updates opens the notes card.
    - Reopened → Preview & send shown.
  - The 2 throwaway opportunities and estimates used for the test were deleted (backup in `request-service-backend/.qa-tmp/est-toolbar-cleanup-backup-*.json`).
  - tsc and eslint clean.
  - File: `components/portal/estimate-v2/new-estimate-workspace-view.tsx`.
- **New estimate → Subcategory picker no longer gets stuck disabled (owner report).** The template catalog (which feeds the Subcategory list) was loaded once from a 5-minute cache, and errors were swallowed. After one failed load (session replaced / expired, or the API restarting) or a stale cached copy (e.g. a service just added in Business profile), the picker stayed disabled with no message, even though the Pro offers Plumbing and the API returns its 14 subcategories. Now: the catalog is fetched fresh when the page opens; if the picked category isn't in it, it is re-fetched once; a failed load shows "Couldn't load subcategories. Retry"; and the placeholder says "Loading subcategories…" / "No subcategories" instead of a silent grey box. Also fixed the React Compiler lint on the `providerCategories` memo (deps). Chrome test 3/3: normal load → 14 options; first load fails → Retry shown → 14 options; stale empty first catalog → auto re-fetch → 14 options. tsc and eslint clean. File: `components/portal/estimate-v2/new-estimate-create-view.tsx`.
- **Wrong-portal alert: back to the normal toast (owner choice).** The custom card from the previous entry (user icon, full-width button) was removed (`components/auth/wrong-portal-toast.tsx` deleted). `showLoginErrorToast` / `acceptPortalLogin` show the site's normal error toast again: title, one line and the small "<Role> sign-in" button beside it. Only this toast is 440 px wide on desktop (`sm:!w-[440px]`), so title and line each fit on one line; phones keep the normal width. Chrome re-check 20/20 (375 + 1440 px). File: `lib/login-portal-hint.ts`.
- **Wrong-portal alert: redesigned as a small card (owner request).** The standard error toast put the "… sign-in" button beside the text and squeezed the title onto two lines. New `components/auth/wrong-portal-toast.tsx` (rendered with `toast.custom` from `lib/login-portal-hint.ts`, so only this alert changes, not the site-wide toaster) has a red user icon, the title on one line, one short line under it, a close X, and a full-width "<Role> sign-in →" button underneath. It is 360 px wide on desktop and fills the toast area on phones (even margins). Wording unchanged. Chrome re-check 20/20 (all 12 wrong-portal attempts at 375 px, 4 at 1440 px, valid logins for all 4 roles). tsc and eslint clean.
- **Wrong-portal toast: short wording restored (owner request).** The "This email belongs to a … account" / "Please sign in on the … portal." / "Go to … Login" wording wrapped the toast title to three lines, so the earlier compact wording is back ("This is a Pro account" / "Business accounts sign in on the Pro page." / "Pro sign-in"). The Pro-page block, the no-session safety net and the button to the right page stay. Chrome re-check 20/20 (375 + 1440 px). File: `lib/login-portal-hint.ts`. QA CSV, README-32 and the QA report wording updated.
- **Wrong-portal login: the same alert on all four login pages (AUTH-014).** `lib/login-portal-hint.ts` wording is now "This email belongs to a <Customer/Pro/Technician/Contractor> account", "Please sign in on the <…> portal." with a "Go to <…> Login" button. Previous wording is kept in a comment. New `acceptPortalLogin(role, page, navigate)` safety net: the Customer/Pro form (`auth-form.tsx`), `technician-login-view.tsx` and `contractor-login-view.tsx` never store a session of another account type, even if an API build accepted it; they show the same alert instead. The backend now also refuses non-Pro accounts on /pro/login, so a customer there is no longer signed in and silently bounced home.
  - Checked in Chrome: 12 wrong-portal attempts at 375 px (alert and button on screen, no overflow, no session, button opens the right page), 4 at 1440 px, and valid logins for all 4 roles. tsc and eslint clean.
  - Files: `lib/login-portal-hint.ts`, `components/auth/auth-form.tsx`, `components/technician/views/technician-login-view.tsx`, `components/contractor/views/contractor-login-view.tsx`.
- **Pro → Office → Daily alerts: new settings.** "Also send me one summary of the day" toggle under Morning briefing, and a new "Start-time reminders" card (toggle "Remind the crew before they start" + "Remind them 15–120 min before start"). Same save/rollback pattern as the other rows. Backs the backend's daily digest and crew start-time reminder. tsc and eslint clean; checked in Chrome at 1440 px and 375 px, with no horizontal overflow. File: `components/portal/views/reminders-alerts-view.tsx`.
- **QA final full regression + CRM lifecycle trace** (no webapp code change):
  - **Result:** 396/396 AI Pass, 72 Fixed & Verified, synced to Notion.
  - **Coverage:** every portal re-crawled at 375 and 390 px in a real browser: 268 page loads, 0 sideways scroll, 0 off-screen controls, all drawers fit. The 8 browser-only cases pass.
  - **Reports updated:**
    - README-32-CRITICAL-BUGS-FIXED.md: E2E-004 and AI-PRO-005 notes, plus a new "Final regression check" section.
    - README-64-QA-WARNINGS-RESOLVED.md: a new "Final regression check" section.
    - AI-QA-Run-Report-2026-11-30.md: a new final-regression section.
  - Files: notpushfolder/qa/*.md, Request-Service-Master-Test-Cases.csv (AI Test Report column only).

- **QA hand-off docs + mobile proof screenshots** (no app code, account or data change):
  - Real 375×812 phone screenshots, taken while logged in as the QA Pro and QA Customer, of the 3 screens that
    overflowed before the grid fix. Each measures exactly 375 px wide.
    - Pro dashboard: full page, the Jobs & production chart, and the Co-pilot open.
    - Customer invoice detail.
    - Customer order detail.
  - Two plain-English reports for management:
    - `README-32-CRITICAL-BUGS-FIXED.md`: the 32 original failures plus 40 later fixes, which matches the 72
      Fixed & Verified rows in the CSV.
    - `README-64-QA-WARNINGS-RESOLVED.md`: the 64 hardening-pass warnings in 5 groups, matching the
      2026-12-01 warning list.
  - Files: `notpushfolder/qa/responsive-proof/*.png`, `notpushfolder/qa/README-32-CRITICAL-BUGS-FIXED.md`,
    `notpushfolder/qa/README-64-QA-WARNINGS-RESOLVED.md`. The screenshot script is
    `request-service-backend/.qa-tmp/pw/responsive-proof.mjs`.
- **QA final pass: Notion 396/396 AI Pass** — no web app code change.
  - **PUB-022:** one approved real AI design, verified on `/ai-kitchen-bath-designer`: the image renders, the
    "Your new room is ready!" toast shows and the console has 0 errors.
  - **RESP-PUB:** after the owner-approved swap of 3 dead inline blog photos (see the backend log), /blog and
    the 3 articles load at 375 px and 1280 px with 0 failed requests and 0 console lines. The public phone
    re-crawl (52 loads) is clean.
  - **Contact page:** shows 8:00 AM – 6:00 PM after the CMS hours fix.
  - **Bug Lifecycle:** RESP-PUB and PUB-022 set to Fixed & Verified.
  - **Notion after `npm run qa:sync`:** 396 rows, AI Pass 396, Fixed & Verified 72.
  - **Files:** `notpushfolder/qa/Request-Service-Master-Test-Cases.csv` and
    `notpushfolder/qa/AI-QA-Run-Report-2026-11-30.md`.
- **Step D — console leak audit** — raw error objects logged to the browser console print the API request config
  (incl. `Authorization: Bearer …`) and request/response bodies (chat messages, emails, addresses). New
  `lib/safe-log.ts` (`logError`) and `admin/src/lib/safe-log.js` (`logError` / `logWarn`) log only "HTTP status ·
  code · message"; every `console.error(label, err)` / `console.warn(label, err)` in the web app and admin now uses
  them. The Google address autocomplete's debug logs (what the customer types, full resolved home address,
  coordinates) are removed · lib/safe-log.ts (new), components/shared/google-address-autocomplete.tsx,
  components/api/encrypted.ts, components/blog/{blog-comments,blog-index}.tsx, components/portal/use-chat-threads.ts,
  components/portal/views/tasks-view.tsx, components/ui/unsaved-changes-dialog.tsx, lib/data/public-blogs.ts;
  admin/src/lib/safe-log.js (new), admin/src/api/encrypted.js, admin/src/pages/{chats,support-chat,unauthorized}.jsx,
  admin/src/components/layout/admin-shell.jsx, admin/src/components/ui/rich-text-editor.jsx,
  admin/src/lib/ckeditor-upload-adapter.js.
- **Step D — Cloudflare check loads on first interaction** — the Turnstile iframe on the sign-up screens printed
  ~70 environment-probe lines ("%c%d font-size:0;color:transparent …") into the console and downloaded its
  scripts on every page view. It now loads on the visitor's first tap / key / focus (same widget, options and
  "no submit without a token" rule; a same-size placeholder keeps the layout) · components/auth/turnstile-field.tsx.
- **Step D — footer shows the support email the admin sets (PUB-002)** — the footer preferred a legacy CMS
  field (`customerSupportEmail`) that the admin form can't edit, so admin changes never showed; the admin-edited
  `email` now wins (legacy field only a fallback; no data changed) · store/siteBrandingSlice.ts.
- **Step D — socket refreshes an expired token (WS-021)** — when the realtime socket is refused with
  `TokenExpiredError` (e.g. reconnecting after sleep) the app refreshes the access token over HTTP once; the new
  token re-creates the socket. apiFuntions is imported on demand there: a static import changed the store's
  circular-import evaluation order and broke /pro/dashboard/{contractors,vendors,reminders} ("Cannot access
  default export before initialization", caught by the crawl) · components/socket/SocketProvider.tsx,
  components/api/apiFuntions.ts (`refreshTokenForSocket`).
- **QA board: Step D synced** — 396 rows · 394 AI Pass / 2 AI Warning (PUB-022 needs one more image run; RESP-PUB:
  dead inline photos in 3 blog articles) · 70 Fixed & Verified. 8 intentional rules aligned (AUTH-020/029/030/054,
  PRO-030/049, WS-007, CUST-035) · notpushfolder/qa/{Request-Service-Master-Test-Cases.csv, AI-QA-Run-Report-2026-11-30.md}.
- **QA board: Step C synced**. The real-browser + phone-width audit (headless Chrome, 134 routes × 375/390px,
  all 5 roles) found 0 overflow, 0 page errors and 0 off-screen controls after the fixes below. 7 of the 8 browser-only cases pass
  (AUTH-020 stays a Warning: a customer lands on "/" by design). 6 new RESP-* rows. Notion: 396 rows · 376 pass /
  20 warning / 0 fail · 67 Fixed & Verified · notpushfolder/qa/{Request-Service-Master-Test-Cases.csv,
  AI-QA-Run-Report-2026-11-30.md}.
- **Step C — phone-width layout fix across the site** — on 375/390px phones several pages were wider than the
  screen (Pro dashboard 462px because of the Jobs & production chart, customer invoice detail 494px, order
  detail). Cause: grids that only set columns at `sm:`/`md:`/`lg:` get one implicit `auto` column on phones,
  and it grows to the widest child. Every such grid now also has a base `grid-cols-1` (a 0-min column, so content
  shrinks/wraps). 6 grids in the dashboard view, then 323 class strings in 144 .tsx files under components/
  and app/ (only grids with a breakpoint column count and no base one were changed) · components/portal/views/
  dashboard-view.tsx and 143 other components/app files.
- **Step C — sign out in one tab signs out the other tabs (AUTH-091)** — a second tab of the same role kept
  its in-memory sign-in and stayed on the dashboard after logging out elsewhere. New `CrossTabSessionSync`
  listens for the browser `storage` event on this tab's role slot; when the session is gone it signs out
  locally (`handleUserLogout({ silent, localOnly })` — `localOnly` skips the second server revoke). Other roles'
  tabs and token refreshes are ignored · components/auth/cross-tab-session-sync.tsx (new),
  components/api/apiFuntions.ts, components/providers/app-providers.tsx.
- **Step C — admin: super admin opening Support chat** (`admin/`) — the page asked for the
  `/direct-chats/admin` thread, which a super admin isn't allowed (403 + "Could not load chat with
  Administrator" toast). Owner/admin now go straight to Chats; staff with the chats permission keep the
  existing direct-thread redirect, and the page no longer loads the thread for either · admin/src/pages/support-chat.jsx.

### 2026-12-02

- **Step B — chat bubbles wrap long text** — customer AI bot and Pro co-pilot message bubbles (user and
  assistant) now break long unbroken text (pasted links, "aaaa…") instead of overflowing the chat:
  `[overflow-wrap:anywhere]` · components/bot-ai/BotChatWindow.tsx, components/pro-assistant/pro-assistant.tsx.
  Backend Step B fixes (order status in the customer bot, co-pilot estimate-for-customer, same-name techs,
  best-tech question) are in the backend log. QA CSV: 22 new AI-CUS / AI-PRO rows (5 Fixed & Verified).

- **QA board: Step 5 synced** — 343 pass / 25 warning / 0 fail, 56 "Fixed & Verified"; Notion 368 rows
  (the 2 blank hand-made pages moved to Notion's trash). AUTH-018 marked N/A by design (no Google sign-in),
  PRO-037 verified with a real AI estimate · notpushfolder/qa/{Request-Service-Master-Test-Cases.csv,
  AI-QA-Run-Report-2026-11-30.md}.

- **QA board: Step 4 synced** — 17 re-verified cases and 14 wording-aligned cases → AI Pass; 16 more
  "Fixed & Verified". Totals 335 pass / 33 warning / 0 fail over 368 CSV rows; Notion shows 370 because of 2
  blank pages added by hand there on 2026-11-30 (left untouched). Expected wording updated for CUST-011,
  CUST-046, ADM-038, CONT-005/006/014/021, TECH-007/011/013/020/021/027, PRO-013. New read-only
  notion-counts.js prints the live Notion tallies · notpushfolder/qa/{Request-Service-Master-Test-Cases.csv,
  AI-QA-Run-Report-2026-11-30.md, notion-counts.js}.

- **Technician site visits, crew deactivation messages** (backend log has the rules):
  - Technician schedule / dashboard: a site-visit row opens the visit's estimate (it used to open
    /estimates/<opportunity id> → "This estimate isn't assigned to you").
  - Clock in / out refusals that aren't about location (not assigned, view only…) are a toast; the
    Directions dialog stays for "You must be at the site location".
  - A deactivated technician / contractor's open session ends on the new role messages (with one
    toast); a refused sign-in no longer toasts twice (the blocked-account toast now fires only for
    an open session) · components/api/apiFuntions.ts, components/technician/tech-ui.tsx,
    components/technician/views/{technician-schedule-view,technician-dashboard-view}.tsx.

- **Warning list Group A part 2 (#10–17): one clear toast per refusal** (backend log has the rules):
  - Chat: sends are silent and ChatPanel shows the server's reason (was axios's "Request failed with
    status code 400"), with a 5,000-character check before sending; the customer and website chats
    no longer toast twice and a failed message shows Retry. Crew chat toasts the reason too.
  - Invoices: a "Warranty / no-charge visit" checkbox next to Send on a $0 draft; send / status
    changes toast once (they toasted 2–3 times) · `isWarrantyVisit` mapped.
  - Schedule / job dates: `updateSchedule` and the job-settings save are silent, so the "cannot be in
    the past" (and crew-conflict) message shows once.
  - Admin app: no change needed — lead dispatch / create and CMS saves already toast
    `err.data.message`, which is now the specific reason.
  · components/shared/chat-panel.tsx, components/account/customer-messages-view.tsx,
  components/marketplace/provider-chat.tsx, components/tech-chat/tech-chat-conversation.tsx,
  lib/api/{chat-client,crm-client,crm-mappers}.ts, lib/types/index.ts, store/{invoicesSlice,
  jobsSlice}.ts, components/portal/views/{record-detail-views,records-view}.tsx,
  components/portal/job-file.tsx.

### 2026-12-01

- **Wrong sign-in page toast: short and clean** — a Pro (or crew / customer) signing in on the wrong
  page now sees a short title ("This is a Pro account"), one line, and a "Pro sign-in" button. The
  long API sentence with the raw "(/pro/login)" path no longer squeezes beside the button. Other login
  errors never show a raw route · lib/login-portal-hint.ts.

- **Warning list Group A (#1–9): screens show the API's message, once** (backend log has the rules):
  - Customer order page: new Cancel order box (reason required) — instant before dispatch, "request"
    after; pending / declined request note; success toast uses the API message. Dispute, cancel and
    sign-off calls are silent so only one toast shows (sign-off used to toast errors twice).
  - Pro order detail: "The customer asked to cancel" banner with Approve (existing cancel) / Decline
    (new `declineCancellationRequest` thunk) · `cancellationRequest` mapped on Pro and customer orders.
  - Convert to job: the API call is silent and the screens toast the server message (the 409 "already
    converted") once — they used to toast twice and show axios's "Request failed with status code".
  - Account settings: password rule matches the server (8+ characters, no spaces).
  - Pro signup: a trade is required before continuing / before the code is texted.
  - Logout: `handleUserLogout` calls `POST auth/logout` (keepalive fetch, with the refresh token) before
    clearing the browser, so the server revokes the session and closes its sockets.
  - Admin app: Pro status change toasts the API message (open orders flagged); Customer Orders reads
    `?needsReview=true` with a banner and "Show all orders".
  · components/account/{customer-order-detail-view,account-settings-view}.tsx,
  components/portal/views/{order-detail-page-view,record-detail-views,records-view}.tsx,
  components/portal/estimate-v2/new-estimate-workspace-view.tsx, components/auth/provider-register-wizard.tsx,
  components/api/{apiFuntions,ApiRoutesFile}.ts, lib/api/crm-client.ts, lib/types/{order-booking,
  provider-order}.ts, store/{ordersSlice,providerOrdersSlice}.ts; admin/src/pages/{companies,
  company-detail,customer-orders}.jsx, admin/src/store/api/ordersApi.js.

- **QA board: hardening re-test synced** — targeted re-test of the money / crew / API safeguards
  (backend log); results written to the AI columns of the QA CSV and synced to Notion (14 cards):
  304 pass / 64 warning / 0 fail. Bug Lifecycle unchanged (34 Fixed & Verified) ·
  notpushfolder/qa/Request-Service-Master-Test-Cases.csv, notpushfolder/qa/AI-QA-Run-Report-2026-11-30.md.

### 2026-11-30

- **QA board: `Bug Lifecycle` column + signup password rule on the forms** — new CSV column and
  Notion select (None / Bug Found / In Progress / Fixed & Verified); the 34 cases fixed and verified
  in today's runs are "Fixed & Verified", the rest "None". `notion-sync.js` writes it on create and
  afterwards only while the Notion value is empty or still the one it last wrote
  (`.bug-lifecycle-sync.json` next to the script) — a value changed in Notion is never overwritten.
  The Notion overview now lists the column and the new auth rules. Customer and Pro signup forms
  now refuse passwords with spaces (same rule as the API: 8+ characters, no whitespace) ·
  notpushfolder/qa/{notion-sync.js,Request-Service-Master-Test-Cases.csv},
  components/auth/{customer-register-form,provider-register-wizard}.tsx.

- **Public chat uses the session / a guest chat token; real 404s for unknown links** (QA fixes,
  backend side in the API log). The website chat (Pro profile, request form, customer messages) now
  sends the signed-in session instead of `token: null`, stores the guest chat token the API returns
  when a guest starts a chat (`rs-chat-guest-token:<email>` in localStorage) and sends it as
  `X-Chat-Guest-Token` and on the guest socket (no guest socket without it). `/{token}` and
  `/e/{token}` call `notFound()` when the API says the estimate doesn't exist (was a 200 soft 404);
  `/pros/{slug}` checks in a new segment layout (above its loading.tsx, so the status can still be
  404). Only a definite API 404 counts as missing — an outage never turns pages into 404s ·
  lib/api/chat-client.ts, lib/booking/chat-store.ts, components/socket/{SocketProvider.tsx,socket-api.ts},
  lib/data/public-exists.ts, app/[token]/page.tsx, app/e/[token]/page.tsx,
  app/(marketing)/pros/[slug]/layout.tsx.
  Re-run results written to the QA CSV (AI columns only) and synced to Notion: 301 pass / 67 warning /
  0 fail; fix & re-run section added to the QA report · notpushfolder/qa/Request-Service-Master-Test-Cases.csv,
  notpushfolder/qa/AI-QA-Run-Report-2026-11-30.md.

- **AI QA run: all 368 cases tested and synced to Notion** (272 pass, 64 warning, 32 fail) — API-level
  run with 3–6 variations per case; results only in the AI Status / AI Test Report columns (manual
  columns untouched). `qa:sync` now pushes AI results from the CSV (`aiChanged` check; never back to
  Pending AI, manual QA columns still never written on update). Full findings + root causes:
  `notpushfolder/qa/AI-QA-Run-Report-2026-11-30.md`. Web-side findings: root `app/[token]/page.tsx`
  turns every one-segment URL into a 200 soft-404 (PUB-019); `/pros/<unknown>` also 200 · notpushfolder/qa/notion-sync.js,
  notpushfolder/qa/Request-Service-Master-Test-Cases.csv, notpushfolder/qa/AI-QA-Run-Report-2026-11-30.md.
- **QA tooling moved to `request_service_webapp/notpushfolder/qa/`** (git-ignored by the existing
  `/notpushfolder` rule in .gitignore; verified with git check-ignore and git status).
  - Moved from the repo root: `qa/` (master CSV, Notion-Overview-Summary.md, notion-sync.js),
    `package.json`, `package-lock.json`, `node_modules/`. The repo root now holds only .claude,
    CLAUDE.md, admin, request-service-backend and request_service_webapp.
  - The 12 existing files in notpushfolder (integration manuals, auth.md, usa_250_cities_areas.json)
    were kept, at the client's choice.
  - **package.json** scripts: `qa:sync` = `node notion-sync.js --once`, `qa:watch` = `--watch` (run
    from that folder).
  - **notion-sync.js:** finds the repo root by walking up to request-service-backend/ and reads its
    .env (plus an optional local .env); the CSV is the file next to it.
  - **Verified:** `npm run qa:sync` from the new folder → 368 unchanged; `qa:watch` restarted from
    there.

- **QA suite v2: Auth first, 368 cases, Sort Order, AI testing columns; Notion sync v2.**
  - `qa/Request-Service-Master-Test-Cases.csv` (20 columns): new `Sort Order`, `AI Status` (all
    Pending AI) and `AI Test Report` (blank).
    - Sections renumbered: 1 Auth & Registration (96) · 2 Public (29) · 3 Customer (47) · 4 Pro
      (47) · 5 Contractor (27) · 6 Technician (43) · 7 Admin (41) · 8 WebSockets (24) · 9 E2E
      (14).
    - Auth is grouped by role (Customer Signup / Login, Pro Signup / Login, Contractor, Technician,
      Admin & Sub-Admin, Login Security, Password Reset, Session & RBAC, Single Session). Customer
      / Pro signup cases moved there.
    - Every Scenario is prefixed with `[Role]` (`E2E: [All roles] …`).
    - +89 variations: email case / format, password boundaries / whitespace, missing fields, XSS,
      spaces, attempt countdown, NoSQL payload, wrong portals, 199 m vs 201 m geofence, double
      clicks, boundaries, upload limits, socket edge cases.
    - Existing TC IDs are kept, so manual results stay attached.
    - Findings written into the cases: customer password minimum is 6 vs Pro 8, no
      complexity / whitespace check, phone not unique, a Pro on /login is not refused by the API.
  - `qa/Notion-Overview-Summary.md` regenerated (section and Auth group tables, how to read a card,
    the two result tracks, business-rule checks).
  - **`qa/notion-sync.js` v2:**
    - syncs Sort Order;
    - creates AI Status / AI Test Report when missing; never overwrites either (or Status /
      Actual Result / Bug ID / Tester / Tested On); fills an empty AI Status with Pending AI once;
    - retires unused Section options;
    - sets views without a sort to Sort Order ascending (views API);
    - refreshes its own overview in place only when it changed (marker callout, inserted above
      the database, other content untouched).
  - **Run:**
    - the old watcher (still running v1) had already pushed the v2 CSV: 89 new rows created, case
      columns updated, nothing manual touched;
    - it was stopped; `qa:sync` v2 then added the 3 columns, refreshed the overview, updated 368
      rows, retired 2 old Section names and sorted "Default view" by Sort Order;
    - a re-run changed nothing (368 unchanged);
    - `qa:watch` restarted with v2.
  - No live tests or database access.

- **QA → Notion sync** (`qa/notion-sync.js`, root `package.json` with `qa:sync` / `qa:watch`).
  - The root `package.json` is new, private and holds QA tooling only (`@notionhq/client` 5.29,
    `csv-parse` 7, `chokidar` 5); it is not part of any app build.
  - Reads `NOTION_TOKEN` / `NOTION_PAGE_ID` from ./.env or request-service-backend/.env (never
    printed); optional `WEB_URL` / `ADMIN_URL` fill the {WEB} / {ADMIN} placeholders.
  - **Page:** when the page is empty, writes an overview once (callout, the section count table,
    how-to, business-rule checks — generated from the CSV, so no extra file in qa/).
  - **Database:** finds or creates the inline database "Test Cases – Section Wise (Master)"
    (Scenario title; Section / Module / Role / Type / Priority / Status selects; Tested On date;
    the rest text) and only adds missing columns / options to an existing one.
  - **Sync by TC ID:** creates new rows, updates changed managed columns, trashes rows that left
    the CSV. Status / Actual Result / Bug ID / Tester / Tested On are set only on creation and never
    overwritten. 3 parallel requests with the client's 429 retry; long text is split into
    1900-character chunks.
  - **First run:** 279 created in 91 s (some 429s retried automatically); the overview was placed
    above the database. Second run: 0 created / 0 updated / 279 unchanged. `qa:watch` was started
    for this session.

- **QA folder reduced to one file.** `qa/` now holds only `Request-Service-Master-Test-Cases.csv` (all
  279 cases, including the 49 Auth / RBAC ones). `Module-1-Auth-RBAC-Test-Cases.csv` and
  `Notion-Overview-Summary.md` were removed: their content is already in the master CSV / in the
  entry below.

- **QA Master Test Suite (279 cases)** — `qa/Request-Service-Master-Test-Cases.csv` (17-column BinsApp
  card schema) + `qa/Notion-Overview-Summary.md` (section counts, how to import, business-rule
  checks).
  - **Sections:** 1 Public 25 · 2 Auth & RBAC 49 (the earlier Module-1 cases remapped) · 3 Customer 40
    · 4 Pro 41 · 5 Contractor 22 · 6 Technician 35 · 7 Admin 35 · 8 WebSockets 20 · 9 E2E 12.
  - **Totals:** P0 133 / P1 105 / P2 41; Happy 152, Edge 70, Security 45, E2E 12. Every row is
    `Not Run`; Actual Result / Bug ID / Tester are blank.
  - Written from the code, not run live (no test data was created):
    - the real routes (webapp, admin, `/api/*` incl. crew `/api/technician|contractor/orders`);
    - Order statuses (BOOKING_REQUESTED → … → SETTLED / CANCELLED / DISPUTED) and validation /
      error messages;
    - the 200 m geofence, clock-in rules and completion photo rule;
    - socket events (ORDER_UPDATED, LEAD_CREATED, TIME_ENTRY_UPDATED, WORKER_LOCATION_UPDATED,
      technician / contractor:refresh, admin:counts, SESSION_REPLACED);
    - delete semantics.
  - **The summary flags where the request differs from the system:**
    - crew don't accept / reject;
    - contractors have no own technicians;
    - no per-order live feed for admins;
    - customer can cancel after dispatch;
    - Pro suspension mid-job is undefined;
    - payments are recorded, not charged.

- **QA: Module 1 manual test cases (Authentication & Role-Based Access)** —
  `qa/Module-1-Auth-RBAC-Test-Cases.csv` (repo root), for import into Notion as a database.
  - 49 cases: 40 Auth / RBAC + 9 WebSockets.
  - Columns: Test Case ID, Module, Role, Scenario Title, Pre-conditions, Test Steps, Expected Result,
    Status (all Untested), Actual Result / Bug Notes (blank), Priority.
  - **Covers:**
    - valid login for all 5 roles (Pro phone gate, technician username, admin two-step, sub-admin,
      recovery email);
    - invalid login: wrong password, 5-try lockout, per-IP limit, unknown account, wrong portal,
      inactive / suspended / Google-only;
    - role redirects; session persistence; silent token refresh; logout; password change
      signs out everything;
    - forgot / reset (SMS-only codes, expiry, reuse, resend limits, technician / contractor /
      admin rules);
    - URL and API access control (portal gates, 403s, IDOR, sub-admin modules, profile
      privilege escalation);
    - sockets: auth, the SESSION_REPLACED single-session lock, multi-device for customer / admin,
      logout disconnect, no cross-account events, reconnect.
  - Expected results quote the app's real routes and error messages. URLs use `{WEB}` /
    `{ADMIN}` placeholders for the environment under test.

### 2026-11-29

- **Admin "My Profile" made real** (`admin` app; backend: "Admin recovery email…" in the backend
  log).
  - `src/pages/profile.jsx`:
    - loads `GET /api/admin/profile` (new `store/api/adminProfileApi.js`, registered in
      `store/store.js`). The demo values (555-0199, Austin TX, admin@gmail.com, "Chief
      Technology…", "Member since Jan 2024") are gone;
    - **Save** → `PUT /api/admin/profile` (name, primary email, phone, office / address,
      timezone with a "use this device's" shortcut, job title, department, bio). It updates the
      Redux auth user (header / sidebar name and avatar) and shows real toasts;
    - **camera button** → a hidden file input (jpg / png / webp, ≤ 25 MB) → `/api/upload-image`
      → the URL is saved on the profile, with a spinner overlay;
    - a locked **Recovery & Security Alert Email** field (read-only + disabled, "Locked • Cannot be
      changed from UI" badge, helper text); its value is never sent;
    - "Refresh" reloads the profile;
    - **Security & Password** keeps the real `PUT /user/update-password` (current password
      checked). On success it signs out and goes to /login, because the backend ends every
      session;
    - removed unused imports.
  - `components/layout/admin-shell.jsx`: header avatar + menu card show the profile photo when
    set.
  - **Verified:**
    - eslint is clean on the page / API / store (admin-shell's remaining findings were already
      there); the production build passes;
    - headless Chrome, light and dark, 1500 px and 390 px (no horizontal scroll), with a mocked
      stateful API:
      - the form fills from the API with no demo values, and the recovery field is read-only and
        disabled with the badge and helper text;
      - a real file chosen → POST /upload-image (multipart) → PUT `{ avatar }` → the photo shows
        in the page and the header;
      - editing and saving → PUT with the 8 allowed fields, never recoveryEmail;
      - after a reload the name, phone, title and avatar persist.


- **Session lock clients simplified to the HTTP 401 only** (backend: "Session lock simplified").
  - **Webapp:**
    - `components/socket/SocketProvider.tsx` is back to the committed version (no
      `force_logout` or connect_error logic; the server disconnects old sockets);
    - `components/api/apiFuntions.ts`: on `401` + `code === "SESSION_REPLACED"` (an API call,
      or the refresh call itself) it skips refresh, clears auth and storage, redirects to the
      right login page and shows the backend's message;
    - `lib/session-replaced.ts` keeps that message across the redirect;
    - `store/redux-provider.tsx` shows it once. Fixed: its timer is no longer cancelled on
      cleanup, so the notice also shows under React StrictMode (dev).
  - **Admin:** the `src/lib/realtime/socket.js` listeners were removed.
    `baseQueryWithReauth.js` and the `apiFunctions.js` interceptor end the session on
    SESSION_REPLACED with the backend message (`src/lib/session-replaced.js`), and
    `pages/login.jsx` shows it.
  - **Audit:**
    - The only new effects are one `[]` effect in the webapp provider and one in the admin
      login page. The notice is read-and-removed, so it shows once. There is no state update in
      either effect, so no loops.
    - SESSION_REPLACED is not a refresh trigger (its message isn't in the refresh list; the admin
      checks it before refreshing). A refused refresh ends the session instead of retrying, and
      refresh stays single-flight (`refreshInFlight` / `refreshPromise` / `isRefreshing`).
    - Logout is guarded (`getAuthToken()` + `logoutInFlight`; admin `ending`), so parallel
      401s give one toast and one redirect, with no repeated API calls.
  - **Verified:**
    - webapp: `tsc` has no errors in the source; eslint is clean on the new file. The remaining
      errors in `apiFuntions.ts` (prefer-const, line 644) and `redux-provider.tsx` (refs) are on
      lines this didn't change;
    - admin: the build passes. Remaining eslint findings in `apiFunctions.js` / `login.jsx` were
      already there;
    - the webapp `next build` was not run (it would replace the running dev server's `.next`).


- **"Signed in on another device" sign-out (webapp + admin)** for the backend single-device lock
  (see the backend log).
  - **Webapp:**
    - `lib/session-replaced.ts` (new);
    - `components/api/apiFuntions.ts`: a 401 `code: "SESSION_REPLACED"` clears the session and
      redirects to the right login page, with no refresh attempt (the message isn't a refresh
      trigger, so no loop). A refresh refused with SESSION_REPLACED does the same, with no generic
      "session expired" toast. New export `endReplacedSession()`;
    - `components/socket/SocketProvider.tsx`: `force_logout`, or a handshake
      `connect_error` with SESSION_REPLACED, signs out the same way;
    - `store/redux-provider.tsx`: `SessionReplacedNotice` shows "You were logged out because
      your account was signed in on another device." once on the login page (sessionStorage
      flag across the redirect).
  - **Admin** (admins are never locked; this is a safety net):
    - `src/lib/session-replaced.js` (new);
    - `store/api/baseQueryWithReauth.js` and the axios interceptor in `api/apiFunctions.js`
      sign out cleanly on SESSION_REPLACED (also when the refresh says so);
    - `lib/realtime/socket.js` listens for `force_logout` and the handshake error;
    - `pages/login.jsx` shows the notice.
  - **Verified:**
    - webapp: `tsc --noEmit` has no errors in the source (only in the stale generated
      `.next/types`); eslint is clean on the new files. Remaining eslint errors in
      `apiFuntions.ts` (prefer-const) and `redux-provider.tsx` (refs) were already there;
    - admin: eslint is clean on the new / changed files; the remaining errors in
      `apiFunctions.js` / `login.jsx` (unused imports, an empty catch) were already there. The
      production build passes.
    - A full `next build` of the webapp was not run (it would replace the running dev server's
      `.next`).


### 2026-11-26

- **Admin AI Pricing & Labor: Add button in the toolbar, icon-only row actions, added categories
  hidden from Add** (`admin/src/pages/ai-pricing.jsx`). Client: HVAC already had a benchmark but
  was still in the Add dropdown.
  - **+ Add Benchmark** moved from the page header to the table toolbar, on the right, opposite the
    search (DataTable `extraFilters`). The header keeps only "Load US defaults".
  - Row **Edit / Delete** are now icon-only (pencil, red trash; `aria-label` and tooltip "Edit" /
    "Delete").
  - The Add dropdown no longer lists a category that already has a benchmark (backend change, see
    the backend log). The hint now says to edit those from the table.
  - **Verified:** eslint is clean and the build passes. Mocked-API browser run, light and dark
    (real service functions over stub models):
    - the picker leaves out every added category;
    - Plumbing drops out right after it is added;
    - Edit (no category fields) and the Delete confirmation still work.


- **Admin AI Pricing & Labor → CRUD table with Add / Edit / Delete modals** (replaces the
  all-categories table from earlier today). Client: list only what was added, with no Status
  column and no "Needs setup" rows.
  - **Table** (`admin/src/pages/ai-pricing.jsx`, shared `DataTable` in server mode): saved
    benchmarks only. Columns:
    - Service category (+ "Whole category" or "Sub-service: …", and a Paused badge if off);
    - Hourly rate;
    - Rate range;
    - Task hour rules (pills, "+N more");
    - Max hrs (other tasks);
    - Actions: **Edit** and **Delete** buttons.
  - Search is debounced (350 ms) and sent to the API (`?search=&page=&limit=`), with page /
    page-size controls; a new search resets to page 1, and deleting the last row of a page steps
    back.
  - Header: **+ Add Benchmark** (primary) and **Load US defaults** (secondary; it keeps the "Add
    missing only / Reset" dialog). The banner is removed.
  - Empty state: an Add button plus a note that the Co-pilot uses the built-in US values until
    then.
  - **Add modal:**
    - A Service category dropdown with server search and load-more on scroll (20 per page). It
      lists only categories that still have something to add.
    - Then **Applies to**: "Whole category" (only if not added) or one of its un-added
      sub-services.
    - Picking a standard category (Plumbing, Electrical, HVAC, Handyman, Bathroom) pre-fills its
      US values and rules, with a note.
    - Rate fields, Active checkbox and task rules as before.
  - **Edit modal:** the same form pre-filled, with no category / sub-service fields (the name is
    in the title); saves via PATCH.
  - **Delete:** a confirmation, "Are you sure you want to delete the AI pricing benchmark for X?",
    then DELETE.
  - The table refreshes after each change (RTK tag).
  - `store/api/aiPricingApi.js`: `getAiPricingBenchmarks({ search, page, limit })` and the new
    lazy `getAiPricingCategoryOptions`.
  - **Verified:**
    - eslint is clean and the build passes;
    - headless Chrome, light and dark, at 1600 px and 390 px (no horizontal scroll). The mocked
      API ran the **real new service functions** over in-memory stub models (no backend / DB),
      with 12 saved benchmarks and 30 categories:
      - the table showed 10 + 2 across 2 pages, and the columns had no Status;
      - searching "tile" made the call `GET ?search=tile&page=1&limit=10` and returned the
        Bathroom sub-service row;
      - the Add picker loaded 20 categories, then 30 after scrolling (page 2 call);
      - "plum" narrowed it to Plumbing, which pre-filled $125 and 8 rules;
      - Plumbing was added at $135 / $115–$160 (count 12 → 13);
      - Bathroom offered only its 2 un-added sub-services;
      - Edit had no category fields; $145 was saved and shown in the row;
      - the Delete confirmation removed Plumbing (count back to 12).


- **Admin AI Pricing & Labor: CRM table + pre-filled editor** (`admin/src/pages/ai-pricing.jsx`).
  Client: the card grid and the "built-in" vs "Not set" banner were confusing, and opening a
  built-in category showed "No task rules yet".
  - **Table** (the shared `DataTable`, like Pro Wallets): tabs All / Configured / Needs Setup
    with counts, plus search by category, sub-service, task or keyword. Columns:
    - Service category (sub-service count, and how many have their own rates);
    - Hourly rate with a Custom / US Default badge;
    - Rate range;
    - Task hour rules as pills ("Faucet · 1.5–4.5h", "+5 more", full name in the tooltip);
    - Max hrs (other tasks);
    - Status: an Active / Paused switch for saved benchmarks (PATCH `isActive`), "Active ·
      default" for built-in ones, "Needs setup" otherwise;
    - Action: **Edit Rules** (or **Set up** for categories with nothing).
  - The banner and the cards are removed. "Load US standard defaults" stays at the top right.
  - **Editor:** a category still on the built-in US values now opens with those values filled in
    (rates, cap, every task rule and keyword), with a "US default" badge and a note. Save creates
    the admin benchmark from them.
  - Editor footer pinned to the sheet's bottom edge (rule inputs showed below it).
  - `components/data-table/data-table.jsx`: new opt-in `hideActionsColumn` prop (default off;
    other pages unchanged) so this page shows its own Action column instead of OPTIONS.
  - **Verified:**
    - eslint is clean on the page; the 5 errors in `data-table.jsx` were already there;
    - the production build passes;
    - checked in headless Chrome at 1600 px and 390 px, light and dark, against mocked API
      responses only (no admin login; nothing reached the backend or DB):
      - Plumbing opens pre-filled ($125, $95–$165, 8 h, 8 rules);
      - Save sends POST Plumbing with all 8 rules and the edited $135;
      - the switch sends PATCH `{ isActive: false }`;
      - the tabs show 9 / 5 / 4;
      - searching "faucet" leaves only Plumbing;
      - no horizontal scroll at 390 px.
  - Backend: see "AI pricing list returns the full built-in defaults" in the backend log
    (restart needed).


- **Admin AI Pricing & Labor: card "Configure →" and header button; live Co-pilot verification.**
  - **Polish** (`admin/src/pages/ai-pricing.jsx`):
    - "Load US standard defaults" can't wrap or shrink (`shrink-0 whitespace-nowrap`).
    - Every category card has a footer, "Set up / Edit rates & task rules · Configure →", that
      turns primary on hover (the arrow nudges), plus a light tint on hover and a focus ring.
    - eslint is clean.
  - **Not done:** the browser check of the page and the admin steps of the test (save Plumbing
    $135 → Co-pilot → change to $145 → delete). No admin login was available, the client chose
    "Co-pilot only", and no admin token was created.
  - **Live Co-pilot verification** (backend started 17:55 with the final code; real AI; test
    conversations deleted; the saved Bathroom Remodeling $20/hr benchmark was not touched):
    - "Create an estimate: replace a kitchen faucet and check under-sink shutoff valves", and the
      same with "Draft a plumbing estimate…", both returned:
      - Replace kitchen faucet 2.5 h (faucet rule 1.5–4.5 h);
      - Check under-sink shutoff valves 1.5 h (valve rule 0.5–2 h);
      - both at $101.68/hr = $406.72. That is this Pro's own plumbing rate from past estimates,
        kept because it is inside the built-in Plumbing range ($95–$165).
    - With an admin Plumbing benchmark of $135 (min $115), the same Pro rate would be outside the
      range, so the lines would get $135/hr.
    - The exact wording "Replace a kitchen faucet and check under-sink shutoff valves" (no word
      "estimate") is routed as a service request: the Co-pilot asks for the customer first. That
      is existing routing, unrelated to the benchmarks.


- **Admin portal: AI Pricing & Labor page** (in the `admin` app — the admin portal lives there, not
  in this webapp). Backend: see the backend log, "Admin AI Pricing & Labor benchmarks".
  - **Page:** `admin/src/pages/ai-pricing.jsx` at `/ai-pricing`, under **AI Tools** in the
    sidebar (`lib/navigation.js`), permission module `ai_pricing` (`lib/permissions.js`,
    `App.jsx` route guard).
  - **API:** RTK Query `store/api/aiPricingApi.js` (list / create / update / delete / seed),
    registered in `store/store.js`.
  - **Cards:**
    - One card per platform category, with search and a Configured / Not configured filter.
    - Each card shows the hourly rate, or "built-in" for standard categories not saved yet, the
      task rule count, sub-service benchmarks, and Paused / Not on platform badges.
    - A banner lists the standard categories still on the built-in US values.
  - **Editor** (side sheet):
    - Scope: the whole category or one of its sub-services.
    - Rate fields: default / min / max rate and the max hours for any other labor line, plus an
      Active switch.
    - A task rules list: task name, keyword tags (type + Enter), unit (12 units), Min / Typical /
      Max hrs and an optional rate override; add and delete rows.
    - Checks Min ≤ Typical ≤ Max and the rate range before saving, with a toast on save.
    - Delete benchmark asks for confirmation.
  - **"Load US standard defaults":** loads at once when nothing is saved; otherwise it asks
    "Add missing only" or "Reset those categories".
  - Light and dark use the app's own tokens and badge tones.
  - **Verified:** eslint is clean and the production build passes (built to a scratch folder). It
    was not opened in the browser — that needs an admin login.


- **Co-pilot expanded view: wider chat column.** Client: too much empty space left and right of the chat.
  The message stream and composer went from `max-w-4xl` (896px) to `max-w-6xl` (1152px), still
  centered and aligned (`components/pro-assistant/pro-assistant.tsx`). Verified at 1800px in light and
  dark: column and composer are both 1152px, offset 0, no errors.

- **Co-pilot expanded workspace polish (Claude / Gemini style).** Client request (4 items).
  - **Tinted left pane with animation** (`pro-assistant.tsx`):
    - The sidebar (270px) and the icon rail (48px) share one container: `bg-slate-50/80
      dark:bg-slate-900/60` with a border separator.
    - Its width animates (`transition-[width] duration-300`), and the rail and list fade in.
  - **Date groups** (`history-panel.tsx` `dateGroups`, sidebar only):
    - Today / Yesterday / Previous 7 days / Older headers.
    - Rows have `rounded-lg` hover and active states, show time and message count only (no
      preview), and keep rename / delete hidden until hover.
  - **Centered welcome** (expanded, empty conversation only; the small window keeps the chips):
    - The Co-pilot badge, "How can I help run your business today?" and a short subtitle.
    - A 3-column grid (2 on medium) of up to 6 starter cards:
      - "Draft a/an <category> estimate" from the Pro's categories, which sends the same message
        as the chip;
      - How's business today?, Show overdue invoices, and Who should take my next job?
  - **Centered column:** in the expanded view the message stream and the composer are
    `max-w-4xl mx-auto` (was max-w-7xl and a padding calc). The list reserves scrollbar space
    on both sides so the column lines up exactly with the composer.
  - **Verified** in headless Chrome at 1600px, light and dark (faked draft reply, writes blocked):
    - the sidebar is 270px, tinted with a border, with Today and Previous 7 days groups, 8px row
      radius, and actions hidden until hover;
    - collapse animates 270 → 105 (mid) → 48, and expand 48 → 214 → 270;
    - the hero is centered at offset 0,0 with 3 columns and 6 cards, and a card sends its
      message;
    - the chat column and composer are both 896px and line up exactly;
    - no errors; tsc and eslint are clean.

- **Co-pilot: collapsed sidebar becomes a slim icon rail; narrower Unit / Rate in the expanded
  table.** Client: collapsing the sidebar hid it completely (unclear how to reopen it), and Unit /
  Rate were wider than needed.
  - **Rail** (`components/pro-assistant/pro-assistant.tsx`): with the expanded window's sidebar
    collapsed, a 48px rail stays on the left, Gemini-style, with three icon buttons and tooltips:
    - **Expand sidebar** (PanelLeftOpen) reopens the list;
    - **New conversation** (SquarePen) starts a chat without expanding;
    - **Search conversations** opens the sidebar and focuses its search box (`focusSearchKey`
      prop on `history-panel.tsx`).
    - The header's New conversation button now shows only in the small window (and on phones).
      The "Show conversation sidebar" header button was removed, because the rail replaces it.
  - **Widths** (`estimate-draft-card.tsx` `WIDE_LINE_GRID`):
    - Unit 6.75rem → 5.625rem (90px) and Rate 5.25rem → 5.125rem (82px), so Description gets the
      space.
    - The Unit trigger uses 11px text, a 12px chevron and tighter padding, so the longest label
      ("Labor + Mat.") still fits.
    - The rate input's left padding was tightened.
  - **Verified** in headless Chrome, light and dark (faked draft reply, writes blocked):
    - the rail is 48px with 3 buttons and tooltips;
    - New conversation keeps the rail collapsed, Search opens the sidebar with the search box
      focused, and Expand reopens it;
    - expanded widths are Unit 90 / Rate 82, and Description grows from 391 to 631px with the
      rail;
    - no number or unit text is cut (1234.56, 14814.72, "Labor + Mat.");
    - no errors; tsc and eslint are clean.

- **Co-pilot polish: compact line rows, Claude-style conversation sidebar, history only when there is
  some.** Client request (3 items; the friendly small-talk replies are the backend change logged
  the same day).
  - **Compact rows** (`components/pro-assistant/estimate-draft-card.tsx` `DraftLineRow`):
    - less row padding and gap;
    - the controls are 26px tall (type pill, Qty, Unit, Rate, delete);
    - smaller photo thumbnail and "+ Add image" button.
    - **Qty and Rate are slimmer:**
      - narrow grid `2.75rem · 1fr · 5.25rem · auto`, so the Unit dropdown takes the rest;
      - wide grid columns Qty 3.25rem and Rate 5.25rem.
      - Both inputs have tighter padding and a smaller "$".
  - **Expanded window: conversation sidebar** (`history-panel.tsx` `variant="sidebar"`, wired in
    `pro-assistant.tsx`):
    - The left pane has "New conversation" on top, then "Recent conversations" with search,
      title, time and preview, an active highlight (`aria-current`), rename and delete.
    - It reloads when a chat is saved or switched.
    - It can be hidden: the header then shows "Show conversation sidebar" and the New
      conversation button.
    - The chat and composer are the right pane.
  - **Small window:**
    - The Conversation history button shows only once the Pro has saved chats (checked once
      when the panel first opens, or when this session saves one). First-time Pros get a
      clean header.
    - The history popover now says "New conversation".
  - **Verified** in headless Chrome, light and dark, in both window sizes:
    - with history simulated empty, there is no history button;
    - with history, the button is there and the popover lists chats with New conversation;
    - expanded: a 288px sidebar with New conversation, the list and one active row; hide and
      show both work;
    - "ok by", "thanks" and "hi" get the friendly replies from the backend;
    - in both sizes nothing passes the card's right edge and no input text is cut (1234.56
      fits);
    - no errors, and the test conversations were deleted;
    - tsc and eslint are clean.

- **Co-pilot: a revised draft updates the estimate already created from the chat (no duplicates).**
  Client: after "Estimate Est-6601 created", revising the draft (Budget option, + Permit
  allowance, + Premium option, or a chat change) still offered "Create estimate", which made a
  second estimate.
  - **Link** (`components/pro-assistant/pro-assistant.tsx`): a draft card is linked to the latest
    earlier card in the chat with the same title that created or updated an estimate. The created
    result now keeps `estimateId` and `opportunityId` (`PaCreatedEstimate` in
    `pro-assistant-api.ts`). Older chats only had the link, so the workspace id is read from it.
  - **Card** (`estimate-draft-card.tsx`):
    - The header reads "Revision of Est-6601", and a note says it is linked. Customer, property
      and category are hidden because they stay as on the estimate.
    - The main button is **Update Est-6601**. It sends a PUT that replaces the estimate's
      sections, lines, units, prices, material photos and notes, then shows "Estimate Est-6601
      updated" with Open. It stays in the chat instead of navigating.
    - If the estimate became a job, or was approved, declined, expired, closed or archived, the
      button reads "Est-6601 is locked" (disabled), with a notice and Open link.
    - "Create a separate estimate instead" (and back) is the explicit way to make a second one.
    - If the linked estimate was deleted, the card falls back to Create.
  - **Verified** in headless Chrome, light and dark, with faked AI replies (the Budget option chip
    included):
    - creating Est-… and then pressing Budget option gives "Update Est-…", and Update shows
      "updated";
    - a simulated lock shows the locked state, and "separate" brings back Create;
    - the API showed exactly one estimate per run, with the revised lines, photo, CAPS sections
      and notes.
    - Both test workspaces were deleted afterwards. No other writes; no errors; tsc and eslint
      are clean.
  - Note: the card numbers are the workspace numbers (Est-6601), the same as the existing
    "created" banner. The estimate page heading shows the estimate's own number (EST-…).

- **Co-pilot card: customer dropdown, and "Pick a customer to create" points to it.** Client: the
  customer list loaded only after typing, and the button was disabled with no hint where to go.
  - **Dropdown** (`components/pro-assistant/estimate-draft-card.tsx` `CustomerPicker`):
    - It is a "Select a customer" dropdown. Page 1 of the Pro's customers (20) loads as soon as
      the card shows.
    - Scrolling to the bottom of the menu loads the next page, until all of them are listed
      ("32 of 32 customers").
    - The search box in the menu filters, and Change customer reopens it.
  - **Button:**
    - "Pick a customer to create" stays clickable. It scrolls to the Customer field, flashes it in
      amber (`.copilot-attention` in `pro-assistant.css`, plain ring with reduced motion) and
      opens the dropdown.
    - With a customer picked, it becomes "Create estimate".
    - A missing service category flashes the category field the same way.
    - Other missing items keep the button disabled, as before.
  - **Save Draft** still works without a customer.
  - **Verified** in headless Chrome, light and dark (faked AI reply, all writes blocked):
    - customers API page 1 is called with no click, and the scroll loads page 2;
    - the button flashes the field and brings it into view with the menu open;
    - picking a customer turns the button into "Create estimate";
    - the notes box fits its text;
    - no errors; tsc and eslint are clean.

- **Co-pilot card: scope notes box grows with the text.** Client: long AI notes (Assumptions…) were
  squeezed into a 2-row box with a scrollbar. Now it grows with its content (up to 24rem, then scrolls)
  · `components/pro-assistant/estimate-draft-card.tsx`.

- **Co-pilot estimate card: 3-row lines, ALL CAPS sections, Save Draft + AI estimate history.**
  Client: in the narrow drawer the line totals could clip on the right, the material photo control
  was easy to miss, section titles should be ALL CAPS, and a drafted estimate could not be kept
  without creating it.
  - **Line layout** (`components/pro-assistant/estimate-draft-card.tsx` `DraftLineRow`): row 1 is
    description · Type · delete; row 2 is a grid of Qty · Unit (12 units) · $ Rate · Total. The total
    has its own auto-width column, right-aligned, so it never clips, and the rate gets the larger
    share with no number spinners, so prices like 1234.56 show in full. Row 3 appears on every
    Material line with a visible dashed **+ Add image** button (thumbnail, replace, remove, and the
    photo is carried into the estimate as before). The expanded co-pilot keeps one table row per
    line, with row 3 spanning underneath.
  - **ALL CAPS sections:**
    - The card stores and shows section names in caps (new, renamed, and from the AI).
    - The Manual Estimate Builder (`components/portal/estimate-v2/sectioned-line-items-editor.tsx`)
      shows headings and section totals in caps and saves new or renamed sections in caps.
    - Existing estimates' stored names are not changed; they only display in caps.
    - The print view already used caps.
  - **Save Draft** (card): saves the card as it is to the backend, without creating the estimate.
    - It saves the customer, property, category, sub-service, sections, lines, units, prices,
      material photos and notes.
    - The first save creates the draft; later saves update the same draft.
    - The button shows "Saved" until something changes, then "unsaved changes".
    - "Create estimate" from a saved draft marks it as created in history.
  - **AI estimate history** (new `components/pro-assistant/estimate-history-panel.tsx`; header button
    in `pro-assistant.tsx`): lists saved drafts and estimates drafted in chats, with title,
    customer, total, date and time, and item count, plus search.
    - A saved draft reopens at the end of the chat as an editable card. Delete is on saved drafts only.
    - A chat draft opens its conversation.
  - **API** (`pro-assistant-api.ts`): `listAssistantEstimateHistory`, `getAssistantDraft`,
    `saveAssistantDraft`, `deleteAssistantDraft`, `draftId` on create, and new optional draft
    fields (`savedDraftId`, `savedAt`, `categoryName`, `subcategoryName`, `addressId`).
  - **Verified** in headless Chrome, light and dark, with a faked AI reply:
    - nothing goes past the card's right edge, in the narrow and the expanded drawer;
    - totals and price inputs are not cut;
    - "+ Add image" shows on both Material rows, with the thumbnail;
    - sections read DEMOLITION & PREP and PLUMBING;
    - tsc and eslint are clean.
    - **Live against the restarted backend:**
      - Save Draft → 201 ("Saved");
      - an edit shows "unsaved changes", and saving again sends a PUT to the same draft;
      - History lists it with customer, total, date and time, and item count, next to "From chat"
        drafts;
      - reopening restores the customer, category, ALL CAPS sections, rate and photo;
      - delete removes it.
    - Each theme's test draft was deleted afterwards, and no other writes were made.

- **Co-pilot estimate card uses the app's dropdown.** Client: the card showed the browser's
  native `<select>` menus.
  - **Change** (`components/pro-assistant/estimate-draft-card.tsx`): Property, Service category,
    Sub-service, line Type and line Unit now use `components/ui/select`, the same as the estimate
    builder, through a small `CardSelect` wrapper.
    - **Menus:** open at `z-[100]`, above the co-pilot panel (z-index 61), with
      `data-lenis-prevent` so long lists scroll inside the menu.
    - **Empty values:** "Select category" is a placeholder; "Optional" / "None listed" / "Pick a
      category first" is a real first option mapped to "".
    - **Type** keeps its coloured pill (sky = Labor, amber = Material).
    - No native `<select>` is left in the card, and the unused `fieldClass` was removed.
  - **Checked** in headless Chrome as the test provider, light + dark:
    - **Fully faked:** the assistant reply was answered in the browser, the socket was blocked,
      and nothing was sent or saved.
    - **All five menus open above the panel:**
      - category: the Pro's 6 categories;
      - sub-service: Optional + 10;
      - property: 2 addresses;
      - type: 3;
      - unit: the 12 units.
    - **Picks applied:** Vanity replacement, Rental address, Material (its "Add image" appeared)
      and Sq. Ft.
    - No console errors. `tsc` and eslint are clean.

- **Closed estimates are fully read-only, starting with "Set schedule".**
  - **Bug:** "Set schedule" stayed clickable on converted / paid estimates (EST-210), so I
    audited every control on the estimate page across the lifecycle.
  - **Closed** (`estimateClosed` in `new-estimate-workspace-view.tsx`) means any of:
    - status Converted to job, Declined (`rejected`) or Expired;
    - the estimate has a job (which covers completed / paid jobs and invoices);
    - the opportunity is Lost.
  - Estimates have no Paid / Completed / Cancelled status of their own; those belong to the job
    and invoice that only exist after conversion. **Approved but not converted** stays
    schedulable, because the work still goes on the calendar before it becomes a job. Its line
    items were already locked.
  - **Now locked when closed:**
    - **Set / Change schedule** on each section header (`project-stages.tsx`
      `SectionStageButton readOnly`): a section that has a schedule shows a plain chip (time +
      progress dot, title says read-only); a section without one shows nothing.
    - **"Set start date / Reschedule stages"** in the summary is hidden, and the stages dialog
      and prompt can't open.
    - **Technician / contractor Change / Remove**, in the banner and in More actions. Before,
      they locked only on Lost or with a job; now Declined and Expired lock them too.
    - **Schedule tab** (`project-panels.tsx` `SchedulePanel readOnly`): view only. No drag,
      right-click or reassign dialog; clicking an item opens its record; the header says
      "view only".
    - **Preparation:** the prep-choice buttons are disabled. The findings / measurements /
      files / work-items panel (`existing-information-panel.tsx`) and the site-visits panel
      (`site-visits-panel.tsx`) take a `readOnly` prop: every write handler returns early and
      their controls are disabled. Site visits show a "view only" note.
    - **Change requests tab** (`job-requests-tab.tsx` / `contractor-review-dialog.tsx`
      `readOnly`): once the job is invoiced, completed or paid (the same rule the Change orders
      tab already used), there's no Accept / Reject. The dialog opens view-only and says "Not
      decided — this job is closed".
    - **Line items** (`line-items-editor.tsx`): locked rows no longer show "Add image" (it
      looked clickable while disabled). Disabled fields are now dimmed in dark mode too.
  - **Already locked, checked:** line items, scope, tax, discount, Save draft, Send, Build
    estimate, In-person presentation.
  - **Kept** (navigation / info): Open job, Open invoice, Print / PDF, View on map, Copy share
    link, Chat, Activity, Photos & files viewing, Customer. **Notes & updates** stays writable:
    it's office / crew notes, not a change to the estimate.
  - **Calendar hint** (`event-calendar.tsx`): read-only calendars now say "View only. Click an
    item to open it." The contractor and technician schedule pages, already read-only,
    previously said "Right-click for options. Drag and drop…".
  - **Checked** in headless Chrome as the test provider on EST-210 (converted → JOB-983, invoice
    INV-874 Paid), light + dark, with every non-GET API call blocked:
    - no Set / Change schedule or Reschedule buttons;
    - Change / Remove technician disabled;
    - 24/24 line-item controls disabled, scope disabled;
    - no Save, Send or Build;
    - Open job / Open invoice present;
    - More actions = Print / PDF, View on map, Copy share link;
    - Schedule tab "view only";
    - no Accept / Reject on Change requests;
    - no console errors;
    - `tsc` and eslint report 0 errors (one older unused-variable warning).
    - **Blocked:** only the page's "actions seen" pings. The test also allowed the test
      login's sign-in and token refresh.
  - Files: `components/portal/estimate-v2/{new-estimate-workspace-view,project-stages,project-panels,existing-information-panel,site-visits-panel}.tsx`,
    `components/portal/{job-requests-tab,contractor-review-dialog,line-items-editor,event-calendar}.tsx`.

- **12 standard pricing units everywhere; Co-pilot estimate card matches the builder and takes
  material photos.** Client request.
  - **Units** (new `lib/pricing-units.ts`): Fixed, Hourly, Daily, Unit, Sq. Ft., Lin. Ft., Labor,
    Materials, Labor + Mat., T&M, Custom, Recurring — in that order, for **every** line type.
    - Before: labour lines could only pick Hour, and material / equipment lines only Each / Feet / Sqft.
    - **Stored values:** the four old units keep their codes (`hr`, `ea`, `sq ft`, `ft`), so
      saved records, AI pricing (labour = `hr`) and documents behave exactly as before. The new
      units store their label (`Fixed`, `Daily`, `T&M`, …).
    - **Legacy spellings** (hour, each, sqft, lf, day, …) show as the matching unit.
    - **Unknown saved units** (e.g. `gal`) stay as an extra option on that one line, so nothing
      is lost.
    - **Changing a line's type** keeps its unit; a default (`hr` for labour, `ea` otherwise) is
      used only when the unit is empty.
    - **Where:**
      - `components/portal/line-items-editor.tsx`, which covers the Manual Estimate Builder,
        job costing, invoices and change orders. The unit column is widened to fit "Labor + Mat.".
      - `components/portal/estimate-v2/work-items-editor.tsx` (site-visit work items).
      - `invoice-file.tsx` unit labels.
      - The Co-pilot card.
    - Not changed: site-visit *measurement* units (dimensions), and the Fixed Service
      "Per job / visit / hour" price basis. That one is a backend-validated enum shown on
      public listings, not a line-item unit.
    - `use-job-costing.ts` `repairCostLineKind` no longer turns `hr` lines into labour, since
      materials can now be billed Hourly. It checks the description only.
  - **Co-pilot estimate card** (`components/pro-assistant/estimate-draft-card.tsx`, new
    `DraftLineRow`):
    - **Columns:** same as the builder (Description · Type · Qty · Unit · Rate · Total).
      Narrow window: two rows per line.
    - **Fields:** editable title/description, qty, the 12-unit dropdown, rate and line total.
    - **Material photo**, same as the builder: "Add image" / "Replace image", a thumbnail that
      opens full size, and a remove ×. One photo per line.
    - **Switching a line away from Material** drops its photo (builder rule).
    - **On Create**, the material photos and units go to the new estimate's lines.
      `PaDraftItem.images` was added in `pro-assistant-api.ts`.
  - **Checked** in headless Chrome as the test provider, light + dark:
    - **Card:** 3 lines, all 12 units in order, and `gal` kept as a 13th option on its line.
      Units changed to Daily / Sq. Ft.
    - **Photo:** upload showed a thumbnail + "Replace image", remove cleared it, and re-upload
      worked.
    - **Create:** the request carried `unit: "Daily"`, `unit: "sq ft"`, `unit: "gal"` and the
      photo on the material line.
    - **Narrow layout:** "Add image" is visible.
    - **Builder (EST-726):** saved `hr` lines show "Hourly", and the dropdown lists the 12 units.
    - `tsc` and eslint report 0 errors. The 3 remaining warnings are older unused variables.
    - **Nothing was saved:**
      - the AI reply, image upload and "Create estimate" calls were answered inside the test
        browser;
      - the socket was blocked;
      - every other write to the API was blocked;
      - no estimate or upload was created.
    - **One exception:** on the first test run the socket block didn't take effect, and one
      real Co-pilot conversation ("Draft an estimate for Test Customer: replace kitchen
      faucet", 4 messages) was saved for the test provider. I deleted exactly that one record
      (`6b08011434d6f53849dec758`, matched by id, owner and text). There were no other
      records: 0 actions, no estimate.
  - Files: `lib/pricing-units.ts` (new), `components/portal/line-items-editor.tsx`,
    `components/portal/estimate-v2/work-items-editor.tsx`, `components/portal/invoice-file.tsx`,
    `components/portal/use-job-costing.ts`, `components/pro-assistant/estimate-draft-card.tsx`,
    `components/pro-assistant/pro-assistant-api.ts`.

- **Business Profile columns balance themselves, so the Premium card no longer leaves a gap.**
  - **Client:** the layout should look the same whether or not there's a Premium card. A big
    empty space opened under Working hours because the right column (Premium + Wallet +
    Services + Jobs) ran much longer than the left. Without Premium, the opposite happened.
  - **Change** (`components/portal/views/business-profile-detail-view.tsx`, new
    `useBalancedColumns`):
    - Business Profile + About stay top-left and Premium + Wallet stay top-right.
    - Coverage, Working hours, Services and Jobs are movable. On desktop (lg+) the page measures
      them and picks the split, out of 16, where the two columns end closest; order within each
      column is kept.
    - The last card in each column then stretches to the bottom, so both columns end on one line.
    - **Re-runs** only when the page width, the fixed top cards' height (Premium loading or
      switching on/off) or the data changes. Heights are read with the stretch switched off
      inside the same frame, so a move can't trigger another move.
    - Below lg, the order is unchanged.
  - **Checked** in headless Chrome (Premium Active faked with 9 payments, and the real "not
    offered" state):
    - the two column bottoms are equal (gap 0) at 1440, 1280 and 1040, in light and dark;
    - 820 px is a single column, in the old order;
    - no horizontal overflow and no console errors;
    - `tsc` and eslint are clean.
  - Files: `components/portal/views/business-profile-detail-view.tsx`.

- **Edit-profile Back moved to the top action row; Premium payments now scroll.** Client request.
  - **Wizard** (`components/portal/views/profile-view.tsx`): the boxed bottom-left `Back`
    button is gone.
    - Back now sits on the left of the Update / Next row, under the step bar.
    - It's a plain ← arrow plus underlined text in the primary navy, with no background or
      border. In dark mode the `--primary` token makes it light blue.
    - Hidden on step 1, where the header's arrow already returns to Business Profile.
  - **Premium card** (`components/portal/premium-profile-card.tsx`):
    - **Payments list:** shows every payment (was capped at 5) in a `max-h-[210px]
      overflow-y-auto overscroll-contain pr-1` scroller, with `data-lenis-prevent` so the
      wheel scrolls the list, not the page. An "N payments" count appears once there are
      more than 3.
    - **Width guards:** the card root has `min-w-0`, and summary-row values wrap inside the
      card (`min-w-0 text-right wrap-break-word`) instead of widening it.
    - **Card height** with 9 payments: 846 → 672 px at 1040, 684 → 610 px at 1440.
  - **Horizontal overflow didn't reproduce.**
    - I faked an Active Premium with 9 payments in the browser and measured at 1024, 1040,
      1280 and 1440 px, with and without `#premium`, in light and dark. The page never got
      wider than the viewport, `scrollX` stayed 0, and no container was scrolled sideways.
    - The client's screenshots also cut off the Windows taskbar and Chrome's bookmarks bar on
      the left, so the crop is probably the screenshot itself.
    - The portfolio table is wider than its column at ≤1040 px, but it sits in its own
      `overflow-x-auto` wrapper.
  - **Checked** in headless Chrome as the test provider (premium GET faked; nothing written):
    - **Settings:** list 210 px tall, scrolls, page `scrollX` 0, in light and dark.
    - **Wizard step 1:** no Back.
    - **Step 2:** Back has a transparent background, no border, underline, navy `#003f7d`
      (light blue in dark), on the same row as Update. Clicking it returns to step 1, and no
      other Back button remains.
    - **390 px mobile:** no overflow.
    - No console errors. `tsc` and eslint are clean for both files.
  - Files: `components/portal/views/profile-view.tsx`, `components/portal/premium-profile-card.tsx`.

- **Crawl-trap rules in robots, slower search debounce, admin "Clear Public Cache" button.**
  Part of the client's bot-traffic and performance pass. See the backend log for 2026-11-26.
  - **`app/robots.ts`:**
    - also disallows `/dashboard/`, `/admin/`, `/*?*sortBy=` and `/*?*subCategory=`;
    - `/` stays allowed, pagination stays crawlable, and the sitemap is unchanged;
    - today's directory URLs don't use those two params, so these rules are a guard for later.
  - **Search debounce:** the services directory and category explorer went from 220 ms to
    **350 ms** (`SEARCH_DEBOUNCE_MS`), so typing sends one request. The location-wait delay is
    unchanged.
  - **Server fetches:** already use `revalidate` (300–3600 s) for public catalog data, so no
    change. Client fetches have no cache-busting.
  - **Admin** (`admin/src/pages/settings.jsx`, `admin/src/store/api/cmsApi.js`): a **Clear
    Public Cache** button in the Settings header. It calls `POST /admin/clear-cache` and shows
    only to users who can edit settings.
  - **Checked:**
    - `tsc` clean for the changed files;
    - the eslint errors are existing ones (refs during render in `services-directory.tsx`, and
      the unused `_` in `cmsApi.js`), none on changed lines.
  - Files: `app/robots.ts`, `components/marketplace/{services-directory,category-explorer}.tsx`,
    `admin/src/pages/settings.jsx`, `admin/src/store/api/cmsApi.js`.

- **API no longer uses Redis (stack line updated).** Redis was removed from the backend; see the
  backend log for 2026-11-26. The webapp and admin never used Redis, so neither app changed.
  Files: this log only.

### 2026-11-25
- **Admin `/tax`: read-only table + Edit modal (replaces inline editing)**
  - **Why:** client: rows were editable in place, without a modal. They wanted a read-only list with an Edit button that opens a modal and saves through the API.
  - **Table:**
    - City is plain text ("All cities", muted, on state-wide rows).
    - Rate is plain text (`formatRate`, e.g. `23.00%`, `9.195%`).
    - Actions are **Edit** (pencil) and **Delete**.
    - The inline inputs, the blur-save and the Save icon are removed (`RateInput`, the draft state and `commit`).
  - **Edit modal ("Edit Tax Rate"):**
    - State is shown read-only.
    - City: city rows have an editable field with suggestions; a duplicate in the same state is refused. State-wide rows show "All cities (state-wide rate)", with a pointer to "Add tax rate" for adding a city.
    - Tax rate (%) takes up to 3 decimals and shows the current rate.
    - Save sends only what changed: state row → `PUT /admin/tax/:stateCode` `{rate, isActive}`; city row → `PUT /admin/tax/cities/:id` `{rate?, city?}`. No change → no request.
  - **Fix:** the shared `CityField` had `required`, which blocked the Add dialog's "leave City empty = state-wide rate" path. `required` is now a prop: off in Add, on in Edit.
  - **Data:** frontend only, same endpoints. No backend or DB change.
  - **Verified:** mocked browser; the API was intercepted, nothing was sent.
    - The table has 0 inputs, 0 save icons and 49 Edit buttons.
    - Huntsville → Madison at 9.195% sent `PUT city {rate: 9.195, city: "Madison"}`, and the row shows "Madison | 9.195%".
    - Texas at 8.125% sent `PUT state TX {rate: 8.125}`.
    - A no-change save sent nothing.
    - Add with empty City (Alabama 6.875%) sent `POST state`.
    - No errors.
  - **Files:** `admin/src/pages/tax.jsx`.
- **Tax rates with 3 decimal places (e.g. 9.195%): admin + webapp**
  - **Why:** client: rates like 9.195% must keep all 3 digits in input, display and dollar maths. The backend side is in the backend log.
  - **Admin `/tax` and Settings → Tax rates (`admin/src/pages/tax.jsx`):**
    - The Add modal and inline rate inputs accept up to 3 decimals: input regex `\d{0,3}(\.\d{0,3})?`, `parseRate` rounds to 3.
    - `formatRate` shows 2 decimals normally and 3 when there is a third ("4.00", "8.25", "9.195"). It is used in the table, the Average Rate KPI, the toasts, the hints and the delete dialog. The `toFixed(2)` calls were removed.
  - **Admin detail pages:** `formatTaxDisplay` (`admin-detail/labour-material-and-attachments.jsx`) shows up to 3 decimals.
  - **Admin Vite:** `optimizeDeps.include` gets react, react-dom, react-dom/client, the jsx runtimes and swiper/react. This prevents the duplicate-React blank page.
  - **Webapp (`lib/tax/state-tax.ts`):**
    - `formatTaxRatePercent` gives up to 3 decimals, without trailing zeros. It is used by the estimate PDF, invoice file, job costing, job file and record print.
    - New `impliedTaxRatePercent(tax, taxable)`: it uses the 2-decimal rate when that reproduces the saved cents tax, else 3. So $91.95 on $1,000 → 9.195, and $2.75 on $33.33 stays 8.25. It is used by `storedInvoiceMoney` (invoice "Tax (x%)") and the order sheet.
    - Live estimate maths (`moneyWithStateTax`, the estimate builder) already used the full rate.
  - **Fixed spots:**
    - `toFixed(2)` in `portal/orders/order-detail-sheet.tsx` and `account/customer-invoice-detail-dashboard-view.tsx`;
    - raw rate renders in `estimate-v2/new-estimate-workspace-view.tsx` and `views/order-detail-page-view.tsx` now go through `formatTaxRatePercent`.
  - **Verified:**
    - **Admin (mocked browser, no DB writes):** typing 9.195 in the modal stays 9.195; the POST sends `rate: 9.195`; the table shows 9.195 / 9.125 beside 9.50; the delete dialog shows 9.125%; the KPI shows 6.911%; the admin loads with the new Vite config.
    - **Webapp helpers (tsx):** format 9.195 → "9.195"; $1,000 @ 9.195% → tax 91.95, total 1,091.95; invoice label 9.195; $33.33 / $2.75 → 8.25.
    - **Type-check:** clean.
  - **Files:**
    - `admin/src/pages/tax.jsx`
    - `admin/src/components/admin-detail/labour-material-and-attachments.jsx`
    - `admin/vite.config.js`
    - `lib/tax/state-tax.ts`
    - `components/portal/orders/order-detail-sheet.tsx`
    - `components/account/customer-invoice-detail-dashboard-view.tsx`
    - `components/portal/estimate-v2/new-estimate-workspace-view.tsx`
    - `components/portal/views/order-detail-page-view.tsx`
- **`/kitchen-bath-design` studio: light header bar, shorter card**
  - **Why:** client: the dark navy studio header didn't look good, and the studio section was too tall.
  - **Header bar:** `bg-card` with a bottom border, primary-tint icon tile, dark "AI Design Studio" title, muted room · style line, a muted "finishes selected" pill and a primary-tint step pill. It replaces the navy gradient bar.
  - **Shorter (studio mode only):**
    - The empty upload box is `h-60 md:h-64`, replacing 16:9.
    - The lone "No photo yet" pill above the empty box is hidden.
    - The Photo step's 3 tips are hidden: they repeated the "Wide shot · Good light · Whole room" chips in the upload box. This is a new `PhotoStep` prop, `compact`.
    - The right panel padding is `md:p-6`.
  - **Heights:** 814 → 663 px at 1440, 756 → 649 at 1280, 1477 → 1147 at 820, 1608 → 1409 at 390.
  - **Verified:** headless Chrome, light and dark. Containers are flush, with no overflow or console errors. Sample rooms still load.
  - **Files:**
    - `components/ai-redesigner/redesigner-wizard.tsx`
    - `components/ai-redesigner/redesigner-steps.tsx`
- **`/kitchen-bath-design`: fixed the "jerk" right after load (designer rendered on first paint)**
  - **Cause:** measured in headless Chrome. The hero itself never moved (no layout shifts). The Live Studio below showed a spinner first (card 192 px). About 0.6 s later the client catalog fetch swapped in the designer, so the card grew to 756–1608 px depending on width and the page grew by about 600 px. The scrollbar jumped mid-scroll, and the first scroll pass hit a 50–67 ms frame.
  - **Fix:**
    - `RedesignerWizard` takes a new optional `initialCatalog` prop. The page passes the catalog it already fetches on the server.
    - The wizard uses it until the client fetch is ready, then switches to the store copy (same data).
    - Other callers are unchanged.
  - **Result:**
    - Card height is final from the first paint at every width (814 px at 1440 … 1608 px at 390).
    - Load long tasks went from 3 to 1.
    - Scrolling the hero: max frame 17 ms, 0 dropped frames.
    - No hydration or console errors. Sample rooms still load (Step 2 · Style).
  - **Files:**
    - `components/ai-redesigner/redesigner-wizard.tsx`
    - `app/(marketing)/kitchen-bath-design/page.tsx`
- **`/kitchen-bath-design`: light, compact hero; sleeker customize swatches**
  - **Why:** client liked the new How it works / customize panel and lookbook (kept as is). The full-bleed navy hero felt heavy under the white navbar.
  - **Hero:**
    - background `bg-gradient-to-b from-slate-50/90 via-white to-white` (dark: slate → background) with one faint primary glow;
    - dark headline with "Design Tool" in brand navy;
    - muted body copy;
    - primary navy "Start Designing Free ↓" + outline "Get a Free Quote" (`rounded-xl`);
    - green ✓ trust items.
    - Tighter padding (`pt-5/6 pb-12/14`) and equal columns.
    - Before/after card: `rounded-3xl`, soft `shadow-xl`, `aspect-[16/11] max-h-[400px]`.
    - "Previewed finishes" is now a light frosted-white floating card (border + shadow; dark: slate-800).
    - Hero height at 1440 is about 485 px, down from about 625 px.
  - **Customize panel:** material tiles are `h-16` instead of tall `aspect-[5/4]`.
  - **Verified:** headless Chrome at 1440 / 820 / 390, light and dark. Containers are flush (144–1296 at 1440), with no overflow and no console errors.
  - **Files:**
    - `app/(marketing)/kitchen-bath-design/page.tsx`
    - `components/ai-redesigner/kitchen-bath-sections.tsx`
- **`/kitchen-bath-design`: flagship "AI Interior Remodeling Studio" structure**
  - **Why:** client: still too similar to the standard pages, because only the borders changed. They wanted the structure to be genuinely different, within the brand palette (navy `#082447`–`#0F3868`, slate, white).
  - **Hero:** deep-navy gradient with soft light pools.
    - glass pill badge ("AI Interior Remodeling Studio");
    - white h1 (same SEO text);
    - white "Start Designing Free ↓" + glass outline "Get a Free Quote";
    - glass ✓ trust pills.
    - Before/after sits in a glass-bordered showcase card with a floating "Previewed finishes" bar. It shows the showcase style's default finish names when the admin set a style. The admin's showcase has none yet, so it reads "Same room, new cabinets, counters & fixtures".
  - **Studio (`RedesignerWizard studio`):**
    - **Navy bar:** "AI Design Studio", room · style, finishes count, and a white step pill.
    - **Empty state:** the dropzone is shorter (16:9 from `sm`; 4:3 on phones). Below it, an **"Or test instantly with a sample room"** strip shows up to 4 thumbnails (2 kitchen, 2 bathroom): the admin's showcase "before" photo and style photos.
    - **Sample click:** sets the room, uses the photo's existing https storage URL as the source (no upload, no write; the API accepts any https `sourceImage`) and jumps to the Style step.
    - Finish tiles get a tactile highlight and shadow.
  - **How it works:** replaced the 3 step cards with a split.
    - Left: vertical timeline with navy icon nodes.
    - Right: new **`CustomizeShowcase`**, a "What you can customize" card with a navy header, a Kitchen/Bathroom toggle, category tabs (the admin's labels), shape chips and real colour/material tiles from the catalog, plus "Load in Studio".
  - **Lookbook:** 16:10 photos, finish tags (colour dot + name), "Load in Studio →".
  - **Quote CTA and FAQ:** two-column, unchanged structure.
  - **Verified:** headless Chrome at 1440 / 820 / 390, light and dark.
    - Containers are 144–1296 at 1440 (flush with the logo and "Join as Pro"), 32–788 at 820 and 20–370 at 390.
    - No overflow and no console errors.
    - Clicking a sample loaded the kitchen photo and moved to "Step 2 of 4 · Style" with no upload.
  - **Files:**
    - `app/(marketing)/kitchen-bath-design/page.tsx`
    - `components/ai-redesigner/{kitchen-bath-sections,redesigner-wizard,finish-swatch}.tsx`
- **`/kitchen-bath-design`: rebuilt as clean, soft-elevated SaaS cards (replaces the blueprint/editorial look)**
  - **Why:** client: the graph-paper grid, square corners and technical labels (`PLATE 01`, `COST / PRIVACY / BUILD`, `No. 01`, `01 —`) looked like CAD, not a consumer remodeling site.
  - **Hero:**
    - soft slate-to-white gradient (dark: clean slate), no grid;
    - rounded pill badge;
    - h1 with "Design Tool" in navy;
    - `rounded-xl` CTAs;
    - inline green ✓ trust items.
    - Before/after sits in a `rounded-2xl` card with `shadow-xl`, using the new slider variant `"glass"`: frosted `rounded-full` Before/After pills and a circular handle with a soft ring.
  - **Designer (`studio` prop):**
    - one `rounded-2xl` card with soft shadow;
    - status bar with a "Design studio" pill, room · style, and finish/step pills;
    - plain slate preview panel (no grid);
    - `rounded-2xl` preview;
    - `rounded-xl` buttons.
    - Round step numbers, rounded swatches/chips and the room toggle are restored.
  - **Sections:**
    - centred pill eyebrow + title headers;
    - "How it works" as 3 elevated `rounded-2xl` cards (icon tile + "Step n" pill, hover lift);
    - style library as `rounded-2xl` cards with photo hover zoom, round finish swatches and an "Open in designer" button, behind a pill room toggle;
    - quote CTA as a `rounded-3xl` navy gradient with a frosted checklist panel and a white `rounded-xl` button;
    - FAQ back on the site's standard `cards` variant.
  - **Removed:**
    - the `.kb-page` tokens and the `kb-grid` / `kb-display` utilities (`globals.css`);
    - the FAQ `"architectural"` variant;
    - the slider `"plate"` variant.
  - **Fix:** the white quote button uses `data-keep-white`, because the global dark-mode rule repaints `.bg-white`.
  - **Verified:** headless Chrome, desktop light/dark and mobile.
    - Containers are 144–1296 px at 1440 (flush with the logo and "Join as Pro") and 20–370 px at 390.
    - No overflow and no console errors.
    - Read-only check.
  - **Files:**
    - `app/(marketing)/kitchen-bath-design/page.tsx`
    - `components/ai-redesigner/{kitchen-bath-sections,before-after-slider,redesigner-wizard,redesigner-steps,finish-swatch}.tsx`
    - `components/shared/faq-list.tsx`
    - `app/globals.css`
- **`/kitchen-bath-design`: back to the site font (Geist) everywhere**
  - **Why:** client feedback on the redesign below: the serif headings and typewriter (mono) labels looked unprofessional.
  - **Fonts:**
    - Removed the Newsreader serif (`next/font`) and every `font-mono` label.
    - Removed the italic accents. The navy colour accent stays.
    - `.kb-display` now uses the site heading font, semibold with tight tracking.
    - Step titles are back to the original style.
    - FAQ numbers use the sans font.
  - **Headings:** back to the site's normal sizes (h1 2rem → 2.9rem; section h2 2xl → 2rem).
  - **Unchanged:** layout, colours, studio workbench, lookbook, quote banner, and all functionality.
  - **Verified:** headless Chrome at desktop (light/dark) and mobile. Every heading resolves to Geist, containers are 144–1296 px at 1440, and there are no overflow or console errors.
  - **Files:**
    - `app/(marketing)/kitchen-bath-design/page.tsx`
    - `components/ai-redesigner/{kitchen-bath-sections,before-after-slider,redesigner-wizard,redesigner-steps}.tsx`
    - `components/shared/faq-list.tsx`
    - `app/globals.css`
- **`/kitchen-bath-design`: editorial "interior architecture studio" redesign**
  - **Why:** client feedback: "looks very weak … now looks like an accounting page". They wanted it a little different from the other pages, but without lots of colours.
  - **Palette:** navy + warm stone/alabaster neutrals + charcoal slate ink, with hairline borders.
    - Tokens are scoped to `.kb-page` in `app/globals.css`: `--kb-stone`, `--kb-linen`, `--kb-sand`, `--kb-ink`, `--kb-navy`, `--kb-line`, etc., with dark-mode values.
    - Utilities: `kb-grid` (drafting grid) and `kb-display`.
    - Headings use a Newsreader serif loaded with `next/font` on this page only.
  - **Hero:**
    - stone surface with a fine grid;
    - mono eyebrow badge;
    - serif h1 (same SEO text);
    - spec strip: Cost / Privacy / Build;
    - before/after slider framed as a portfolio plate, with mat, crop marks, "Plate 01" metadata, `BEFORE · EXISTING SPACE` / `AFTER · AI CONCEPT` tags and a larger tactile handle.
  - **Studio workbench:** `RedesignerWizard` gets a new `studio` prop. The page passes it. It is the only user, and behaviour is unchanged.
    - studio header bar: room · style · finishes selected · step;
    - stone drafting-grid canvas;
    - matted preview;
    - squarer controls and step markers.
    - Steps: serif step titles; room toggle as a raised tile.
    - Finish swatches: sample-board tiles (square cut, bevel).
  - **How it works:** an editorial process strip replaces the 3 boxes. It has oversized serif numerals, hairline dividers and spec labels (Input / Brief / Output).
  - **Style library:** lookbook on a stone backdrop.
    - editorial room tabs with a style count;
    - cards with a 16:11 photo and hover zoom, a "No. 01" tag, serif name, square material-sample chips and "Open in Studio →".
  - **Quote banner:** deep navy with a tonal grid, two columns (copy | checklist + CTA), refined borders.
  - **FAQ:** new `FaqList` variant `"architectural"`, with hairline rows and mono numerals. Other pages keep `"cards"`.
  - **Section headers:** index + eyebrow + serif title on the left, intro on the right.
  - **Unchanged:** all designer functions, anchors (#demo), the style → designer hand-off, admin FAQs/styles and JSON-LD.
  - **Verified:** headless Chrome at 1440 / 820 / 390 px, light and dark.
    - Every section container is 144–1296 px at 1440, flush with the navbar logo and "Join as Pro".
    - No horizontal overflow and no console errors.
    - Read-only check; nothing was written.
  - **Files:**
    - `app/(marketing)/kitchen-bath-design/page.tsx`
    - `components/ai-redesigner/{kitchen-bath-sections,before-after-slider,redesigner-wizard,redesigner-steps,finish-swatch}.tsx`
    - `components/shared/faq-list.tsx`
    - `app/globals.css`
- **Admin `/tax` table: State column first, editable City cell, no "Applies to" toggle**
  - **Why:** client feedback. City is the default rule; the whole-state option was the old behaviour. The City cell looked cluttered.
  - **Table:** columns are now State, City, Code, Tax Rate (%), Status, Actions. State-wide rows show an empty City cell (placeholder "All cities"). The "All cities / State default" badge, sub-text and row tint are removed.
  - **Typing a city into a state row's empty City cell** (Enter or Save) creates a **new** city rule for that state, using the row's rate. The state-wide record is never changed or replaced.
  - **Add dialog:** the "Applies to" radio is removed. State + City are always shown. Leaving City empty adds a state-wide rate, but only for a state that has none yet.
  - **Data:** frontend only. No existing record is modified.
  - **Verified:** headless browser with every API call mocked (no DB writes):
    - 48 state rows plus Huntsville, AL;
    - headers in the new order;
    - add, edit and delete-confirm all work;
    - typing a city on the Texas row sent `POST city Austin,TX` only;
    - real data unchanged.
  - **Files:** `admin/src/pages/tax.jsx`.

### 2026-11-24
- **Admin `/tax`: one unified tax table (replaces the City / State tabs)**
  - **Why:** client request. Admins wanted one list with every rule, so nothing is re-entered.
  - **Data:** frontend only. No backend or database change. The two existing record types are read from their APIs (`GET /admin/tax`, `GET /admin/tax/cities`) and merged. Nothing is migrated, rewritten or reset: all 48 state records and Huntsville, AL are untouched. Backend priority is unchanged: City + State rule → state rule → 0.
  - **Table:**
    - Columns: City, State, Code, Tax Rate (%), Status, Actions.
    - State-wide rows show an "All cities" badge with "State default". City rows show the city name (editable inline) and "Overrides state X%" or "No state-wide rate".
    - Sorted by state: the state-wide row first, then its cities.
    - Inline edit: the rate on every row (saves on blur, Enter or Save), and the city name on city rows (Enter / Save; duplicates are refused).
    - Delete always goes through the confirmation dialog, naming the exact rule and what applies next.
  - **KPIs:** state-wide rates, city rates, average rate, states without a state-wide rate.
  - **Add tax rate (one dialog):**
    - An "Applies to" choice: a specific city (State + City with suggestions) or the whole state (all cities).
    - A whole-state rate for a state that already has one is blocked, with a hint to edit it in the table.
  - **Settings → Tax rates:** renders the same panel (no tabs).
  - **Verified in a headless browser** against the running admin dev server. The page's API calls were intercepted in the browser, so **no write reached the server**, and no admin login was used. Real rates came from the read-only public `/api/public/tax-rate`.
    - One table with 49 rules (48 state-wide + Huntsville, AL); old tabs gone.
    - Add a city (Aurora, CO, via suggestions), edit its rate and rename it inline, delete it through the confirmation dialog.
    - The whole-state add is blocked for Colorado.
    - The real data compared identical before and after.
  - **Files:** `admin/src/pages/tax.jsx`.
- **City-based sales tax: admin `/tax` City Tax Rates + delete confirmation; Pro previews use the city rate**
  - **Why:** client request. Tax was state-only. The backend now resolves City rate → State rate → 0 (see backend log).
  - **Admin** (`admin/src/pages/tax.jsx`, `admin/src/store/api/taxApi.js`):
    - The page is now "Sales Tax Rates" with two tabs. The header button adds to the active tab.
    - **City Tax Rates** (default) has columns City (with the state rate under it), State, Code, Tax Rate (%), Status and Actions. Its KPIs are city rates, states covered, average city rate, and states with a fallback.
    - **State Tax Rates (fallback)** is the old table plus a "City overrides" KPI and a per-state city count.
    - Both tabs have inline edit + Save, and search by city, state or code.
    - The Add City dialog has State, City (suggestions from `/public/us-cities`, cities already configured hidden) and Rate, plus a hint naming the state rate it replaces.
    - **Fix:** the trash icon in both tables no longer deletes instantly. It opens a `DeleteConfirmDialog` naming the exact rule (e.g. "Austin, Texas (TX) · 8.30%") and what applies next, with Cancel / Confirm Delete.
    - Settings → Tax rates embeds the same tabs.
  - **Pro portal:**
    - `lib/tax/state-tax.ts` `fetchTaxRatePercent` accepts an address `{ city, state }` (a plain state still works) and sends `city`.
    - Callers now pass the city: estimate workspace (rate reuse keyed on state|city), create estimate / job dialogs, job costing, job file, and record detail (quote property address). Previews now match what the backend saves.
  - **Tested live** (admin UI on a test dev server against the test API):
    - Added Austin, TX at 8.25% via the modal and its suggestions.
    - Inline-edited it to 8.30%; the lookup returned 8.30 (city).
    - Trash → Cancel kept the rate; Trash → Confirm Delete removed it and Austin fell back to TX 8.20%.
    - State tab: trash opens the confirmation; Cancel left Alaska unchanged.
  - **Files:**
    - `admin/src/pages/tax.jsx`, `admin/src/store/api/taxApi.js`, `lib/tax/state-tax.ts`;
    - `components/portal/{create-work-dialogs,job-costing,job-file}.tsx`;
    - `components/portal/views/record-detail-views.tsx`;
    - `components/portal/estimate-v2/new-estimate-workspace-view.tsx`.
- **Kitchen & Bath Design style cards redone as compact cards**
  - **Why:** client feedback ("not good UI"). The tall cards with a finish table and chips were too busy, and styles without finishes (Minimalist, Japandi) left big empty cards.
  - **New card:**
    - a framed photo (inset, rounded) with the room tag on hover;
    - the name with a "Try →" pill, which fills on hover;
    - a two-line summary: the description, else the default finish names, else "The <style> <room> look, ready to customize.";
    - a slim segmented palette bar with the color names under it, or a dashed bar with "Choose your own finishes" when there's no palette.
  - Every card is the same height. The room switch's active tab is now solid primary. Behavior is unchanged: switching rooms, and a click selects the style in the designer (verified). Desktop, dark mode and 375px were checked.
  - **Files:** `components/ai-redesigner/kitchen-bath-sections.tsx`.
- **Kitchen & Bath Design page: site container width + original style-library cards**
  - **Why:** client request. The page used `max-w-6xl px-4` (narrower than the navbar), and the style grid's dark name/swatch pill over each photo looked too close to an outside reference site.
  - **Container:** every section (hero, live designer, how it works, style library, quote bridge, FAQ) now uses `container-site`, the same wrapper as the header and Home. Checked live: section edges match the navbar at 1440 (143–1283px), 820 (32–773px) and 375 (20–355px), with no horizontal overflow.
  - **Style library:** new copy ("Explore curated kitchen & bath styles" / "Pick a starting aesthetic, then customize cabinetry, surfaces, fixtures and finishes in the designer."). Each card now has:
    - the photo on top, with a room/finish tag in the top-left on hover;
    - a card footer with the style name and description;
    - the first 3 default finishes (e.g. "Cabinets: Shaker · Greige"), resolved from the catalog's finishes and room labels;
    - labeled color chips from the default color finishes, falling back to the style's swatches;
    - a "Try this style →" row.
  - **Room switch:** the Kitchen/Bathroom switch is restyled as a segmented control. Behavior is unchanged: switching rooms, and clicking a card selects that room and style in the designer and scrolls to it (verified). Dark mode and 375px were checked.
  - **Files:** `app/(marketing)/kitchen-bath-design/page.tsx`, `components/ai-redesigner/kitchen-bath-sections.tsx` (`StyleShowcase` now takes `finishes` + `rooms`).
- **Pro marketing site moved `/for-pros` → `/pros` (trade pages at `/pros/trades/<trade>`)**
  - **Why:** client request. `/pros/<slug>` already is the public Pro profile (customer page), so a separate `/pros/[trade]` route is impossible (Next.js can't have two dynamic segments at one level). The user chose "trades under /pros/trades".
  - **Routes** (folders moved):

    | Old | New |
    |---|---|
    | `(marketing)/for-pros/page.tsx` | `(marketing)/pros/page.tsx` |
    | `for-pros/pricing` | `pros/pricing` |
    | `for-pros/blog/**` | `pros/blog/**` |
    | `for-pros/locations/[state]/[city]` | `pros/locations/[state]/[city]` |
    | `for-pros/[trade]` | `pros/trades/[trade]` |
    | `(auth)/for-pros/join` | `(auth)/pros/join` |

    The `/for-pros-v1` preview page (which only redirected) was removed.
  - **Paths:**
    - `lib/pro-paths.ts`: `home /pros`, `pricing /pros/pricing`, new `blog /pros/blog`, `join` / `register /pros/join`, `trade(t) → /pros/trades/t`, `location → /pros/locations/…`.
    - New `PRO_SITE_SECTIONS` (pricing, join, blog, locations, trades). `isProMarketingPath` is true for `/pros` and those sections only, never for `/pros/<profile-slug>`.
    - Header, logo, footer, route guard, bot exclusion, session scope (`lib/session-scope.ts`) and public-data cache (`public-data-sync.tsx`) all go through it, so profiles stay customer pages.
  - **Redirects** (`next.config.ts`, permanent = 308):
    - `/for-pros` → `/pros`; `/for-pros/pricing`, `/join`, `/blog(/…)`, `/locations/…` → same under `/pros`;
    - `/for-pros/<trade>` → `/pros/trades/<trade>`; any other `/for-pros/…` → `/pros/…`;
    - `/for-pros-v1` → `/pros`;
    - the older `/pro`, `/pro/pricing`, `/pro/register`, `/for-providers` and `/providers/register` now go straight to `/pros…` (no chains).
  - **SEO:**
    - Canonical / `og:url` follow `proPaths`. The sitemap section is renamed `for-pros` → `pro-site` (`/sitemaps/sitemap/pro-site.xml`, old id still answered) and lists `/pros`, `/pros/pricing`, `/pros/join`, `/pros/trades/…`, `/pros/locations/…`.
    - `llms.txt` links are updated, and the auth-page check in `apiFuntions.ts` uses `/pros/join`.
  - **Comments** across blog / pro / data files updated. The only `for-pros` strings left are the legacy redirect rules and the old-path fallback / notes (`session-scope.ts`, `pro-paths.ts`, `marketing-shell.tsx`, `sitemap-entries.ts`).
  - **Checked live:**
    - all 9 legacy URLs return 308 to the right page;
    - `/pros`, `/pros/pricing`, `/pros/join`, `/pros/blog`, `/pros/trades/plumbers`, `/pros/locations/tx/austin` return 200 with canonical / `og:url` on `/pros…`;
    - in the browser, Pro pages show the Pro header and `/pros/apex-advisory-group` (a profile) shows the customer header;
    - source type check clean (`.next/types` regenerates on the next build).
  - **Files:**
    - `next.config.ts`
    - `lib/pro-paths.ts`
    - `lib/session-scope.ts`
    - `lib/sitemap-entries.ts`
    - `app/llms.txt/route.ts`
    - `components/api/apiFuntions.ts`
    - `components/layout/marketing-shell.tsx`
    - `components/realtime/public-data-sync.tsx`
    - the moved `app/(marketing)/pros/*` and `app/(auth)/pros/join` pages, plus comments in blog / pro / data files.
- **Pricing: "Compare plans" feature matrix; signed-in Pros could not open Pro marketing pages; stage time hint**
  - **Compare plans** (new `components/pro/compare-plans.tsx`, under the plan cards on `/for-pros/pricing`, `#compare`):
    - Columns are the live plans from admin → Subscription Plans (Free · Starter · Growth · Scale today).
    - Every cell is computed from that plan's own settings (`modules`, crew seats, AI voice minutes), so the table follows admin edits. ✓ / – / limits such as "Owner only", "Up to 5", "Unlimited", "500 min / mo".
    - 6 groups, 24 features, all original copy covering only real Request Services features: Core Access & Team · Lead & Client Management · Scheduling & Dispatching · Job & Project Management · Estimates, Invoicing & Payments · Pro Co-pilot & AI Tools.
    - Each feature name / chevron opens a 1–2 sentence explanation (smooth grid-rows animation, `aria-expanded` / `aria-controls`).
    - The plan header row (name, price for the billing toggle, CTA) is sticky under the 68px header. CTAs match the plan cards: guest → register with the plan, signed-in Pro → Subscription.
    - Phones: plan tabs show one plan column at a time (popular plan first).
    - `ProSubscriptionPlan` gains `modules` (portal, leads, orders/jobs, estimates/invoices, schedules/timesheets, crew logins, subcontractors, mobile app) from the API.
    - The landing page's "Compare plans" link now goes to `#compare`.
  - **Fix** (`components/auth/auth-route-guard.tsx`): a signed-in Pro got a blank page on Pro marketing pages (`/for-pros/pricing`, trade pages…). The guard hid every non-dashboard page but only redirected from customer pages, the Pro login and the Pro landing. Hiding now uses the same condition as the redirect. Existing redirects are unchanged (`/for-pros` → dashboard).
  - **Stage time dialog** (`estimate-v2/project-stages.tsx`): with 0 days and some hours it now says "0 days is fine — this stage goes on the Schedule as one day, starting 9 AM." (0 d + 1 h already saved correctly; see the backend log.)
  - **Checked live:**
    - guest: 4 plans, 6 groups / 24 rows, accordion 0 → 66px, sticky header at 68px;
    - 375px: tabs, no horizontal scroll;
    - signed-in Pro: page renders, CTAs → `/pro/dashboard/subscription`.
    - Type check and lint clean.
  - **Files:**
    - `components/pro/compare-plans.tsx` (new)
    - `components/pro/pro-pricing-view.tsx`
    - `lib/constants/subscription-plans.ts`
    - `components/auth/auth-route-guard.tsx`
    - `components/portal/estimate-v2/project-stages.tsx`
- **Schedule calendar shows the Pro's closed days; drag / drop and hour changes follow them**
  - **Month view** (`event-calendar.tsx`):
    - Closed weekdays come from Business Profile → Working hours (auth provider `settings.workingHours`).
    - Their cells get a "Closed" tag and a light hatch.
    - Multi-day work bars break around closed days (e.g. JOB-930 now shows Mon–Fri and no longer runs over Saturday / Sunday). Single-day items keep their day.
  - **Drag / drop / resize:** work dropped on a closed day moves to the next open day right away (same rule as the API), with a toast: "Saturday is closed in your Working hours — moved to Monday, Dec 14."
  - **Profile editor** (`profile-view.tsx`): when changing the closed days re-planned the schedule, a toast says so ("Schedule updated for your new hours: 1 project re-planned, …").
  - **Checked live:** November 2026 showed 9 Closed tags on Sat / Sun, and JOB-930 stopped at Friday. Type check and lint clean (6 existing warnings in `event-calendar.tsx`).
- **Schedule month view: previous / next-month days keep their borders, light grey fill; stage dialog note**
  - **Month view** (`components/portal/event-calendar.tsx`):
    - Leading / trailing days of other months now use the same solid grid line as the month (`outMonthLine = inMonthLine`; it was `var(--border-soft)`, so their boxes looked borderless).
    - Fill is light grey `#f1f3f6` (was `bg-muted/30`), and the date is muted `text-slate-400`.
    - In-month weekends (pink), today and the drag / selected states are unchanged.
  - **Stages dialog** (`estimate-v2/project-stages.tsx`): adds "Days marked Closed in your Working hours are skipped." next to the start date. Off-day skipping itself is in the API (see the backend log).
  - **Checked live:** December 2026 shows Nov 29–30 and Jan 1–2 as grey boxes with full borders; February 2027 shows Jan 31 and Mar 1–6 the same way. Type check and lint clean.
- **Business Profile follow-up: gallery mosaic; edit page back arrow + actions on the step row**
  - **Gallery** (`business-profile-detail-view.tsx`):
    - The banner is on the left. The other photos fill a block of the same height on the right (26rem on desktop), with a tile layout per count (`GALLERY_TILE_GRID`: 1 → one tile, 2 → two tall tiles, 3 → one wide tile + 2, 4 → 2×2, 5 → one wide tile + 4, 6 → 3×2), so there are never empty cells.
    - The banner has a "Main banner" tag; with no other photos it shows wide (21:9).
    - Previous: square thumbnails that left a gap beside the banner (user feedback, "image sequence not good").
  - **Edit header** (`profile-view.tsx`):
    - "Cancel" removed; a back arrow beside "Public listing / Edit business profile" (`backHref`) goes back to the profile.
    - Update and Next / Submit moved from the header to their own row right under the step tabs, right-aligned, same size (h-10, min-w-28). At first they were on the tab line; the user asked for them after the tabs instead.
  - **Checked live:**
    - 1600px: buttons 112×40, on the same line as the tabs;
    - 375px: no horizontal scroll;
    - gallery at 1600 and 375 with no overflow;
    - type check and lint clean.
- **Business Profile: balanced view layout; edit page with clickable step tabs and top-right actions**
  - **Why:** client feedback. The view page had a large empty gap under Working hours. In the editor, the Pro had to click Next through every step, and the bottom-right Update / Next buttons sat under the floating Pro Co-pilot pill.
  - **View** (`/pro/dashboard/settings`, `business-profile-detail-view.tsx`): "Main business gallery" moved out of the right column into a full-width card under both columns.
    - The banner is 16:9 with the photos beside it (2-up on wide screens), stacked on phones.
    - Measured at 1600px: left column ends at 1396px, right at 1413px. Before, the gallery made the right column about 500px longer.
  - **Edit** (`/pro/dashboard/profile`, `profile-view.tsx`):
    - Every step (Account · Business · Profile · Hours · Services · Sub-services · Portfolio) is a button (`nav[aria-label="Profile steps"]`, `aria-current="step"`, hover state) that jumps straight to that step. Edits stay on the page across steps, and Update / Submit still validate the required fields (names, company name, 3–7 gallery photos).
    - **Update** and **Next / Submit** moved to the page header (top-right), next to a "Cancel" link back to the profile (the header used to have a "Back" link only).
    - The bottom bar keeps only Back (previous step), bottom-left.
  - **Checked live** (`provider@gmail.com`):
    - the Hours and Services tabs opened directly (`?step=hours`, `?step=categories`);
    - on Portfolio the header shows Cancel / Update / Submit at the top-right, with no overlap with the Co-pilot pill;
    - 375px: no horizontal scroll;
    - type check and lint clean.
  - **Files:**
    - `components/portal/views/business-profile-detail-view.tsx`
    - `components/portal/views/profile-view.tsx`
- **Customer AI assistant (Home Service Helper): Maximize now fills 90% of the screen.**
  - **What:** `.bot-panel[data-expanded="true"]` is now 90vw × 90dvh, centred. It was min(64rem, 100vw - 4rem) × min(52rem, 100dvh - 4rem).
  - **Why:** to match the Pro Co-pilot's Expand.
  - **Unchanged:** the docked panel and the full-screen phone layout.
  - **File:** `app/globals.css`.
- **Pro Co-pilot: sectioned draft estimate card + expand to 90% of the screen**
  - **Why:** client feedback. The `DRAFT ESTIMATE` card showed every line in one flat "Line items" list, and Expand opened a small window (min(64rem, 100vw - 4rem), under 40% of a wide screen).
  - **Sections on the card** (`estimate-draft-card.tsx`): lines are grouped by work / trade section the same way as the builder (`line-sections.ts`: first-seen order, "" = General). Each section has:
    - a header with name, item count, subtotal, rename (pencil) and remove (hidden when it is the only section);
    - its labor and material lines together;
    - "+ Add item" (labor) and "+ Material";
    - a section subtotal.
  - **"Add section"** (dashed input + button) adds a section, and duplicate names are blocked. The footer shows the estimate total across sections.
  - **Create** sends each line's `section`, section by section, so the estimate opens in the builder with the same sections. Lines keep a local key for stable rows.
  - **Wide layout:** the card is a size container. When it is wide (`@2xl`, the expanded co-pilot), each line is one table row: Description · Type · Qty + unit · Rate · Total · remove, with column labels. In the normal panel and on phones it keeps the two-row layout. The rate input is narrower on small cards so totals fit at 375px.
  - **Type pills:** Labor is sky, Material is amber.
  - **Expand** (`pro-assistant.css`): the panel is now 90vw × 90dvh, centred (desktop ≥640px only). The message column widens to max-w-7xl (was max-w-3xl), and site photos in the chat are larger when expanded. The normal floating panel and the full-screen phone layout are unchanged.
  - **Type:** `PaDraftItem.section`.
  - **Checked:**
    - type check and lint clean;
    - live as `provider@gmail.com`: the expanded panel measured 1440 × 810 on a 1600 × 900 viewport (90% / 90%), and the bathroom remodel showed separate Shower and Flooring sections with Plumbing / Electrical / Demolition;
    - Create opened the sectioned estimate in the builder;
    - at 375px: no horizontal scroll and no clipped totals (17 rows checked).
    - Backend side: see the backend log.
  - **Files:**
    - `components/pro-assistant/estimate-draft-card.tsx`
    - `components/pro-assistant/pro-assistant.tsx`
    - `components/pro-assistant/pro-assistant.css`
    - `components/pro-assistant/pro-assistant-api.ts`

### 2026-11-23
- **Pro Co-pilot: one-tap scope / tier chips, customer pills, customer kept across edits**
  - **One-tap chips:** new `revise` quick-reply kind (`PaQuickReply.value` = the instruction, plus icon) for "+ Haul-away & disposal", "+ Subfloor / Permit allowance", "Budget option" and "Premium option" under a priced draft. A tap sends `visionAction: { kind: "revise", value }`, and the chip label shows as the Pro's message.
  - **Customer pills:** when the customer named in a voice note / message matches several customers, the draft card shows them as one-tap pills under Customer ("Matching customers"); a tap links the customer and property.
  - **Customer kept across edits:** the customer picked on a draft card is kept when the draft is changed in chat. Previously each updated card started empty. This uses `initialCustomer` / `onCustomerChange` on `EstimateDraftCard`, keyed by draft title in `pro-assistant.tsx`.
  - **Type:** `PaVisionAction` gains `revise` / `set_customer`.
  - **Checked:** type check and lint clean, and verified live as part of the backend stress test (see the backend log).
  - **Files:**
    - `components/pro-assistant/pro-assistant.tsx`
    - `components/pro-assistant/estimate-draft-card.tsx`
    - `components/pro-assistant/site-scope-card.tsx`
    - `components/pro-assistant/pro-assistant-api.ts`
- **Pro Co-pilot: new photos from the input box start a fresh job**
  - Backend fix (see the backend log): only the "Upload 2–3 more photos" / "Add more photos" chip adds photos to the current job. A declined service (e.g. roofing) no longer absorbs the next photo.
  - No UI change needed: the chip already sends `more_photos`; plain uploads send none.
  - Verified live: roof → declined → bathroom photo = new Bathroom job, 1 photo.
- **Pro Co-pilot Vision Estimator: live-test fixes (UI)** — the backend fixes and the full test list are in the backend log.
  - **Superseded drafts:** when a draft is changed in chat, older uncreated drafts with the same title collapse to "Earlier version of '…' — replaced by the updated draft below", so the same job can't be created twice.
  - **Phone (375 px) checked:** thumbnails, scope card, chips, inline dimension input and the itemized card. No overflow or clipped text.
    - Tap targets enlarged on phones only (`max-sm:`): scope and suggestion chips `min-h-9`, inline dimension input / Use `h-10`, "Remove line" `size-9`, "Add line" `min-h-9`. Desktop unchanged.
  - **Small fix:** photo thumbnails use `size-18` (was `size-[4.5rem]`).
  - **Checked:** type check and lint clean.
  - **Files:**
    - `components/pro-assistant/pro-assistant.tsx`
    - `components/pro-assistant/site-scope-card.tsx`
    - `components/pro-assistant/estimate-draft-card.tsx`
- **Pro Co-pilot: priced site-photo estimates (Vision Estimator, Phases 2 + 3)**
  - **Card note:** the estimate draft card shows how the AI priced it, under the title (pin icon), e.g. "Priced for Austin, TX market rates • calibrated to your last 15 estimates • Based on 10 × 12 ft · 120 sq ft · edit anything below".
  - **Unchanged:** lines, quantities and rates stay editable, and "Create estimate" works as before.
  - **Type:** `PaEstimateDraft.pricing`.
  - **Pricing:** done on the backend (see the backend log).
  - **Files:**
    - `components/pro-assistant/estimate-draft-card.tsx`
    - `components/pro-assistant/pro-assistant-api.ts`
- **Pro Co-pilot: site photos + AI scope chips (AI Vision Estimator, Phase 1)**
  - **Input bar:**
    - An attach button, plus paste and drag & drop (drop overlay), up to 6 JPG / PNG / WebP photos of 15 MB or less.
    - Each photo uploads immediately through the existing `uploadFile` → `/upload-image`. Thumbnails show a spinner, an error and an × button.
    - Send waits for uploads; photos-only messages are allowed. The placeholder changes when photos are attached.
  - **Chat:** photos appear in the user's bubble (a grid, or one larger image) and open full-size on click.
  - **`SiteScopeCard`:** trade · area, photo count, summary, finding pills, likely scope (once ready), and dimensions with their source (AI approximate / Your dimensions) and a confidence badge plus the visual cues used.
  - **`QuickReplies` chips:**
    - Confirm, Draft, Use AI dimensions → `visionAction`.
    - Enter dimensions → inline "12x14 ft" input.
    - Upload more → opens the picker and shows a hint; those photos are sent as `more_photos`.
    - "No, it's something else" → prefills "It's a ".
  - **Plumbing:** the socket and REST send `images` and `visionAction` (75s timeout for photo turns). New types: `PaQuickReply`, `PaVisionAction`, `PaSiteScope`, `PaSendExtras`.
  - **Checked:** type check and lint clean.
  - **Files:**
    - `components/pro-assistant/pro-assistant-input.tsx`
    - `components/pro-assistant/pro-assistant.tsx`
    - `components/pro-assistant/site-scope-card.tsx` (new)
    - `components/pro-assistant/pro-assistant-api.ts`
    - `components/pro-assistant/use-pro-assistant-socket.ts`
- **AI designer: placeholders on the contact fields**
  - Name "e.g. Jane Smith", ZIP "e.g. 80202", Email "you@example.com", Phone "(555) 123-4567". They show only while a field is empty; logged-in users still get their own details prefilled.
  - UI only; validation and payload unchanged.
  - Files: `components/ai-redesigner/redesigner-steps.tsx`.
- **AI designer: lighter status polling + no duplicate generations**
  - **Polling, as found:** one chained `setTimeout` loop per run id (3s, no overlap), cleaned up on unmount or new run, and stopped on done / failed / 6 min. There were no duplicate loops; the ~22 GETs per run are expected for a ~60–70s run, and the 304s are ETag "not modified" replies.
  - **Polling, changed:**
    - The first check waits 10s (`FIRST_POLL_MS`).
    - Checks pause while the tab is hidden and resume immediately when it is visible again.
    - `finish()` marks the run cancelled, so nothing can schedule another check after done / failed.
  - **Duplicate runs:** a snapshot `designKey` covers photo URL, room, style, the four finishes (style + colour) and notes. Contact details and consent are left out because they don't change the image.
    - It is stored per run id at start and becomes `generatedKey` when that run finishes `done`; a failed run still allows a retry.
    - While the inputs match, step 4's button is disabled and shows "Design generated" with a check icon and a hint, and `create()` refuses as well.
    - Any change re-enables it as "Design a new version" (previously "Design my kitchen again", even with nothing changed).
  - **Files:** `components/ai-redesigner/redesigner-wizard.tsx`.
- **Fix: "Session expired, please login again" on Design my kitchen while logged in**
  - **Cause:** `startRedesign` (`POST ai-redesigner/generations`, the only login-only call on the page) passed `skipLogoutOn401: true`. In `unwrapWithRefresh` that flag also skips the refresh-token retry, so an expired access token failed straight away with the backend's TokenExpiredError 401. The header still showed the user as logged in from saved auth, and the page's public calls (categories, FAQs, catalog) kept working because they send no token.
  - **Fix:** the flag is removed, so an expired token is refreshed and the request retried like every portal call.
  - **If the refresh also fails:** the wizard saves the draft and shows the normal login prompt instead of the raw error.
  - **Unchanged:** backend and guest flow.
  - **Files:** `lib/api/ai-redesigner-client.ts`, `components/ai-redesigner/redesigner-wizard.tsx`.
- **Kitchen & Bath Design: full multi-section page at `/kitchen-bath-design`**
  - **Route:** the page moved from `/ai-kitchen-redesign` to `/kitchen-bath-design`, which matches the navbar label.
    - `/ai-kitchen-redesign` and `/ai-kitchen-bath-designer` both `permanentRedirect` (308) to it.
    - `AI_DESIGNER_PATH`, the navbar href and the sitemap are updated.
  - **Sections, top to bottom:**
    1. **Hero:** the SEO `<h1>` "AI Kitchen & Bathroom Design Tool" and a two-line value line.
       - "Try It Now" smooth-scrolls to `#demo` (it is a plain link without JavaScript, and respects reduced motion). "Get a free quote" sits beside it, with trust points under both.
       - The `BeforeAfterSlider` shows the admin's showcase pair (`catalog.section.showcase`), or a local still photo if there is no pair.
    2. **`#demo`:** the live designer in `max-w-6xl`.
    3. **How it works:** 3 steps.
    4. **Styles showcase** ("A real design studio. Not a filter."):
       - The admin's styles per room, with a Kitchen / Bathroom toggle and up to 8 cards each, showing photo, swatches and description.
       - Styles without a photo use a gradient of their own swatches.
       - Clicking a card sends `rs-ai-designer:pick-style`. The designer then selects that room and style with its default finishes, goes to the Style step if a photo is uploaded (otherwise it stays on Photo with a toast "Upload a photo… to continue"), and scrolls to `#demo`.
    5. **Quote bridge:** a navy `#0B3B70` banner, "Love your new design? Get real quotes from verified local kitchen & bath contractors", linking to `/get-a-quote`.
    6. **FAQ:** the admin-managed FAQ, unchanged.
  - **Server rendering:** the catalog is fetched on the server (`lib/data/public-ai-redesigner.ts`, revalidates every 5 min), so the slider and styles are in the HTML.
  - **Designer:** no more inner scrollbars. The fixed desktop height and the two panel `overflow-y-auto`s are removed, so the card grows with its content, and the photo stage is a 4:3 frame.
  - **Checked:**
    - Redirects return 308, there is one h1, and the designer has 0 inner scroll areas.
    - A style click selects the style and scrolls.
    - Screenshots at 1440 / 390.
    - Type check and lint clean.
  - **Files:**
    - `app/(marketing)/kitchen-bath-design/page.tsx` (new)
    - `app/(marketing)/ai-kitchen-redesign/page.tsx` (now a redirect)
    - `components/ai-redesigner/kitchen-bath-sections.tsx` (new)
    - `components/ai-redesigner/designer-events.ts` (new)
    - `components/ai-redesigner/redesigner-wizard.tsx`
    - `lib/data/public-ai-redesigner.ts` (new)
    - `lib/api/ai-redesigner-client.ts`
    - `lib/data/navigation.ts`
    - `lib/sitemap-entries.ts`
- **Kitchen & Bath Design page: the live AI designer is back, no login wall**
  - **Page:** `/ai-kitchen-redesign` keeps its URL and is rebuilt. It has:
    - a breadcrumb "Home / Kitchen & Bath Design";
    - a centered SEO `<h1>` "AI Kitchen & Bathroom Design Tool" with a two-line intro;
    - the interactive `RedesignerWizard` (`showHeader={false}`, new prop that hides the wizard's own logo / h1) inside a centered `max-w-6xl px-4` container;
    - an admin-managed FAQ.
  - **Metadata:** title "AI Kitchen & Bathroom Design Tool".
  - **What it replaced:** the info page (photo hero, benefits, styles, rooms, static FAQ, closing CTA) that pushed visitors to log in first.
  - **Old URL:** `/ai-kitchen-bath-designer` now `permanentRedirect`s (308) here. `AI_DESIGNER_PATH` is now `/ai-kitchen-redesign`, so login "next" links and the home section point here.
  - **Renames:** navbar label "AI Kitchen Redesign" → "Kitchen & Bath Design". The page was added to the sitemap.
  - **No login wall:** guests can upload a photo (`/upload-image` is public), switch Kitchen / Bathroom, and pick a style and finishes.
    - Only "Design my kitchen" asks for an account, because `POST /ai-redesigner/generations` requires a login and has a 5-per-day quota (backend unchanged).
    - Before the login prompt, the guest's room, style, finishes, notes, photo URL and step are saved to sessionStorage (`rs-ai-designer:draft:v1`) and restored when they come back.
    - The toast now reads "Log in or create a free account to generate your design" and returns to the page they were on.
    - A small note under the button tells guests an account is needed only to generate.
  - **Before / after:** the `BeforeAfterSlider` is restored for finished designs; it had been commented out earlier on client feedback.
  - **FAQ:**
    - Loaded on the server from the existing `GET public/faqs?audience=customer&domain=kitchen-bath-design` (`lib/data/public-faqs.ts`, revalidates every 5 min), and also emitted as FAQPage JSON-LD.
    - Admins manage these FAQs in Admin → FAQs with Domain / Category `kitchen-bath-design` and audience Customer; Sort order sets the order.
    - Until any exist, five built-in display-only answers are shown. No DB writes or seeds.
  - **Checked:** at 1440 / 390 px; type check and lint clean.
  - **Files:**
    - `app/(marketing)/ai-kitchen-redesign/page.tsx`
    - `app/(marketing)/ai-kitchen-bath-designer/page.tsx`
    - `components/ai-redesigner/redesigner-wizard.tsx`
    - `components/ai-redesigner/login-guard.ts`
    - `components/ai-redesigner/redesign-start-cta.tsx` (comment only, now unused)
    - `lib/api/ai-redesigner-client.ts`
    - `lib/data/public-faqs.ts` (new)
    - `lib/data/navigation.ts`
    - `lib/sitemap-entries.ts`
- **Pro Co-pilot bubble no longer moves by itself** — removed the "smart collision" lift, which slid the pill up to 280px whenever a button or card was under it, so it ended up floating mid-screen over the Invoices / Paid column. It now sits fixed 24px from the bottom-right corner (`bottom-6 right-6`, z-40). Still kept: the Pro can drag it up or down (the spot is saved in localStorage), it fades while a dialog or sheet is open, and it is clamped on screen when the window resizes. The per-scroll re-check is gone too. Files: `components/pro-assistant/pro-assistant-bubble.tsx`.
- **Pipeline board readability** — UI only; drag and drop, move menu, search, "See more" and the booking dialog are unchanged.
  - Columns: each is its own soft surface (`bg-slate-50/80`, `dark:bg-white/3`, rounded, `p-3`). Gap is 4 and columns are 300px wide; on 2xl they sit in a `minmax(290px,1fr)` grid and scroll sideways instead of squishing.
  - Column headers: title, count pill and value sit on one row, and the description is clamped to two lines (`min-h-[2lh]`) so all five headers line up. The "Total: / Value:" row is gone.
  - Sub-stages (New leads, Never sent, Booked…): plain sections with an uppercase label and hairline, value plus a count badge; no longer boxed.
  - Cards:
    - `p-3.5`, `space-y-2.5`, `rounded-lg`.
    - The title is the prominent line (13.5px semibold). The number is muted metadata, or prominent when there is no title.
    - The category is a small tag, the amount is bold, and customer, address and date are muted xs.
    - The blocker hint is a compact amber pill.
  - Empty states: shorter (`py-1.5`).
  - Theme tokens instead of raw slate text colours, so dark mode keeps working.
  - Files: `components/portal/pipeline/pipeline-board.tsx`.
- **Pro Co-pilot: estimate starter chips from the Pro's categories** — the hard-coded "Create an estimate for a bathroom leak" chip is replaced by one "Create an estimate for {Category}" chip per category in the Pro profile (`authProvider.services.categoryIds` → `getServiceCategoryById`, de-duplicated; the same source the estimate draft card uses). With up to 4 categories, all show. With 5 or more, the first 3 show plus a dashed "+N more" / "Show less" pill, so the welcome area doesn't push the input off-screen. With no categories (or while the profile is loading) there is one "Create a new estimate" chip. The operational chips ("How's business today?", "Show overdue invoices", "Who should take my next job?") are unchanged. Clicking a chip sends its exact text through `ask()`, like the other chips. The chips are built at render time for the welcome message, so a welcome already saved in sessionStorage picks them up. No API changes. Files: `components/pro-assistant/pro-assistant.tsx`.

### 2026-11-20
- **Hero: more of the house visible (desktop)** — the full-width hero is a little taller on desktop (`lg:h-[26rem] xl:h-[28rem]`, was 22 / 24rem) and centred (`lg:object-[50%_50%]`), so about 45% of the photo's height shows instead of ~37%: both roof peaks, the dormer and the full porch, with no stretching or upscaling. A split layout (photo on the right ~62% fading into a navy block) was tried and rejected by the client — back to the full-width photo with the same navy scrim. Phones / tablets unchanged. Checked at 1440 / 1024 px. Files: `components/home/hero-section.tsx`.
- **Table toolbar on phones: search and Export on one line** — `PortalDataTable`: without a filter, the search box and Export share the first line (Export on the right, top-aligned with the search; was Export alone on its own row); with a filter, search stays on top and filter + Export share the next line. sm+ unchanged. Checked at 390 / 1280 px on a temporary page (deleted). Files: `components/portal/portal-data-table.tsx`.
- **Customer landing hero: natural home photo (local asset)** — new `public/images/home/hero-banner.jpg` (3200×2133 daylight photo of a shingle-style family home with porch and lawn; Unsplash photo 1570129477492, Unsplash License — downloaded once, served locally, no hotlink) and `HERO_BANNER_IMAGE` in `lib/site.ts`, used only by `components/home/hero-section.tsx` (`HERO_HOME_IMAGE` stays the fallback for categories / provider media / auth / seed chats). Framing `object-[55%_60%] lg:object-[50%_58%]` (roof to porch), quality 80 (Next serves sized AVIF/WebP). The photo is brighter than the old one, so the navy scrim is a touch stronger for white-text contrast: phones 0.55 → 0.66 flat; desktop gradient carries further (0.88 → 0.74 @30% → 0.46 @54% → 0.14 @74%). Checked at 1440 / 820 / 390 px. No search / location / API changes. Files: `public/images/home/hero-banner.jpg` (new), `lib/site.ts`, `components/home/hero-section.tsx`.
- **Refresh buttons removed (all screen sizes)** — the browser reload covers it and these lists update live: Pro Fixed service orders header "Refresh", Pro Messages "↻" next to the conversation count and the empty-state "Refresh messages" button ("View incoming leads" stays), AI call history "Refresh" (the pipeline's was already removed). Kept on purpose: error "Try again" (plans), failed-message "Retry" (chat), AI designer "New photo". Leftover handler / icon imports removed. Files: `components/portal/views/{orders-view,messages-view}.tsx`, `components/ai-calling/ai-call-history.tsx`.
- **Estimate tab strip: swiped tabs no longer touch the card border** — the strip's side space was padding inside the scroll box, so it scrolled away and tabs ran into the card edge; it's now margin (`mx-3.5`, was `px-3.5`), so the visible area stays inset. Files: `components/portal/estimate-v2/project-lifecycle-nav.tsx`.
- **Smaller type on phones in all dashboards + "More actions" label**. Below 640 px on portal pages (`:root:has(.portal-app)` — customer, Pro, technician, contractor, incl. dialogs / sheets / menus) Tailwind's type variables are one step smaller: xs 12→11, sm 14→13, lg 18→17, xl 20→18, 2xl 24→21, 3xl 30→24 px. `--text-base` stays 16 px (inputs on phones; iOS zooms into fields under 16 px). Verified with computed styles at 390 / 1280 px on a temporary page (deleted): phone smaller, desktop unchanged, inputs 16 px; the public site is unaffected. The estimate's "⋯ More" button is now "More actions ⌄" like every other menu. Estimate tab strip: dropped the extra baseline and added bottom spacing so the active underline no longer sits on the card's edge. Files: `app/globals.css`, `components/portal/estimate-v2/{new-estimate-workspace-view,project-lifecycle-nav}.tsx`.
- **Table toolbar, dropdowns, estimate tabs, crew card (phones)**. (1) `PortalDataTable` toolbar: on phones the filter dropdown stretches on the left and **Export is always on the right** (was both on the left); sm+ unchanged. (2) Dropdowns match the outline buttons: `SelectTrigger` gets `bg-background` (was transparent) and the faint `border-border-soft` override is removed from 15 select triggers (jobs / invoices / estimates status filters, technician + contractor job filters, calendar, customer detail, tasks …) so they use the normal `border-input` like Export. (3) Estimate workspace section strip (Summary / Parts & Labour / Preview / Photos & files …) on phones / tablets uses the portal's underline tabs (was rounded pills); desktop side menu unchanged. (4) Job "Assigned technician" card: Chat / Change / Remove are equal-width on phones, Remove is an outline destructive button (was ghost), and when the crew is locked (technician checked in / job closed) the reason shows as text with a lock icon on phones (tooltips don't work on touch). Files: `components/portal/portal-data-table.tsx`, `components/ui/select.tsx`, `components/portal/estimate-v2/project-lifecycle-nav.tsx`, `components/portal/views/record-detail-views.tsx`, plus the 15 triggers in `components/{portal,technician,contractor}/…`.
- **Estimate action bar → "More" menu on phones**. The estimate workspace's in-card bar (Save draft / Preview & send / Notes & updates / More, and Build estimate / Create invoice … by status) uses `MobileActionsMenu`: on phones only "More" shows and its menu lists those buttons first (`MoreActionsMenuContent`); tablet/desktop unchanged. Audit of every portal for 3+ button rows (scratch script): every other "More" dropdown is already converted; page-header actions (customer invoice / payment / order, new estimate, Pro / crew detail pages) collapse via `PortalPage` / `RecordWorkspace`; left as-is on purpose: status-driven pairs (order quick-view sheet shows 2 at a time), time-clock controls, share-link controls, estimate Accept / Decline, editor / calendar toolbars, dialog footers. Files: `components/portal/estimate-v2/new-estimate-workspace-view.tsx`.
- **Chat ticks: sent / delivered / seen (all portals)**. Customer, Pro, technician and contractor chats show ✓ grey = sent (recipient's app not connected), ✓✓ grey = delivered to their app, ✓✓ blue = seen (was: a single ✓ until read). Uses the API's new `deliveredAt`; live updates via `CHAT_THREAD_UPDATED` (customer ↔ Pro) and the new `techchat:delivered` socket event (tech chats). Thread merges (`use-chat-threads` mergeThreads, customer `upsertThread`) now refresh receipts on messages already on screen via `withLatestReceipts` (they only appended new messages, so ✓✓ / seen updates to existing messages were dropped). Seen colour: sky blue (customer / Pro bubbles), sky-300 on the technician / contractor accent bubbles. Files: `components/shared/chat-panel.tsx`, `components/tech-chat/tech-chat-conversation.tsx`, `lib/booking/chat-store.ts`, `lib/api/{crm-mappers,technician-chat-client}.ts`, `components/socket/socket-api.ts`, `components/portal/use-chat-threads.ts`, `components/account/customer-messages-view.tsx`.
- **Chat screen redesign (phones)**. Tech / contractor conversation header is one app-style row: back-arrow icon (phones) · profile photo (new `technicianAvatar` / `providerAvatar` from the API; blue initials circle when none) · name + badge with the record (job / estimate / pay icon + label, or "typing…") · compact "Open" link to the record. Replaces the name bar + separate "About pay" context bar + "All conversations" bar (embedded `showHeader={false}` use keeps the context bar). Pill-shaped composer with safe-area bottom padding. Pro Messages: the "Customers & leads / Technicians & contractors" switch is hidden on phones while a conversation is open (technician chats via `?thread=`, customer chats via a new `onChatOpenChange` callback from `CustomerMessages`), and comes back on the list. Files: `components/tech-chat/tech-chat-conversation.tsx`, `components/portal/views/messages-view.tsx`, `lib/api/technician-chat-client.ts`.
- **Technician / contractor chat: instant send + mobile polish**. Sending a message (POST `/{provider|technician}/tech-chats/:id/messages`) used to wait for the API before showing anything (draft kept, send button spinning). Now it's optimistic: the bubble shows immediately with a clock icon and the box clears, so messages can go out back-to-back; the API result (or its socket echo, whichever comes first) swaps in the saved message with the ✓ / ✓✓ ticks, without duplicates. A failed send becomes a red bubble ("Not sent · Tap to retry"). Phones: the back arrow sits in the conversation's name row (was a separate "All conversations" bar), bubbles use 85% width, round send button, and the floating Pro AI launcher is hidden on the Messages / team-chat pages so it no longer covers the send button and quick replies (it stays on other pages, and on tablet/desktop). The customer chat (`ChatPanel`) was already optimistic. Files: `components/tech-chat/{tech-chat-conversation,tech-chat-inbox}.tsx`, `components/pro-assistant/pro-assistant-launcher.tsx`.
- **Header "Close" button removed (all screen sizes)**. The record-header "Close" link (back to the list) is gone from the lead, customer and task detail pages; the back arrow / sidebar already do that. Dialog Close / Cancel buttons are untouched. Files: `components/portal/views/{request-detail-view,customer-detail-view,tasks-view}.tsx`.
- **Phone header menu: one list, no Close**. Follow-up to the ⋮ menu: if a header has a "More actions" dropdown, phones now show only that button and its menu lists the header's other buttons first (e.g. View estimate, Chat — then a divider — Schedule visit, Create task …); no separate ⋮ / stacked-button card. Headers without a dropdown keep ⋮, which now opens a plain menu list (not stacked buttons). "Close" is hidden on phones (back arrow / menu instead); tablet/desktop keep it. Menu items click the real hidden buttons, so links, dialogs and disabled states are unchanged. New `MoreActionsMenuContent` (drop-in for `DropdownMenuContent`) used by the More actions menus on customer, employee, contractor, vendor / partner, record (job / estimate / invoice …), lead and task detail pages; phone styles in `globals.css` (`[data-mobile-actions]`). Verified at 390 / 1280 px on a temporary test page (deleted). Files: `components/portal/mobile-actions-menu.tsx`, `app/globals.css`, `components/portal/views/{contractor-detail-view,customer-detail-view,employee-detail-view,partner-detail-views,record-detail-views,request-detail-view,tasks-view}.tsx`.
- **Page-header actions → "⋮" menu on phones (all dashboards)**. New `MobileActionsMenu`: below 640 px, when a header has 2+ actions they collapse into a ⋮ button that opens a card with every action stacked full-width (e.g. Open calendar / Location history / Timesheets / More actions). One action (e.g. "+ Create employee") stays as a button; tablet/desktop unchanged. Actions render once and are only hidden with CSS, so the dialogs / dropdowns they own keep working; picking an action closes the menu, a dropdown trigger ("More actions") keeps it open so its menu stays anchored; outside tap / Esc closes. Used by `RecordWorkspace` (every Pro detail page — title left, ⋮ right) and `PortalPage` (⋮ pinned to the header card corner; customer, technician and contractor pages too). Verified at 390 / 1280 px on a temporary test page (deleted): ⋮ opens, More actions dropdown opens inside, Open calendar opens its dialog and closes the menu, single CTA stays, desktop row unchanged, no overflow. Replaces the "share each row evenly" header layout from the entry below. Files: `components/portal/mobile-actions-menu.tsx` (new), `components/portal/record-workspace.tsx`, `components/portal/portal-page.tsx`.
- **Pro portal on phones: buttons + tabs (UI only, < 640 px; tablet/desktop unchanged)**. (1) `RecordWorkspace` (customer / employee / contractor / vendor / job / estimate / invoice / … detail pages): header actions (Close / Save / More actions, Open calendar / Timesheets …) are left-aligned and share each row evenly (`max-sm:*:flex-auto`) instead of ragged right-aligned rows; the record tabs (Profile, Estimates, Jobs …) are one swipeable row that keeps the active tab in view (baseline is an inset shadow so the active tab still sits on it) instead of 3–4 wrapped rows. (2) `ModuleSubnav` (People: Customers … Reminders; Work: Leads … Schedules) is one swipeable row that scrolls the current section into view. (3) `LocalFilterTabs` and the `PortalDataTable` A–Z letter row swipe instead of wrapping / running off-screen. (4) Same action-row treatment on the estimate workspace action bar, "Write estimate for this request" and the order detail header. (Dashboard drawer width fix is in the entry below.) Files: `components/portal/{record-workspace,people-subnav,local-filter-tabs,portal-data-table}.tsx`, `components/portal/estimate-v2/new-estimate-workspace-view.tsx`, `components/portal/views/{new-estimate-view,order-detail-page-view}.tsx`.
- **Footer: download buttons + bottom space (tablet)**. Below desktop the App Store / Google Play buttons stretched across the whole footer (`flex-1`); from sm they're a fixed 240 px column beside the QR (phones still fill the space next to the QR; desktop unchanged). The extra bottom padding under the © / legal row is now phones only (`pb-20 sm:pb-5`) — tablets had a big empty band. Checked 390 / 640 / 768 / 864 / 940 / 1000 / 1024 / 1280 / 1440 px: no overflow. Files: `components/layout/site-footer.tsx`.
- **Drawer widths + mobile-menu Dashboard button**. Every dashboard's mobile/tablet sidebar drawer (customer, Pro, technician, contractor) and the site / Pro header menus were 75% of the screen: the shared `Sheet` sets `data-[side=left|right]:w-3/4`, which out-ranks the plain `w-72` / `w-80` the shells passed. Each now sets the width on the same variant (`data-[side=left]:w-72`, `data-[side=right]:w-80`, max 85vw) — 288 px dashboard drawers, 320 px header menus (verified 320 px at 390 and 864 px). The site menu's customer "Dashboard" button had its label pushed left (`justify-between`); it's centred like Messages / Settings with the count badge pinned to the right edge. UI only. Files: `components/account/customer-shell.tsx`, `components/portal/portal-shell.tsx`, `components/contractor/contractor-shell.tsx`, `components/technician/technician-shell.tsx`, `components/pro/pro-header.tsx`, `components/layout/site-header.tsx`.
- **Customer mobile polish (UI / CSS only)**. Audited at 390 px via headless Chrome (no horizontal overflow on home, services, get-a-quote, find-a-professional, how-it-works, login). Fixes: (1) `container-site` is a 20 px gutter below 640 px (was 80% width → ~39 px dead space per side on phones; tablet/desktop unchanged). (2) Home hero is content-sized on phones (`min-h-72` + top padding) — the eyebrow/headline no longer clip under the header. (3) Customer dashboard feature tabs (Overview … Support) are one swipeable row on phones that keeps the active tab in view (was 4 ragged centred rows); sm+ unchanged. (4) RS AI Assistant launcher is just the round RS badge on phones (label from sm up) so it stops covering cards/text. (5) `PortalDataTable`: the Options column is pinned right on phones while the table scrolls sideways. (6) `PortalPage` header card / gaps tighter on phones. (7) Customer dashboard hero stats: 2-column on phones (Balance due full-width). (8) Customer invoice / payment / quote-request / change-order detail KPI tiles: 2×2 on phones with smaller values (was 4–5 full-width stacked cards). (9b) Tablets (640–1023 px): `container-site` uses a 32 px gutter (was 80% → ~86 px dead space per side at 864 px); desktop 1024+ keeps 80%. Swept home, services, how-it-works, find-a-professional, get-a-quote, contact, request-service, about at 864 px — no overflow. (9) Site footer bottom row has extra bottom padding on phones and tablets (desktop unchanged) so the floating RS button no longer covers Privacy / Terms / Sitemap. Second sweep (no overflow): about, contact, faq, services (plumbing), locations, city page, blog, request-service, register, privacy, ai-kitchen-redesign. No logic, API, data or state changes. Files: `app/globals.css`, `components/layout/site-footer.tsx`, `components/home/{hero-section,customer-feature-tabs}.tsx`, `components/bot-ai/BotWidget.tsx`, `components/portal/{portal-data-table,portal-page}.tsx`, `components/account/{customer-dashboard-advanced,customer-dashboard-widgets,customer-payment-detail-dashboard-view,customer-invoice-detail-dashboard-view,customer-quote-request-detail-view,customer-change-order-detail-view}.tsx`.
- **App icon matches native macOS apps (rounded)**. The installed app showed a flat square "RS" tile in the Dock (macOS doesn't round web-app icons). `app/icon.tsx` now draws a macOS-style icon: brand-navy rounded square on Apple's icon grid (412/512 body, ~22% radius, transparent margin), soft gradient + drop shadow. New `app/apple-icon.tsx` (180 px full-bleed — iOS rounds it) and `app/maskable-icon/route.tsx` (512 px full-bleed for Android launchers); `manifest.ts` lists `/icon` (purpose any) + `/maskable-icon` (purpose maskable). Installed apps pick up the new icon after reinstalling (or when Chrome refreshes the manifest). Files: `app/icon.tsx`, `app/apple-icon.tsx` (new), `app/maskable-icon/route.tsx` (new), `app/manifest.ts`.
- **Payout detail pages + professional payout receipts (technician + contractor)**. Clicking a payment in technician **My payments** (`/technical/payments/[id]`) or contractor **Payouts** (`/contractor/payouts/[id]`) opens a detail page (shared `PayoutDetailView`): amount with paid date / method / reference and the PAID seal with the business name; "Paid for" (job / order / estimate link, status, pay rate); "Balance for this work" (earned · paid to you · pending + progress bar); "Time sessions" table (date, start, end, duration, pay + totals); every payment on that work; notes. **Print / PDF** prints a receipt with all of it — `PaymentReceiptDocument` gained optional `payRate`, `summary` (earned / paid to date / pending) and `sessions` (+ total). The technician list's receipts now use the real company name (was "The business"); rows have "View details". Files: `components/time-tracking/payout-detail.tsx` (new), `components/technician/views/technician-payment-detail-view.tsx` (new), `components/contractor/views/contractor-payout-detail-view.tsx` (new), `app/(technician)/technical/payments/[id]/page.tsx` (new), `app/(contractor)/contractor/payouts/[id]/page.tsx` (new), `components/print/payment-receipt.tsx`, `components/time-tracking/timesheet-ui.tsx`, `components/technician/views/technician-payments-view.tsx`, `components/contractor/views/contractor-payouts-view.tsx`, `lib/api/{technician-client,contractor-portal-client}.ts`, `lib/{technician-paths,contractor-paths}.ts`, `components/api/ApiRoutesFile.ts`.
- **Pay technicians / contractors for fixed service orders**. Ledger rows and payouts carry fixed service orders next to jobs / estimates: `RecordKind` adds `"order"`, `LedgerRow` / `TechnicianPaymentRecord` get `orderId` / `order`, `ledgerRowKey` includes the order, `ledgerRowRecord` picks job / order / estimate. "Pay technician" now names the order (was "for this estimate") and sends `orderId` (was refused: "A job or estimate is required"). Contractors: `ContractorPayRow` / payments get `kind` / `orderId` / `order`; the Pay dialog pays orders by `orderId`; the Pro contractor timesheet shows order rows; contractor Payouts links order rows / payments to `/contractor/orders/:id`. Order links in every time / pay table open the order (Pro `/pro/dashboard/orders/:id`, technician `/technical/orders/:id`). Orders count as jobs in the Jobs / Estimates filter. Files: `lib/api/{technician-client,contractor-portal-client}.ts`, `components/time-tracking/{timesheet-ui,time-tracking-panel}.tsx`, `components/portal/job-crew.tsx`, `components/contractor/views/contractor-payouts-view.tsx`, `components/portal/views/{timesheets-view,employee-detail-view,contractor-detail-view,record-detail-views}.tsx`, `components/technician/views/{technician-payments-view,technician-time-view,technician-estimates-view,technician-job-detail-view}.tsx`.
- **PAID seal: business name + brand navy**. `PaidStamp` takes `company`: the business name runs around the top of the seal ("THANK YOU" stays at the bottom; long names shrink to fit, 30+ chars are cut), on every screen and print — Pro invoice / payment, customer invoice / payment, printed invoice (`data.company.name`) and payment / payout receipts (`from.name`). Ink is the platform brand navy `#003F7D` (same as the invoice letterhead and print headers; was red) with a lighter worn texture so small text stays readable. `InvoiceSummaryTab` got an optional `companyName` prop. Files: `components/print/{paid-stamp,payment-receipt}.tsx`, `components/invoice/invoice-print-document.tsx`, `components/portal/invoice-file.tsx`, `components/portal/views/record-detail-views.tsx`, `components/account/{customer-invoice-detail-dashboard-view,customer-payment-detail-dashboard-view}.tsx`.
- **PAID stamp redesigned + moved off the corners**. `PaidStamp` is now an SVG seal like the client's reference: red serrated edge, double ring, "THANK YOU" around the top and bottom, side dots, a big "PAID" band across the middle (paid date under it when known), worn-ink texture; prints in colour (was a plain green rotated box). Placement: Pro invoice — beside the totals in Labour & Material (was absolute top-right over "Balance due"); Pro payment — in the Payment summary header between the title and the Amount box (was over the Amount box); printed receipt — next to the amount (was over the letterhead line). Customer invoice / payment and the printed invoice keep their spots. Files: `components/print/{paid-stamp,payment-receipt}.tsx`, `components/portal/{invoice-file,payment-file}.tsx`, `components/portal/views/record-detail-views.tsx`.
- **PAID stamp + Print / PDF receipts (invoices, payments, payouts)**. New `PaidStamp` (rubber-stamp "PAID" + date, prints in colour) and `PaymentReceiptDocument` / `PrintReceiptButton` (receipt with letterhead, payer / payee, amount, status, method, date, reference, invoice, job; prints through the existing `PrintPortal` — "Save as PDF" in the print dialog downloads it, no new tab). Invoices: printed invoice (`InvoicePrintDocument`) shows PAID beside the totals when paid in full; on screen the customer invoice (beside the totals) and the Pro invoice (Summary tab) show it too — both already had Print / PDF. Payments: customer payment page and Pro payment page get **Print / PDF** + PAID stamp when succeeded (Pro: not while awaiting confirmation). Crew: technician "My payments" (and the Pro's employee payment history, same table) get a **Receipt (print / PDF)** row action; contractor payouts get a **Receipt** column — payout receipts with PAID. Files: `components/print/{paid-stamp,payment-receipt}.tsx` (new), `components/invoice/invoice-print-document.tsx`, `components/account/{customer-invoice-detail-dashboard-view,customer-payment-detail-dashboard-view}.tsx`, `components/portal/views/record-detail-views.tsx`, `components/time-tracking/timesheet-ui.tsx`, `components/contractor/views/contractor-payouts-view.tsx`.
- **Pro order Change Orders tab: table + detail page**. Change orders sent to the customer are now a table (CO-01… numbered like the customer sees them · status Awaiting approval / Approved / Declined · source Office / From crew request · sent · customer response · amount; search + export) — was one card per change order. A row opens the new page `/pro/dashboard/orders/[id]/change-orders/[changeOrderId]`: header with number, title, status and amount; order / customer / sent / customer response; line items with total; reason, customer note and the crew request it came from; photos. Read-only (the customer approves in their portal). Crew view of the tab unchanged. `ProviderChangeOrderItem` gained `customerNote`. Files: `components/portal/orders/order-change-orders-table.tsx` (new), `components/portal/views/order-change-order-detail-view.tsx` (new), `app/(portal)/pro/dashboard/orders/[id]/change-orders/[changeOrderId]/page.tsx` (new), `components/portal/views/order-detail-page-view.tsx`, `lib/types/provider-order.ts`, `store/providerOrdersSlice.ts`.
- **Customer order page: no duplicate-key warning on assigned crew**. "Assigned service personnel" keys fall back to `employee-<i>` / `contractor-<i>` when a row has no id (was `undefined` for every card → "Each child in a list should have a unique key"). The API now also sends names for fixed orders (backend log). Files: `components/account/customer-order-detail-view.tsx`.
- **Fixed orders: crew "Mark complete" uses the job's dialog**. Technician / contractor on an order now get the same "Mark as complete" dialog as on a job (proof photos required, optional "Notes for the office", "Submit for approval"; "Resubmit completed work" + the office's re-work note after a rejection) — was the Pro-style "Submit Work Completion" modal (notes required, before / after photo sections). `CompleteJobDialog` got an optional `submit` override (jobs don't pass it — unchanged); orders submit via new `crewCompleteOrder` (same `PUT …/orders/:id/complete`, still goes to the office for approval). The Pro keeps its own modal. Files: `components/contractor/complete-job-dialog.tsx`, `components/portal/views/order-detail-page-view.tsx`, `lib/api/order-crew-client.ts`.
- **Fixed orders: crew scope change works exactly like a job; customer change orders are separate** (supersedes "Send to customer" below). Requests tab → crew scope request → **Approve & add scope** with the job's labour / material / equipment line editor (internal, "not billed to the customer") or **Decline**; it never goes to the customer by itself. The crew sees the job's "Scope update · Accept updated scope" cards (no prices) on the order Summary and Change Orders tab. Pro ↔ customer is separate: Change Orders tab → **New change order for customer** (existing form), and an approved crew request can optionally be **Sent to customer as change order** from its dialog. Pro's Change Orders tab lists customer change orders only. Files: `components/portal/orders/order-requests-tab.tsx`, `components/portal/views/order-detail-page-view.tsx`, `lib/api/order-crew-client.ts`, `components/api/ApiRoutesFile.ts`, `lib/types/provider-order.ts`, `store/providerOrdersSlice.ts`.
- **Multiple employees and contractors; only the checked-in person is locked** (refines the entry below). Order header: **Assign → Add employee / Add contractor** (adds alongside, never blocked). Each employee row has **Change** (replace that person) + Remove; each contractor row has Replace + Remove — disabled only while that person is checked in ("X is checked in right now…"). Job page: header **Add contractor** (was Change contractor replacing everyone), **Change technician** locked only while the lead is clocked in, extra technicians / contractors locked per person. `useJobCrewOnClock` reloads only on this job's clock events. Files: `components/portal/orders/order-crew.tsx`, `components/portal/job-crew.tsx`, `components/portal/job-technician-crew.tsx`, `components/portal/views/record-detail-views.tsx`.
- **Assign / Change crew, locked while someone is clocked in (orders + jobs)**. Order header: "Assign employee / contractor" become "Change employee / contractor" once someone is assigned (Change replaces the current person); job header: "Assign contractor" → "Change contractor" the same way ("Change technician" already existed). While anyone is clocked in, the header buttons, the technician card's Change / Remove, extra technicians and contractor Remove are disabled with "X is checked in… change the crew after they check out"; after check-out they work again (was: anyone who had ever started could never be removed, and nothing was locked while working). Order page reloads on this order's `TIME_ENTRY_UPDATED`; jobs use `useJobCrewOnClock` (`GET provider/jobs/:id/crew-status`, live on `TIME_ENTRY_UPDATED`). The shared contractor dialog got `changing` labels and shows the API's real error text. Files: `components/portal/orders/order-crew.tsx`, `components/portal/job-crew.tsx`, `components/portal/views/{record-detail-views,order-detail-page-view}.tsx`, `lib/api/{contractor-portal-client,order-crew-client}.ts`, `lib/types/provider-order.ts`, `store/providerOrdersSlice.ts`, `components/api/ApiRoutesFile.ts`.
- **Fixed orders: "Request scope change" is the job's dialog**. Technician / contractor on an order now get the same dialog as on a job (Reason dropdown + Description, "No price needed — the office adds the items and cost"), was the priced "Propose In-App Change Order" form. The Pro sees it on the order's **Requests** tab ("Scope change", Pending provider review) and either **Send to customer** with an amount (+ wording) or **Declines** it with a note; the Change Orders tab shows "Awaiting office" / "Declined by office". Files: `components/portal/orders/order-requests-tab.tsx`, `components/portal/views/order-detail-page-view.tsx`, `lib/api/order-crew-client.ts`, `components/api/ApiRoutesFile.ts`, `lib/types/provider-order.ts`, `store/providerOrdersSlice.ts`.
- **Fixed service orders list no longer refetches in a loop** (bug). Opening `/pro/dashboard/orders?status=BOOKING_REQUESTED` fired "All" and "Requested" together; the late "All" response wrote `statusFilter = ""` back into Redux, the URL sync set it to Requested again, and the two lists kept refetching (count flipping 4 ↔ 14). Now a response for an older query only fills its cache page and leaves the current filter alone, and the list waits for the URL tab to sync before fetching. Files: `store/providerOrdersSlice.ts`, `components/portal/views/orders-view.tsx`.
- **Fixed orders show Invoiced / Paid like a job** (client). Status pills use the API's `displayStatus`: after the Pro sends the invoice the order shows **Invoiced**, once paid **Paid**, after the customer's sign-off **Settled** (was stuck on "Work completed"). Applied on the Pro orders list + order page and the customer orders list + order page (new `INVOICED` / `PAID` pill styles and labels). Pro list Quick Action for completed orders: **Convert to invoice** (no invoice yet) → "Invoice draft — send it" → "Awaiting payment" → "Awaiting sign-off" (was always "Awaiting Sign-off"). Files: `components/portal/orders/order-status-pill.tsx`, `lib/orders/order-status.ts`, `components/portal/views/{orders-view,order-detail-page-view}.tsx`, `components/account/{customer-orders-dashboard-view,customer-order-detail-view}.tsx`, `store/{providerOrdersSlice,ordersSlice}.ts`, `lib/types/{provider-order,order-booking}.ts`.

### 2026-11-19
- **Fixed orders: Convert to invoice → customer pays → sign-off** (client). Pro order page header: **Convert to invoice** once the completed work is approved (opens the new draft invoice to send), afterwards **INV-… · Draft / Sent / Paid** linking to it; Summary banner tells the Pro the next step (convert / send / waiting for sign-off). Customer order page: while the order is Work completed and the invoice isn't paid, "Order actions" shows **Pay your invoice** (INV-… · $ due · Pay invoice → `/account/dashboard/invoices/[id]`) or "Invoice on its way"; **Complete sign-off** only appears once it's paid. Pro jobs on the customer side unchanged. Files: `components/portal/orders/order-crew.tsx` (`OrderInvoiceAction`), `components/portal/views/order-detail-page-view.tsx`, `components/account/customer-order-detail-view.tsx`, `lib/types/{provider-order,order-booking}.ts` (`OrderInvoiceSummary`, `parseOrderInvoice`), `store/{providerOrdersSlice,ordersSlice}.ts`, `lib/api/order-crew-client.ts`, `components/api/ApiRoutesFile.ts`.
- **Pro order completion review now looks exactly like a job's Requests** (client). The inline "Completion submitted" card on the Pro's Summary is replaced by a **Requests** tab (pulsing count badge while pending) with the job's table — Requested by (+ Technician / Contractor tag), Type "Job completion" + status pill (Pending provider review / Approved / Re-work requested), Details (notes · photos · office note), Created at, options (View / Approve / Reject) — and the job's **Completion submitted** dialog (Job / Technician / Photos box, photo grid, technician notes, Note to the technician, Reject & Request Re-work with a required reason, Approve & Mark Job Complete). Summary banner points to the Requests tab while pending; the orders list's **Review completion** opens `?tab=requests`. Files: `components/portal/orders/order-requests-tab.tsx` (new), `components/portal/orders/order-crew.tsx` (inline card removed), `components/portal/views/{order-detail-page-view,orders-view}.tsx`.
- **Fixed orders: Pro reviews the crew's "Mark complete" (like a job)** (client). Pro order page Summary: "Completion submitted · Pending your review" card with the proof photos, the crew's notes, an optional note and **Reject & Request Re-work** / **Approve & Mark Job Complete**; Pro orders list Quick Action shows **Review completion** for those orders. Crew order screen: "Waiting for office approval" banner (Mark complete + Clock In locked) or "Re-work requested" with the office note (button becomes **Resubmit work**); success toast "Sent for approval…". Files: `components/portal/orders/order-crew.tsx` (`OrderCompletionReviewCard`, `CrewCompletionBanner`, clock lock), `components/portal/views/{order-detail-page-view,orders-view}.tsx`, `store/providerOrdersSlice.ts`, `lib/types/provider-order.ts` (`OrderCrewCompletion`), `lib/api/order-crew-client.ts`, `components/api/ApiRoutesFile.ts`.
- **Pro orders list: no field buttons in Quick Action** (client). `/pro/dashboard/orders` still offered Depart / Arrive / Start Work / Complete / + Change per row; those are the assigned crew's (Clock In in their portal). Now: Requested → Accept / Decline (unchanged); Confirmed / In transit / Arrived → **Assign** (opens the order) when nobody is assigned, else "Waiting for crew"; In progress → "Work in progress"; later states unchanged. Page description now about accepting, assigning and following orders. (The unused `order-detail-sheet.tsx` still has old buttons but isn't rendered anywhere.) Files: `components/portal/views/orders-view.tsx`.
- **Crew Jobs badge updates on a new order assignment** (client). Assigning / removing a worker only sends them a notification (no `ORDER_UPDATED`), so the shared order list — and the Jobs badge — didn't reload until a page refresh. `CrewOrdersSync` now also reloads on any `NEW_NOTIFICATION` whose data has an `orderId`. Files: `components/portal/orders/use-crew-open-orders.ts`.
- **Order crew errors show the real reason** (client). Clock In / Clock Out / assign errors showed axios's "Request failed with status code 400"; they now show the API message (`extractErrorMessage`, e.g. "You are 2.4 km from the job site…"). Files: `components/portal/orders/order-crew.tsx`.
- **No "In Transit" / "Arrived" for fixed-price work** (client). The crew clocks in on site like a job, so those steps no longer exist. Technician / contractor Jobs list + order screen show job-style statuses (`orderStatusAsJob`: Confirmed / In transit / Arrived → Scheduled, In progress / Change order pending → In progress, Work completed → Completed, Settled → Paid, Cancelled); the contractor status filter matches the same way. Pro Fixed service orders list: "In Transit" and "Arrived" tabs removed (older orders in those states still under All). An order already "In Transit" just needs Clock In on site. Files: `components/portal/orders/crew-work-list.tsx`, `components/portal/views/{order-detail-page-view,orders-view}.tsx`.
- **Technician job page: "My jobs" button → icon back arrow** (client). Same as the order screen and the contractor job page: the round back arrow left of the title returns to Jobs. Nothing else on the job page changed. Files: `components/technician/views/technician-job-detail-view.tsx`.
- **Crew order screen: "My jobs" button removed** (client). The round back arrow left of the title already returns to Jobs. Files: `components/portal/views/order-detail-page-view.tsx`.
- **Crew order screen works like a job** (client + API). On `/technical/orders/[id]` and `/contractor/orders/[id]` the crew now gets the same header and flow as a job: **Mark complete** (proof photos; enabled once work is in progress), **Chat with office** (technician), **Request scope change** (change order), **My jobs**; and a "Time on this job" card with **Clock In / Clock Out** (200 m, location on) instead of the stage banner. Clock In starts the work (the API marks the order arrived + in progress), Clock Out stops the clock. Removed for the crew: Depart, Arrive On-Site, Start Work and the separate Check in / Check out buttons. The Pro page is unchanged. Regular job pages / ClockControl untouched. Files: `components/portal/orders/order-crew.tsx` (`CrewOrderClockCard` replaces `CrewCheckButtons`), `components/portal/views/order-detail-page-view.tsx`.
- **Crew Jobs: one list, shared order cache, faster location, check-in only on site** (client + API).
  - *One list, no "fixed price" wording*: the Type dropdown (All work · Jobs · Fixed price) and the "Fixed price" tag are gone — technician and contractor Jobs show jobs + assigned orders together, newest first, with the status dropdown only (contractor's job-status filter maps onto order statuses, e.g. On site → Arrived). Job rows keep Clocked in, directions, requirements, completion state and Chat. Jobs load from the existing portal slices (`fetchTechJobs` / `fetchContractorJobs`, 100 per request, extra pages only if there are more).
  - *No repeated API calls*: new `store/crewOrdersSlice.ts` (`fetchCrewOrders`, one request at a time, reused for 30 s) is the single copy for the Jobs list, the Jobs nav badge and its hover card; `CrewOrdersSync` (once per shell) reloads it on `ORDER_UPDATED` / reconnect. Previously each of those fetched and subscribed on its own.
  - *Location*: the crew portals start watching the device position when they open (`CrewLocationWarmup` → `lib/location-cache.ts`) and keep the latest fix as the device moves; Depart / Arrive use it instantly (`getFastPosition`: warm fix, else a quick coarse reading, else one high-accuracy try) instead of a brand-new high-accuracy fix with `maximumAge: 0` and a 10 s timeout ("Location detection timed out"). Arrive only accepts a fix ≤ 30 s old (200 m geofence). `getDeviceLocation` (check in / clock in) also uses a warm fix ≤ 30 s old.
  - *Check in*: hidden until the order is Arrived (flow is Depart → Arrive, which checks you in → Start work); afterwards Check in / Check out stay for breaks.
  - Files: `store/{crewOrdersSlice,index}.ts`, `components/portal/orders/{crew-work-list.tsx,use-crew-open-orders.ts,order-crew.tsx,order-action-modals.tsx}`, `components/{technician/technician-shell,technician/views/technician-jobs-view,contractor/contractor-shell,contractor/views/contractor-jobs-view}.tsx`, `components/time-tracking/geofence-watch.tsx`, `lib/{location-cache,geolocation}.ts`.
- **Crew Jobs: filters as dropdowns; Jobs badge resets on visit** (client). Technician Jobs: the two button groups became dropdowns — Type (All work · Jobs · Fixed price) and Status (All statuses · Open · Completed). Contractor Assigned Jobs: Type dropdown next to the existing status dropdown. The Jobs sidebar badge's fixed-price part counted *every* open order, so it never cleared while on the page; it now counts open orders assigned since Jobs was last opened (`markCrewOrdersSeen` on open / new orders / leave, stored per portal in localStorage) and shows 0 while on Jobs — same behaviour as the job-updates part. Files: `components/portal/orders/{crew-work-list.tsx (WorkKindSelect),use-crew-open-orders.ts (useCrewUnseenOrders, markCrewOrdersSeen)}`, `components/technician/{technician-shell,views/technician-jobs-view}.tsx`, `components/contractor/{contractor-shell,views/contractor-jobs-view}.tsx`.
- **Crew portals: fixed-price orders live inside Jobs (no separate "Fixed Orders" nav)** (client). Technician (`/technical/jobs`) and contractor (`/contractor/jobs`) Jobs pages get an **All · Jobs · Fixed price** filter (default All). *Jobs* = the original jobs table, unchanged (server search / pages / scope or status filter, chat, clock-in). *All* = jobs (first 100) + assigned fixed-price orders in one list, newest first, client-side search / pages; order rows carry a small "Fixed price" tag and open the order screen (`/technical|contractor/orders/[id]`, unchanged — depart, check in/out, change orders, completion proof). *Fixed price* = orders only. Technician Open / Completed applies to orders too; the contractor job-status dropdown shows on *Jobs* only. Sidebar: "Fixed Orders" item removed; Jobs badge = new job updates + open fixed-price orders (hover card lists both); Jobs stays highlighted on order screens. The old `/technical/orders` and `/contractor/orders` list URLs redirect to Jobs; the order screen's back arrow returns to Jobs. Files: `components/portal/orders/crew-work-list.tsx` (new: `WorkKindToggle`, `CrewWorkTable`, `useCrewOrderRows`, `orderWorkRow`), `lib/api/order-crew-client.ts` (`listCrewOrders`), `components/technician/{technician-shell,views/technician-jobs-view}.tsx`, `components/contractor/{contractor-shell,views/contractor-jobs-view}.tsx`, `components/portal/views/order-detail-page-view.tsx`, `app/(technician)/technical/orders/page.tsx`, `app/(contractor)/contractor/orders/page.tsx`.
- **Orders search works across all orders (Pro + customer)** (client + API). Pro `/pro/dashboard/orders`: the search was already sent as `?search=` but the API ignored it, so every order came back — fixed in the API. Customer `/account/dashboard/orders`: search only filtered the 10 rows on the current page (count stayed "13 Orders", pages unchanged); it's now sent to the API (debounced 400 ms, back to page 1), so the count and pages reflect the matches. `fetchCustomerOrders` takes an optional `search` (part of the list cache key). Files: `store/ordersSlice.ts`, `components/account/customer-orders-dashboard-view.tsx`.
- **Fixed service orders: Pro assigns & manages, crew runs the field steps** (client). On `/pro/dashboard/orders/[id]` the Pro no longer sees Depart, Arrive On-Site, Start Work, Complete Work or Propose / + Change Order (header, Change Orders / Completion sub-bars and the empty Change Orders panel) — the assigned employee / contractor runs those from `/technical/orders/[id]` / `/contractor/orders/[id]`, like Estimate → Jobs. The Pro keeps Assign contractor / Assign employee, Accept / Decline, Cancel and all tabs. The stage banner on the Pro page now talks about assignment and the crew's progress (`getProStageBanner`) instead of "click Depart"; the empty crew card says "Assign an employee or contractor — they depart, check in on site and complete the work from their portal." Crew portal screens unchanged. UI only (backend still accepts the steps from the Pro). Files: `components/portal/views/order-detail-page-view.tsx`, `components/portal/orders/order-crew.tsx`.
- **Fixed service orders: "Unassigned" in list, icon back button, no Refresh on detail** (client). The orders list "Assigned" column showed "You" when nobody was assigned; it now says "Unassigned" (names only when someone is assigned). The order detail header drops the "Back to fixed service orders" and "Refresh" buttons; a round back-arrow icon sits left of the order title (RecordWorkspace `backHref`, same as other detail pages; the page still live-reloads on `ORDER_UPDATED`). Assign / Accept / Decline and tabs unchanged. Files: `components/portal/views/{orders-view,order-detail-page-view}.tsx`.
- **Fixed Service Orders: assign employees / contractors, crew portals, live sidebar badge** (client). Pro order page (`/pro/dashboard/orders/[id]`): "Assign contractor" + "Assign employee" in the header (same as a job), crew card on Summary in the job style (Assigned technician card, Contractors list with title / window / pay terms, Checked in / Started / Not started chips, Chat); Remove is locked (with reason) once that person started work or the order is finished; change orders show who raised them; the page reloads live on `ORDER_UPDATED` (crew ↔ Pro ↔ customer status sync). The job `AssignContractorDialog` is now generic (`ContractorAssignTarget`, `assign`, `recordLabel`) and reused for orders. Orders list gets an "Assigned" column. **Crew portals** reuse the same screens with `viewer`: `/technical/orders(/[id])` and `/contractor/orders(/[id])` — "Fixed Orders" nav item with a live open-orders badge; Depart → Arrive (200 m geofence, auto check-in) → Start → Change order → Complete with proof; Check in / Check out buttons; no accept / decline / cancel, payout, financials or crew editing; clocked-in pill links to the order. `providerOrdersSlice` has `setOrderApiScope("provider" | "technician" | "contractor")` so the thunks call that portal's API. **Sidebar badge**: "Fixed service orders" now shows live bookings awaiting Accept / Decline (stays until acted on) + unread order updates (crew check-ins, change orders answered, settled); previously only requests since the page was last opened. Customer proof review + sign-off → settlement was already in place. Files: `components/portal/orders/{order-crew.tsx,use-crew-open-orders.ts}`, `components/portal/views/{order-detail-page-view,orders-view}.tsx`, `components/portal/{job-crew,portal-shell,use-portal-inbox,portal-inbox-counts-store}.ts(x)`, `components/{technician/technician-shell,contractor/contractor-shell}.tsx`, `store/providerOrdersSlice.ts`, `lib/api/order-crew-client.ts`, `lib/{time-tracking,technician-paths,contractor-paths}.ts`, `lib/types/provider-order.ts`, `components/api/ApiRoutesFile.ts`, `app/(technician)/technical/orders/**`, `app/(contractor)/contractor/orders/**`.
- **Admin blog forms: audience follows the category (selector removed)** (client). The Target Audience buttons are gone from the "Write article" modal and the detail page's "Edit Article" dialog; on save the audience is always derived from the category (For Service Businesses → pro, Platform News → both, For Homeowners / Home Maintenance → customer). A subtle "Publishes to: …" line under Category shows the destination blog. Audience column + filter in the list kept. UI only — no seed run, no database changes. Files (admin app): `src/components/shared/blog-publish-fields.jsx` (`BlogAudienceHint`, date-only `BlogPublishFields`), `src/pages/blog-posts.jsx`, `src/pages/blog-detail.jsx`.
- **Separate Customer & Pro blogs, publish date label, dynamic Pro blog section** (client). Pro footer/menu "Blog" used to open the customer blog. Now: `/blog` = customer + "both" articles, new `/for-pros/blog` (+ `/[slug]`, `/category/[slug]`) = Pro + "both" (API `?audience=`). Article page moved to shared `components/blog/blog-article.tsx` (`BlogArticle` + `blogArticleMetadata`, per-blog breadcrumbs, related posts, sidebar CTA); an article opened on the wrong blog permanently redirects to its own (streamed meta-refresh in the page because of `loading.tsx`, also thrown from metadata); "both" articles are canonical on `/blog`. `/blog/category/service-business` → 308 to the Pro blog category. Cards/articles show "Published / Article published" + date and year only. Footer Company "Blog" → `/for-pros/blog` on Pro pages, plus "Pro Blog" under For Professionals; Pro header "From the desk" links → Pro blog. Pro landing (`/for-pros`) gets a live "Pro insights" `BlogSection site="pro"` (hidden when none). Sitemap/RSS use each article's canonical blog; llms.txt lists both blogs. Helpers: `lib/data/blog-audience.ts`. Files: `components/blog/{blog-article,blog-hero,blog-index}.tsx`, `components/shared/blog-card.tsx`, `components/home/blog-section.tsx`, `components/layout/site-footer.tsx`, `lib/data/{blog-audience,public-blogs,navigation,pro-nav}.ts`, `lib/types/index.ts`, `lib/sitemap-entries.ts`, `app/(marketing)/blog/{page,[slug]/page,category/[slug]/page,rss.xml/route}.tsx|ts`, `app/(marketing)/for-pros/{page.tsx,blog/**}`, `app/llms.txt/route.ts`.
- **Admin (admin.requestservice.com/blog-posts): Target Audience + Blog Date & Time** (client). Both the "Write article" modal and the detail page's "Edit Article" dialog get a Customers / Pros / Both selector (follows the category until picked) and a `datetime-local` Blog Date & Time with no min (backdating allowed); saved as `audience` / `publishedAt`. List: Audience column + audience filter, Published column shows date + time, column sorting now goes to the API (was a no-op in server mode). Detail page shows Audience and the publish date/time. Files (admin app): `src/lib/blog-audience.js`, `src/components/shared/blog-publish-fields.jsx`, `src/pages/blog-posts.jsx`, `src/pages/blog-detail.jsx`, `src/store/api/blogsApi.js`.
- **Home "Your customer dashboard": Change Orders tab + multi-estimate approval flow** (client). New **Change Orders** tab after Orders (mirrors `/account/dashboard/change-orders`): list of COs linked to jobs with +cost and Pending approval / Approved chips, plus a CO-112 detail card (photo, line items, original → new total, Decline / Review & approve → Approved, added to INV-559). **Estimates** scene rebuilt: one request receiving 1→3 competing estimates (price, rating, start day, warranty), Compare mode with per-pro highlights, then Approve one → others Declined, job booked. Subtitle now lists change orders. No separate Approvals / Scheduling / Reviews tabs — the customer panel has no such pages (approvals live in Estimates + Change Orders; scheduling in Orders/Messages), so the preview keeps mirroring the real sidebar. File: `components/home/customer-feature-tabs.tsx`.

### 2026-11-18
- **Headers: Refresh buttons removed, icon-only back arrow** (client). Refresh removed (commented) from Pro fixed-service orders list + order detail, AI call history, and the Pro messages refresh icon (data updates live). Verbose back buttons ("Back to fixed service orders", "All orders/invoices/payments/estimates", "Back to requests", "Back to lead", "Back to settings", "All assigned jobs") → the round icon-only arrow before the title (`backHref`, label kept as tooltip/aria-label); `RecordWorkspace` gained `backHref`/`backLabel` (same style as `PortalPage`). Not-found body links and wizard Back steps left as text. Files: `components/portal/record-workspace.tsx`, `portal/views/order-detail-page-view.tsx`, `orders-view.tsx`, `messages-view.tsx`, `new-estimate-view.tsx`, `ai-calling/ai-call-history.tsx`, `contractor/views/contractor-job-detail-view.tsx`, `account/customer-{estimate,invoice,payment}-detail-dashboard-view.tsx`, `customer-order-detail-view.tsx`, `customer-quote-request-detail-view.tsx`, `app/(portal)/pro/dashboard/ai-receptionist/test/page.tsx`.
- **Pro Co-pilot: text in → text out, voice in → voice out** (client). The speaker toggle read typed replies aloud too. Now replies (incl. confirm/cancel results) are spoken only when the message came from the mic; the speaker button just mutes/unmutes those voice replies (on by default, new key `rs-pro-assistant:voice-replies`; old "read everything aloud" setting ignored). Old logic kept as comments. File: `components/pro-assistant/pro-assistant.tsx`.
- **Pro Co-pilot: live voice transcript in the input** (client). The mic used to auto-send as soon as speech stopped, so the words flashed by; now recognition is continuous with interim results, the words appear live in the box (read-only while listening, pulsing "Listening" hint), and the text stays there to check/edit until Enter/Send (still sent as voice, so the reply is read aloud). Old auto-send kept as a comment. File: `components/pro-assistant/pro-assistant-input.tsx`.
- **Order detail: Review & approve for pending fixed-service change orders** (client bug: the order page only displayed them). Pending order change orders get a "Review & approve" button that opens the customer change-order page (now fed by the backend fix). Files: `components/account/customer-order-detail-view.tsx`.
- **Customer dashboard: Spending + Estimates moved under Active projects and redesigned** (client: they sat at the bottom and looked too busy). New calm cards `SpendingInsight` (total invoiced, % paid chip, one thin brand-blue bar, Paid / Outstanding mini tiles — replaces the big donut) and `EstimateInsight` (total, one muted stacked bar in brand-blue/grey shades, 4 mini tiles: To review, Approved, Declined, Other — replaces the orange/green/violet bar), placed right after Active projects / Estimates to review; the lists row follows. Old SpendingCard / StatusBreakdownCard kept in `customer-dashboard-widgets.tsx`. Files: `components/account/customer-dashboard-advanced.tsx`, `components/account/customer-dashboard-view.tsx`.
- **Customer dashboard refinements** (client). (1) Next visit moved out of the KPI grid into the greeting line under the title: a soft pill with a gently pulsing live dot (2s ping), "Next visit", date/time and service, linking to the order; "No visits booked yet" otherwise. (2) KPI row trimmed to four uniform cards — Balance due, Estimates, Orders, Invoices (`lg:grid-cols-4`); Requests and Messages removed (sidebar / header cover them). Calm tones: brand blue, amber only when a balance is due. (3) Active projects + Estimates to review restyled minimal: neutral icon tiles and counts, outline status chips, brand-blue progress bar and links, soft provider marks, outline Review buttons — no emerald / violet / saturated fills. Old code kept as comments. Files: `components/account/customer-dashboard-view.tsx`, `components/account/customer-active-projects.tsx`, `components/account/customer-dashboard-advanced.tsx`.
- **Customer dashboard polish** (client). (1) "Overview" renamed "Dashboard" (sidebar item + page eyebrow). (2) Dark navy summary band and "Needs your attention" removed (kept in `customer-dashboard-advanced.tsx`, not rendered); replaced by one compact row of soft KPI cards (`CompactStat`): Balance due, Next visit, Requests, Estimates, Orders, Invoices, Messages (7 across on xl, 4 on md, 2 on phones). A slim amber strip appears only when change orders need approval. (3) Active projects and Estimates to review are now distinct: **Active projects** = emerald project tiles (provider mark, current stage, progress bar, status badge, total, "View project") in a 2-col card spanning two thirds; **Estimates to review** = violet decision queue (only estimates waiting on the customer, New/Updated badge, price, solid Review button) in the last third — both with empty states. (4) Layout tightened: lists (Quote requests, Recent orders, Recent invoices) three across with compact rows (4 each), charts (Spending + Estimates breakdown) last and side by side. Old blocks kept as comments. Files: `components/account/customer-dashboard-view.tsx`, `components/account/customer-dashboard-advanced.tsx`, `components/account/customer-active-projects.tsx`, `lib/data/customer-nav.ts`.
- **Customer header icons like the technician portal; Messages moved to the header** (client). Top bar: Back to site · Messages icon (unread badge, same orange as the technician header) · dark-mode toggle · bell · avatar + arrow — plain ghost icons, no bordered pills (interim pill styling kept as comments). Customer avatar trigger is borderless (h-8, 28px avatar + chevron). Messages left the sidebar (Inbox group commented out); still in the avatar menu too. Files: `components/account/customer-shell.tsx`, `components/layout/user-account-menu.tsx`, `lib/data/customer-nav.ts`.
- **Customer dashboard header + sidebar tidy-up** (client). (1) Sidebar title: "CUSTOMER DASHBOARD" subtitle on one line (was wrapping). (2) Avatar menu for customers is now a pill with the avatar + a dropdown arrow (rotates when open); applies wherever customers see it (dashboard + site header). (3) Settings and Support moved out of the sidebar into that dropdown (Messages · Settings · Support · Log out); sidebar Help/Account groups → one "Inbox" group with Messages (old items kept as comments; routes unchanged). (4) Top bar reordered: Back to site · [bell + dark-mode toggle together in one rounded group] · avatar menu. Files: `components/account/customer-shell.tsx`, `components/layout/user-account-menu.tsx`, `lib/data/customer-nav.ts`.
- **Customer dashboard: name in the sidebar header + advanced overview** (client). Sidebar brand block now matches the technician portal: customer photo (or a house icon) + the customer's name + "CUSTOMER DASHBOARD" subtitle (was "RS" + "Customer Dashboard"). Overview gains (1) `CustomerHeroSummary`: navy band with balance due, next booked visit (soonest upcoming order), projects in progress / items needing you, and quick actions (Request a quote, Message a pro, Pay an invoice, Get support); (2) `CustomerActionCenter` "Needs your attention": one prioritised list of overdue / due invoices (Pay), change orders to approve (Review), estimates to review (Review) and unread messages (Reply). It replaces the change-orders-only banner (kept in code, disabled). Uses data the page already loads — no new API calls. Files: `components/account/customer-dashboard-advanced.tsx` (new), `components/account/customer-dashboard-view.tsx`, `components/account/customer-shell.tsx`.
- **Customer Quote Requests / Estimates: tab bar removed** (client: Quote Requests should show only quote requests; Estimates has its own sidebar link). The shared view no longer renders the "Quote requests (n) | Estimates (n)" tabs; /account/dashboard/requests shows only the requests table and /account/dashboard/estimates only estimates (`?tab=` links still work). Eyebrow Activity → Projects to match the sidebar group. Old tab bar and `setTab` kept as comments. Files: `components/account/customer-estimates-dashboard-view.tsx`.
- **Customer sidebar: Orders dropdown restored** (client: wanted Orders with All orders + Change orders inside, as before). Orders in the Projects group is a dropdown again (opens automatically on either page, combined badge when closed); the single-link `matchAlso` version is kept as a comment, and the Orders hover card no longer double-counts change orders. The new groups and the "All orders | Change orders" header switch stay. Files: `lib/data/customer-nav.ts`, `components/account/customer-shell.tsx`.
- **Customer dashboard sidebar streamlined** (client: too many / verbose options; clean SaaS customer-portal standard). Sidebar is now Overview · **Projects** (Quote Requests, Estimates, Orders) · **Billing** (Invoices, Payments) · **Help** (Messages, Support) · **Account** (Settings). Orders is a single link (no All orders / Change orders dropdown): new `matchAlso` keeps it highlighted on change-order pages and its badge / hover card include change orders to review; the Orders and Change orders pages get an "All orders | Change orders" switch in their header (`CustomerOrdersTabs`), so every route stays reachable. "Back to site" left the nav list (top-bar button already exists; added to the mobile menu footer beside Log out). Polish: RS mark + title in the sidebar header (h-14), roomier rows (py-2, gap-3) and groups (gap-5). No routes, queries or badge logic removed; previous nav config kept as a comment. Files: `lib/data/customer-nav.ts`, `components/account/customer-shell.tsx`, `components/account/customer-orders-tabs.tsx` (new), `components/account/customer-orders-dashboard-view.tsx`, `components/account/customer-change-orders-view.tsx`.
- **Avatars: photo first, else initials on one solid brand colour** (client). New shared `UserAvatar` (`components/shared/user-avatar.tsx`): uploaded picture when there is one (falls back if it fails to load), otherwise initials (`avatarInitials`) on `bg-primary`. Unified everywhere initials were coloured: `getAvatarColor` (chat lists / threads, request detail) now returns one brand colour instead of an 8-colour hash palette; shadcn `AvatarFallback` default is now solid brand (was grey); tinted / grey overrides in account settings, account menu, billing settings, business profile and blog comments switched to the same solid style; bot `ProviderAvatar` gradient → solid; home reviews (green/blue gradients) now use `UserAvatar` with an optional `avatar` per review. Old styles kept as comments. Files: `components/shared/user-avatar.tsx` (new), `lib/chat-format.ts`, `components/ui/avatar.tsx`, `components/home-concepts/customer-reviews-section.tsx`, `components/bot-ai/cards/ProviderAvatar.tsx`, `components/blog/blog-comments.tsx`, `components/account/account-settings-view.tsx`, `components/layout/user-account-menu.tsx`, `components/portal/views/billing-settings-view.tsx`, `components/portal/views/business-profile-detail-view.tsx`.
- **Customer header: logo slogan on every page** (client: only the home page showed "Find the Right Pro. Get the Job Done." under the logo). `CustomerSiteHeader` now always passes the tagline (was `pathname === "/"` only; old code kept as a comment). Pro header unchanged. Files: `components/layout/site-header.tsx`.
- **Customer dashboard showcase: a different animated scene per tab, like the Pro landing** (client: all tabs looked the same inside one panel frame). Each section now has its own composition filling the stage (container queries, floating cards): Overview = stat counters + active projects + quick actions + notifications; Quote Requests = request typed and sent, three pros slide in with prices; Estimates = itemized sheet + drawn signature + Approved stamp; Orders = full-stage map with the tech driving to the home, order progress card and a change order to approve; Invoices = the first-version pay-and-stamp card (client liked it); Payments = monthly chart + history + printed receipt; Messages = phone chat with a photo + web/mobile notifications; Support = ticket thread + resolution timeline. Files: `components/home/customer-feature-tabs.tsx`.
- **AI Kitchen Redesign page made fuller** (client: page too short). Added Styles to try (six style cards with palette swatches), What you can change (kitchen / bathroom finish lists + photo tips) and an FAQ (five questions, native details/summary) before the closing CTA. Files: `app/(marketing)/ai-kitchen-redesign/page.tsx`.
- **Customer dashboard showcase rebuilt to match the real customer panel** (client: too much empty space left/right; show what customers actually get). Tabs are now the customer panel's own sections in sidebar order — Overview, Quote Requests, Estimates, Orders (live status + change orders), Invoices, Payments, Messages, Support — and the visual is a small copy of the panel (blue "Customer Dashboard" sidebar with the active item, search/bell top bar, section content) filling the whole stage instead of a centred card. Copy column adds three check-point bullets per section. Files: `components/home/customer-feature-tabs.tsx`.
- **AI Kitchen Redesign page redone in the site's style** (client: hero didn't match, button too wide, no before/after section). Hero now follows the Get a quote hero (photo with navy gradient, breadcrumb, eyebrow, three step cards); start buttons keep their own width (`RedesignStartCta` wraps them, `inverse` = white button on dark); before/after slider removed; benefits card + "What happens next" / "Saved in your dashboard" side cards on the grey band, then a `#003F7D` closing CTA band. Files: `app/(marketing)/ai-kitchen-redesign/page.tsx`, `components/ai-redesigner/redesign-start-cta.tsx`.
- **Home page: before/after kitchen section → animated customer dashboard showcase** (client). The `RedesignerSection` showcase on `/` is commented out and replaced by `CustomerFeatureTabs` — same tab pattern as the Pro landing (sliding highlight, auto-advance while on screen) with six animated sample visuals: dashboard, estimates (approve), change orders (approve extra), invoices & payments (pay → paid), chat, live tracking (ETA → arrived). Files: `components/home/customer-feature-tabs.tsx` (new), `app/(marketing)/page.tsx`.
- **Navbar "AI Kitchen Redesign" + info page** (client). New customer nav item → `/ai-kitchen-redesign`: hero, six benefits, the before/after showcase (moved from home), three steps and CTAs. Guests get "Log in to start designing" / "Create a free account" (both return to `/ai-kitchen-bath-designer` via `?next=`); signed-in customers get "Start designing". Files: `lib/data/navigation.ts`, `app/(marketing)/ai-kitchen-redesign/page.tsx` (new), `components/ai-redesigner/redesign-start-cta.tsx` (new).
- **Get a quote: live categories + sub-services from the admin panel** (client: no static list). `RequestIntake` loads parent categories (`fetchParentCategories`) for the "What service do you need?" step, and picking one loads all its sub-services (`fetchSubcategories`, every page) for the "What kind of work" step; a category with no sub-services skips that step. The seeded `lib/data/services.ts` list is only the fallback while loading / if the API fails. The live category name is carried as `serviceName` so the sent request is labelled correctly. Files: `components/marketplace/request-intake.tsx`, `lib/booking/format-quote-answers.ts`.
- **Smart logo routing (Pro vs customer)** (client). `Logo` now picks its link from the page when no `href` is passed: Pro side (`/pro/*` incl. Pro login, `/for-pros/*`) → Pro landing `/for-pros`; customer side → `/`. Covers the Pro header, the Pro login panel and the footer. Verified in the served HTML. Files: `components/layout/logo.tsx`.

### 2026-11-17
- **Pro Co-pilot pill: right side only** (client: "not on the left, only right side"). Dragging now only moves it up / down along the right edge; drops and saved spots always land on the right (left-side snap code kept as comments). Smart collision unchanged. Files: `components/pro-assistant/pro-assistant-bubble.tsx`.
- **Pro Co-pilot pill: snaps to the right or left side, never the centre** (client: "only right side and left side, not in centre of screen"). On drop it snaps to the nearer side — right window edge, or the left edge of the page content (past the sidebar, so it never covers the menu); vertical position stays free and is saved. Saved spot is now `{ side, bottom }` (old `{ right, bottom }` spots convert to the nearer side). Smart collision unchanged. Previous free-x code kept as comments. Files: `components/pro-assistant/pro-assistant-bubble.tsx`.
- **Pro Co-pilot launcher: open pill by default** (client picked the pill screenshot "this one", not the round bubble + dark "Pro Co-pilot · Ctrl J" label). The draggable bubble now renders as the open pill — icon + "Pro Co-pilot" + "Ask · navigate · estimate" — always visible on ≥640px (round icon only on phones). Drag, saved spot (localStorage), and smart collision kept; clamping and collision sampling now use the pill's real width (ResizeObserver). Old round bubble + separate label kept as comments. Files: `components/pro-assistant/pro-assistant-bubble.tsx`.

- **Pro Co-pilot bubble: name label always shown** (client: “default open”). The “Pro Co-pilot · Ctrl J” label beside the bubble is visible by default (was hover-only), on the side with room; hidden on phones and while dragging. The label’s area is part of the smart collision check, so bubble + label slide up together off buttons / pagination. File: `components/pro-assistant/pro-assistant-bubble.tsx`.

- **Pro Co-pilot: smart draggable floating bubble (client spec; replaces the right-edge tab).** New `components/pro-assistant/pro-assistant-bubble.tsx`: round bubble, bottom-right by default; **drag anywhere** (free x / y, no side snapping; a drag never opens it), position saved in localStorage (`rs-pro-copilot-bubble:v1`, distance from the right / bottom edges) and clamped on resize. **Smart collision:** after scroll (any scroll container), resize, DOM changes or route changes (debounced 120 ms) it samples 9 points under the bubble with `elementsFromPoint`; if a button, link, field, tab, pagination… is there, it slides up smoothly (8 px steps, up to 280 px) to the nearest clear spot and back down when free. **Overlays:** fades out while a dialog / sheet is open (so their Save / Update buttons are never covered). Hover label “Pro Co-pilot · Ctrl J” on the side with room; Ctrl/⌘+J unchanged. Panel back to the bottom-right corner (`pro-assistant.css`); the edge tab and top-bar button stay in code, commented. tsc + eslint clean. Files: `components/pro-assistant/{pro-assistant-bubble.tsx (new),pro-assistant.tsx,pro-assistant.css}`.

- **Pro Co-pilot entry point → slim right-edge tab (client’s choice; the top-bar pill was not liked).** New `ProAssistantEdgeTab` (`pro-assistant-launcher.tsx`): a narrow vertical “Co-pilot” tab fixed to the middle of the right screen edge (rounded left side, widens slightly on hover, focus ring), hidden while the panel is open; Ctrl/⌘+J still toggles. The top-bar `ProAssistantHeaderButton` is no longer rendered (kept commented in `portal-shell.tsx`). The panel now sits beside the tab, vertically centred under the top bar, and slides in from the right (`pro-assistant.css`). Nothing sits over page bottoms (buttons / pagination). tsc + eslint clean. Files: `components/pro-assistant/{pro-assistant-launcher.tsx,pro-assistant.tsx,pro-assistant.css}`, `components/portal/portal-shell.tsx`.

- **Pro Co-pilot moved into the top bar (replaces the floating launcher).** The client didn’t like the floating button (round / pill) over the page. New `ProAssistantHeaderButton` (`pro-assistant-launcher.tsx`): a compact “Co-pilot” button with a Ctrl J hint, next to the theme toggle and notifications in `portal-shell.tsx`; it toggles the panel via a window event (`rs-pro-assistant:toggle`), Ctrl/⌘+J still works. The floating `ProAssistantLauncher` is no longer rendered (kept, commented in `pro-assistant.tsx`). The panel now opens just under the top bar, anchored top-right, and drops down (`pro-assistant.css`). Reverted the earlier workaround: portal `<main>` back to `py-3` (no `pb-24`), Messages inbox without `-mb-24`. Nothing floats over pages any more, so form buttons, tables and pagination are never covered. tsc + eslint clean. Files: `components/pro-assistant/{pro-assistant-launcher.tsx,pro-assistant.tsx,pro-assistant.css}`, `components/portal/portal-shell.tsx`, `components/portal/views/messages-view.tsx`.

- **Pro Co-pilot launcher no longer covers page buttons / pagination.** (1) Portal `<main>` now has bottom clearance (`pt-3 pb-24`, was `py-3`) so the last form buttons (Update, Save), pagination (Previous / Next) and table rows always scroll above the floating launcher. (2) The launcher is a compact round button when idle; the “Pro Co-pilot” label slides out on hover / keyboard focus (focus ring added) — far smaller footprint, same drag / dock behaviour, z-40 stays under dialogs and sheets (z-50). (3) Full-height chat pages (Messages, Team chat): the inbox cancels the new padding (`-mb-24`, layout unchanged) and the launcher sits at least 96px from the bottom so it never covers the message box / Send. tsc clean; lint shows only older errors in `messages-view.tsx` (refs during render, untouched). Files: `components/portal/portal-shell.tsx`, `components/pro-assistant/pro-assistant-launcher.tsx`, `components/portal/views/messages-view.tsx`.

- **Pro Co-pilot: Minimize button** (minus icon, next to Close) — hides the panel to the launcher and keeps the chat, the expanded size and the history panel as they were (Close also resets those). File: `components/pro-assistant/pro-assistant.tsx`.

- **Pro Co-pilot UI for the operations agent.** New `components/pro-assistant/action-cards.tsx`: live list card (rows open the record, totals, “See all”), facts card (timesheet summary, live status, business snapshot, suggestion) and Confirm card (details, Confirm / Cancel, result with link; nothing changes until confirmed). `pro-assistant.tsx`: renders them; voice confirm — saying “yes / go ahead” or “no / cancel” answers the waiting card; replies read aloud (speaker toggle in the header, remembered per device; always after a voice command; the mic stops speech); live-status answers open Employee tracking; new starters and welcome text. `pro-assistant-input.tsx`: tells the chat a message came from the mic. `pro-assistant-api.ts`: `list` / `info` / `confirm` action types, `confirmAssistantAction`, `cancelAssistantAction`. tsc + eslint clean.

- **Sidebar badges count the new `TASK_ASSIGNED` notification:** technician Schedule (`store/technicianSlice.ts`), contractor Jobs (`store/contractorPortalSlice.ts`) — same as the backend sections.

- **Sidebar: "Daily alerts" item renamed "Daily Alerts setting"** (user request), tooltip now "Settings for the morning briefing, customer reminders and missed check-ins". Old values kept in a comment. File: `lib/data/portal-nav.ts`.

- **Reverted the dashboard panel rename:** back to "Important actions" (user: only the sidebar item is named "Daily alerts"; the dashboard panel keeps its name). The remove-on-open behaviour stays. File: `components/portal/dashboard-action-center.tsx`.

- **Dashboard: "Important actions" panel renamed "Daily alerts"; opened items disappear at once.** Clicking View removes the item from the feed (`dismissDashboardActions` in `store/dashboardSlice.ts`, adjusts urgent/pending counts) and records it via `markDashboardActionsSeen` (`lib/api/crm-client.ts`, route `providerCrmApi.dashboardActionsSeen`). New `components/portal/dashboard-seen-tracker.tsx` (mounted in `crm-data-provider.tsx`, providers only) does the same when a lead / estimate / job / invoice page is opened from any table or link, and drops a lead when a `LEAD_STATUS_UPDATED` event says it was viewed. The sidebar item was already "Daily alerts". Files: `components/portal/dashboard-action-center.tsx`, `dashboard-seen-tracker.tsx` (new), `crm-data-provider.tsx`, `store/dashboardSlice.ts`, `lib/api/crm-client.ts`, `components/api/ApiRoutesFile.ts`.

### 2026-11-16

- **Fix: People → Reminders page restored; new page moved to `/pro/dashboard/alerts` ("Daily alerts")** — the new daily-alerts page had been written to the existing `/pro/dashboard/reminders` route and replaced the customer follow-up Reminders page. `app/(portal)/pro/dashboard/reminders/page.tsx` restored as it was (`RemindersView` in `PortalSuspense`, metadata "Reminders" / "Follow-ups tied to customer accounts.", confirmed from the last build); the new page now lives at `app/(portal)/pro/dashboard/alerts/page.tsx`, sidebar Office → "Daily alerts" (renamed from "Reminders & alerts" so it isn't confused with Reminders; email footers say "Office → Daily alerts"). Files: both page files, `lib/data/portal-nav.ts`, `components/portal/views/reminders-alerts-view.tsx`; backend `daily-alerts/{briefing,attendance}.js` (footer text).
- **Daily alerts page (daily alerts engine)** — client spec. New Pro page `/pro/dashboard/alerts` (Office → "Daily alerts" in the sidebar): settings cards for the morning briefing (me / each employee, 15–120 min before opening), customer reminders, and missed check-in alerts (alert after 5–60 min late, remind the employee) — each change saves immediately (optimistic, rolled back on error); a channels note (bell, push incl. mobile apps, email); and a **Today** panel: every item on today's calendar with time, customer, address, who gets it, "Sent" / "At 7:30 AM", each assignee's check-in state ("checked in" / "alert after 10:15 AM" / "you were alerted"), and change orders waiting for the customer. Shaped skeleton while loading. Technician badges: `TECH_SECTION_TYPES.schedule` also counts DAILY_BRIEFING + ATTENDANCE_REMINDER (same as the server). Files: `components/portal/views/reminders-alerts-view.tsx` (new), `app/(portal)/pro/dashboard/alerts/page.tsx` (new), `lib/data/portal-nav.ts`, `components/api/ApiRoutesFile.ts` (`providerApi.dailyAlerts`), `store/technicianSlice.ts`.

- **Customer quote answers: no boxes** — client: not box-style. In the `dense` layout (estimate workspace accordion) each answer is now label over value with a thin primary accent line on the left (`border-l-2 border-primary/30 pl-3`), no white box / border / background, `gap-x-6 gap-y-2.5`, still 3 / 2 / 1 columns; body padding back to `py-3`. Previous dense box kept as a comment. Other uses unchanged. Files: `components/portal/quote-answers-card.tsx`.
- **Estimate workspace: compact "Customer quote answers"** — client: the answer boxes (Captured by, Preferred timing, Urgency…) wasted vertical space. New `dense` option on `QuoteAnswersCard`, used by `QuoteAnswersAccordion`: each box `py-1.5` (was `py-2.5`), label and value tight with no gap (`leading-4` / `leading-5`), `gap-1.5`, and up to 3 columns on wide screens (2 on tablet, 1 on phone); the open body padding is `py-2.5` (was `py-3`). The accordion also gets dark-mode colours (it was light-only). Other uses of `QuoteAnswersCard` (job file, new estimate, request detail) are unchanged. Files: `components/portal/quote-answers-card.tsx`.
- **Work request → Internal notes: "View call log" card for AI receptionist estimates** — client: the raw yellow box dumped the call metadata + transcript. For an estimate with `source === "ai_receptionist"` the Internal notes section now shows a clean card (phone icon, "Created from an AI receptionist call", CALL-number · time · length, the one-line call summary) with a **View call log** button that opens that call's AI Receptionist detail page (`/pro/dashboard/ai-receptionist/calls/:id`, latest call linked to the estimate). Skeleton while loading; if no call is found it falls back to the notes box, with the transcript cut off (`withoutCallTranscript`). Other estimates are unchanged; the previous markup is kept as a comment. Theme tokens for light/dark. Files: `components/ai-calling/linked-call-button.tsx` (new `CallLogCard`), `components/portal/estimate-v2/project-panels.tsx` (RequestPanel).
- **AI call detail: the visit is shown as the draft estimate's site visit, not "Booked."** — client. The card now reads
  "Draft estimate EST-… / Site visit scheduled" (live visit status: scheduled, rescheduled, in progress, done,
  cancelled, no-show), the time + estimator, and "add prices and send the estimate after the visit"; chip "Scheduled a
  site visit", activity "Site visit scheduled for the estimate". File: `components/ai-calling/ai-call-log-detail.tsx`,
  `call-logs.ts`.

- **Technician sidebar: an estimate assigned with a booked visit also bumps the Schedule badge live** (same rule as the
  server). File: `store/technicianSlice.ts`.

- **AI Receptionist settings: real loading skeleton** — client. Shaped like the page (status bar, Phone line card with
  the AI number box and forwarding field, Voice & greeting card, test-call and How-it-works cards) instead of four
  plain blocks. File: `components/ai-calling/ai-calling-settings-panel.tsx` (`PanelSkeleton`).

- **Fix: app crashed on load ("Cannot access default export before initialization", store/index.ts)** — the new
  `aiCallsSlice` imported `components/ai-calling/call-logs.ts`, which imported `apiFuntions` (that imports the store):
  a circular init. `call-logs.ts` now uses the lazy `sliceHttp` helpers like every other slice (same requests).
  File: `components/ai-calling/call-logs.ts`.

- **AI call detail: Estimate / View on schedule / Lead buttons in the page header (right)** — client. The header
  (title, back arrow) is now rendered by `AiCallLogDetail` (calls/[id]/page.tsx only renders it) so the buttons can be
  its `actions`, across from "AI Receptionist / Call history". Files: `components/ai-calling/ai-call-log-detail.tsx`,
  `app/(portal)/pro/dashboard/ai-receptionist/calls/[id]/page.tsx`.

- **AI call history like the Leads table; real loading skeleton on the call page** — client.
  - Call history: the table sits straight on the page (no box inside a box) with search (customer, phone, service,
    lead / estimate number, call number), an "All calls" filter (Type: phone / test; Outcome: lead or estimate saved,
    transferred, hung up, out of scope, no response) next to Export, server paging. Search is debounced; each
    page + search + filter is cached in `aiCallsSlice` (key `aiCallsPageKey`).
  - Call detail: the first-load skeleton now mirrors the page (stats bar, chat bubbles, captured-detail rows, cards)
    instead of three plain blocks (`CallDetailSkeleton`); later visits show the cached call.
  - Files: `components/ai-calling/ai-call-history-table.tsx`, `ai-call-log-detail.tsx`, `call-logs.ts`,
    `store/aiCallsSlice.ts`, `app/(portal)/pro/dashboard/ai-receptionist/calls/page.tsx`.

- **AI Receptionist call history: portal table, cached in the store, buttons on the right** — client.
  - Call history uses `PortalDataTable` (like Estimates): same bordered card, columns Customer name / Call no. / Date &
    time / Summary, row opens the call, eye = "View call history", Delete in the row menu (confirm dialog), server
    paging (20 per page, count shown). The All / Phone / Test filter and the Refresh button are removed (all calls).
  - New `store/aiCallsSlice.ts` (registered as `aiCalls`, cleared on sign-out): pages and call details are cached, so
    going back to the list or reopening a call shows it at once and refreshes in the background (skeleton only the
    first time); delete removes the call from every cached page.
  - Call detail: Estimate / View on schedule / Lead buttons aligned right; data from the slice.
  - Files: `store/aiCallsSlice.ts` (new), `store/index.ts`, `components/ai-calling/ai-call-history-table.tsx`,
    `components/ai-calling/ai-call-log-detail.tsx`, `app/(portal)/pro/dashboard/ai-receptionist/calls/page.tsx`.

- **AI call detail: empty space under the page fixed, "All calls" button removed** — client. The conversation box's
  screen-reader labels (sr-only, absolutely positioned) were laid out along the full transcript outside the scroll box
  (it wasn't positioned), stretching the page; the box is now `relative`. The "All calls" button is commented out
  (header back arrow + sidebar do the same). File: `components/ai-calling/ai-call-log-detail.tsx`.

- **AI Receptionist: Settings / Call history are sidebar sub-items (like Estimate)** — client. The in-page tabs
  (`AiReceptionistTabs`) are commented out of both pages; the sidebar group opens with Settings and Call history
  (most specific link is highlighted, so a call detail page highlights Call history). The calls page header is
  "Call history" again. Files: `lib/data/portal-nav.ts`, `app/(portal)/pro/dashboard/ai-receptionist/page.tsx`,
  `calls/page.tsx`.

- **AI Receptionist: Settings / Call history tabs, call table, new call detail page, "View call" on estimates** — client.
  - Two tabs (`AiReceptionistTabs`): Settings = configuration only (the "Recent calls" card is commented out of
    `ai-calling-settings-panel.tsx`); Call history = a table (`AiCallHistoryTable`): customer name, call number, date &
    time, summary (outcome badge + what the AI did), "View call history" + delete (confirm dialog). The whole row opens
    the call (keyboard too). Filters (All / Phone / Test) and paging kept.
  - Call detail (`ai-call-log-detail.tsx`, rewritten after the reference, no audio player): stats bar (call length,
    details captured, distance, humans needed) + one-line summary; compact scrollable conversation with chips of what
    the AI did; activity log folded under it; right panel with the captured details (✓ each), the "Booked" card
    (time, estimator, visit / estimate) and the route-optimized slot card (miles from the nearest estimate / job on the
    calendar and from the business); links to the estimate, schedule and lead; delete. Old page kept as
    `ai-call-log-detail-legacy.tsx` (unused).
  - Estimate workspace: "View call" next to Scope of work on AI receptionist estimates (`LinkedCallButton`). Older AI
    notes that still end with the call transcript have it left out where they're copied into visit findings / the
    scope (`withoutCallTranscript`).
  - Files: `components/ai-calling/` (ai-receptionist-tabs, ai-call-history-table, ai-call-log-detail,
    ai-call-log-detail-legacy, linked-call-button — new or rewritten; call-logs.ts, index.ts, ai-calling-settings-panel),
    `app/(portal)/pro/dashboard/ai-receptionist/page.tsx`, `calls/page.tsx`, `calls/[id]/page.tsx`,
    `components/portal/estimate-v2/new-estimate-workspace-view.tsx`, `site-visits-panel.tsx`.

- **Schedule month cards show a time** — client. Cards without a booked time showed "DAY". Now: estimates, invoices,
  payments and tasks show their record's time of day (estimate date / site visit, invoice due-or-issued, payment
  paid, task due; local time; date-only values show none). Invoices / payments keep "Due: …" on the right and the
  time goes next to the date. Anything else without a time shows "All day" (was "Day"). Booked items keep
  their range. New optional `atTime` on `PortalCalendarEvent`. Files: `lib/data/portal.ts`, `lib/api/crm-client.ts`,
  `components/portal/views/schedule-view.tsx`, `components/portal/event-calendar.tsx` (old label kept as a comment).
  Backend: the Schedule API is faster (see backend log).

- **Pro Co-pilot launcher is draggable (like the customer RS AI launcher)** — client. It was fixed bottom-right
  and could cover page content (e.g. the estimate's Labour / Material / Equipment buttons). Now drag it anywhere:
  it snaps to the nearest side (left / right) at the height it was dropped and remembers the spot
  (localStorage `rs-pro-copilot-launcher-dock`, per browser; falls back to bottom-right if storage is blocked).
  A drag never opens the panel; a click still does, and Ctrl+J is unchanged. Same logic as
  `components/bot-ai/BotWidget.tsx`. The old fixed button is kept as a comment.
  Files: `components/pro-assistant/pro-assistant-launcher.tsx` (new), `components/pro-assistant/pro-assistant.tsx`.

### 2026-11-13

- **Estimate page loading skeleton: sidebar border matches the loaded page** — client. The left menu skeleton used
  `border-slate-200/70` (almost invisible); it now uses the same `border-[#94a3b8]` + light shadow as
  `ProjectLifecycleNav` and the main cards, and the header divider matches too. Old classes kept in a comment.
  File: `components/portal/estimate-v2/new-estimate-workspace-view.tsx`.

- **Customers list: no page prefetch per row** — client.
  - Each row's customer-name `<Link>` prefetched that customer's file in production: the `<id>?_rsc` requests,
    two per row. The link now has `prefetch={false}`.
  - The shared `PortalDataTable` prefetches a row's page on hover (`router.prefetch`), so opening a customer stays
    fast. This applies to every list built on that table.
  - Checks: tsc + eslint clean. Chrome with mocked APIs, 6/6: list renders, links kept, a row opens the customer
    file, detail renders.
  - Files: `components/portal/views/customers-view.tsx`, `components/portal/portal-data-table.tsx`.

- **Pipeline page: no prefetch per card, no double board load** — client.
  - Each card's `<Link>` prefetched its record page as it scrolled into view: about 12 `<id>?_rsc` requests on
    open, more while scrolling (production only). Cards now use `prefetch={false}` and prefetch on hover / focus /
    touch (`router.prefetch`), so opening a card stays fast. The same applies to the card menu's "Open" link.
  - The board reloaded on the first socket connect right after the initial load (a second board download).
    A reconnect within 5 s of a load is now skipped; real reconnects and stale-tab refreshes are unchanged.
  - Checks: tsc + eslint clean. Chrome with mocked APIs, 5/5: board renders, 1 board request on open, card links
    open. In that test the socket was blocked, so the reconnect skip was checked by reading the code.
  - Files: `components/portal/pipeline/pipeline-board.tsx`, `components/portal/pipeline/use-pipeline-board.ts`.

- **Pro dashboard: no duplicate / repeated API calls; Messages paged 10 at a time** — client.
  - Dashboard "Recent messages": one request for 10 threads (`limit=10&sort=unread`) instead of 100 full threads.
    Before, it was fetched again on every dashboard refresh, and the whole dashboard was refetched on every chat
    message. Chat socket events now update the rows in place; only a new conversation reloads the 10. Lead events
    still refresh the dashboard, coalesced. The old effects are kept as a comment.
  - Notification bell: loads once, then follows the socket. It no longer refetches:
    - on opening, while the socket is connected;
    - on the first connect right after the initial load;
    - when the tab becomes visible, while the socket is connected.
    A real reconnect still re-syncs once.
  - Live team map: a location ping from a worker the map doesn't have reloaded the whole map every time; now once,
    then a 2-minute cooldown for that worker. Switching tabs reloads only after 30 s away.
  - Messages page:
    - 10 conversations per page, unread first; more load on scroll, or with a "Load more conversations" button.
    - Search (debounced) and the All / Unread / Leads tabs run on the server.
    - Tab totals come from the server and cover every page.
    - A `?thread=` link to an older conversation fetches just that thread.
    - Removed the duplicate first request (commented out).
  - Lead detail → Messages tab: loads only that lead's thread (by request or customer email), not every thread.
  - Checks:
    - tsc clean. The remaining eslint errors in these files are in older code and appear without these changes too.
    - Chrome with mocked APIs, 18/18:
      - dashboard requests 10 chats, never 100; 1 notifications call; 0 requests while idle for 8 s;
      - Messages loads 10 → 20 → 25; tab totals 25 / 3 / 10;
      - one debounced search request;
      - an older-thread link opens that thread.
  - Files: `lib/api/chat-client.ts`, `components/portal/use-chat-threads.ts`,
    `components/portal/views/{dashboard-view,messages-view,request-detail-view}.tsx`,
    `components/notifications/notification-bell.tsx`, `components/tracking/use-live-workers.ts`.

- **Premium badge hidden on the customer side** — client request. Display only: Premium Pros still rank first in
  every listing, and the API still returns `isPremium` / `premium`. The badge is commented out (not deleted) on all three
  `ProviderCard` layouts (cover-image corner, title, list row) and the public profile header. The Pro portal (dashboard
  shortcut, Business Profile, Premium card) still shows it.
  - Files: `components/shared/provider-card.tsx`, `components/marketplace/provider-profile.tsx`.

### 2026-11-12

- **Pro co-pilot estimate card: proper customer list + Create-estimate fields** — client. Files in
  `components/pro-assistant/` only.
  - The customer picker shows the same customers as the Customers tab (no hidden visitor records), 20 at a time.
    Scrolling to the bottom loads the next page; typing searches; a footer shows "20 of 45 customers".
  - New fields, same as the portal's Create estimate (same helpers: the Pro's categories via
    `getServiceCategoryById`, sub-services via the estimate template catalog):
    - **Property**: the customer's service addresses.
    - **Service category**: required; only the Pro's own categories; preselected from the AI's reading of the scope.
    - **Sub-service**: optional.
    - **Line item type**: labor / material / equipment, editable.
  - The Create button names what's missing (customer, address, category, line item, title). The create request sends
    the property, category and sub-service.
  - Checks: tsc + eslint clean. Chrome with mocked APIs, 42/42 (adds: 20 → scroll → 40, search, 2 properties,
    category preselected and limited to the Pro's own, sub-service, create body).
  - Files: `components/pro-assistant/estimate-draft-card.tsx`, `pro-assistant-api.ts`.

- **Premium: cancel ends Premium immediately; no Resume** — client feedback.
  - Premium card: Resume auto-renew button and dialog removed (commented). The cancel modal now says the badge and top
    placement are removed right away, with the warning "No refund will be issued, and your Premium features end
    immediately. You can upgrade again any time."
    - This replaces the earlier client wording "…retain your Premium features until the end of your current billing
      period", which no longer matches the behaviour.
  - Cancel toast and the upgrade dialog text updated. The header pill shows "Active" (or "Complimentary") only while
    Premium.
  - After cancelling: the card goes back to Upgrade, the badge leaves the company name, and the dashboard shows the
    upgrade card instead of "Your business is Premium".
  - Checks: tsc + eslint clean; Chrome with mocked APIs, 40/40 (adds the after-cancel checks).
  - Files: `components/portal/premium-profile-card.tsx`.

- **Pro co-pilot: voice auto-send, auto-close after navigation, conversation history** — client. Files in
  `components/pro-assistant/` only.
  - Voice: when speech recognition ends, what was heard is sent automatically (no Send click).
  - After a page or record opens (reply navigation, picking from a list, creating an estimate), the co-pilot closes so
    the page is fully visible. The chat is kept, and reopening shows it.
  - History: a header History button opens the saved-conversation list (search, newest first, time + message count +
    preview). Open one to continue it, rename inline, delete with a confirm step, or start New. Deleting the open
    chat starts a fresh one.
  - The current conversation id is kept for this tab; messages and estimate creation send it, so drafts reopen as
    "created".
  - Checks: tsc + eslint clean. Chrome with mocked APIs and a mocked login, 34/34. Covered: auto-close after
    navigation / invoice / pick / estimate, conversationId sent, the voice command sent automatically and navigated,
    history list / rename / open / delete, Expand / Restore, phone.
  - Files: `components/pro-assistant/history-panel.tsx` (new), `pro-assistant.tsx`, `pro-assistant-input.tsx`,
    `estimate-draft-card.tsx`, `use-pro-assistant-socket.ts`, `pro-assistant-api.ts`.

- **Pro Co-pilot — operations assistant in the Pro portal (new folder `components/pro-assistant/`)** — client.
  - Separate from the customer bot (`components/bot-ai` untouched). One existing file changed: `portal-shell.tsx`
    renders `<ProAssistant />` (+ import). Shown to Pros only.
  - Launcher "Pro Co-pilot" bottom-right (Ctrl/⌘+J toggles). The panel uses the same look as the customer assistant:
    floating bottom-right, Expand / Restore to a large centred window (animated), full screen on phones, Esc closes.
  - Talks to the backend socket namespace `/pro-assistant` with the Pro's token (socket.io-client, same as the
    existing bot) and streams replies. Falls back to REST if the socket isn't connected.
  - Replies:
    - Opens pages and records automatically (expanded view shrinks so the page is visible), with a chip to reopen.
    - Several matches → a pick list.
    - Estimate drafts → an editable card: title, customer search, line items with qty × unit price = total, add /
      remove lines, notes, live total. "Create estimate" creates it and opens the new estimate.
  - Voice-to-text mic (browser speech recognition); Enter sends, Shift+Enter = new line.
  - The conversation is kept across pages and reloads in this tab (sessionStorage); "New conversation" clears it.
  - Only `/pro/dashboard/...` links are followed from replies.
  - Styles live in `components/pro-assistant/pro-assistant.css` (not globals.css).
  - Checks: tsc + eslint clean. Chrome with all APIs mocked and a mocked login, 21/21: launcher, Ctrl+J,
    time-tracking navigation, invoice INV-874, the choice list, estimate card → customer pick → price edit
    ($160) → Create (correct body) → opens the estimate, Expand / Restore, the conversation kept, phone full screen,
    no page errors.
  - Files (new): `components/pro-assistant/{pro-assistant.tsx,pro-assistant-input.tsx,estimate-draft-card.tsx,
    use-pro-assistant-socket.ts,pro-assistant-api.ts,pro-assistant.css}`; changed: `components/portal/portal-shell.tsx`.

- **AI assistant: Maximize / Restore button** — client (frontend only; no backend or AI logic touched).
  - New header button between History and Minimize: "Expand chat" (Maximize2 icon) / "Restore to small window"
    (Minimize2 icon, shown as pressed).
  - Expanded on 640px+: a large centred window (up to 64rem × 52rem, 2rem from the screen edges) with the page dimmed
    a little more. Width, height and position animate smoothly (420 ms ease-out) both ways; off for reduced motion.
  - Default unchanged: every open starts as the usual bottom-right floating widget. Minimize / close / Esc / outside
    click reset it.
  - Phones are already full screen, so the button is hidden below 640px.
  - The assistant is mounted once (marketing shell), so this covers customers and Pros alike.
  - Sizing moved from Tailwind classes to `.bot-panel` in `app/globals.css` (same 26.5rem × min(44rem, 100dvh − 2.5rem)
    at 1.25rem from the corner) so it can animate.
  - Checks: tsc + eslint clean. Chrome, 9/9: default 424px at 20px / 20px; expands to 1024px, centred, animated
    (width mid-transition 759px); Restore and reopen go back to the widget; phone full screen with the button hidden;
    no page errors.
  - Files: `components/bot-ai/BotHeader.tsx`, `components/bot-ai/BotModal.tsx`, `app/globals.css`.

- **Pro dashboard: animated "Upgrade to Premium" button** — client.
  - A soft gold shine sweeps across the button every 3.2s and the crown (now gold-filled) gives a small wiggle; both
    are faster on hover. Off for prefers-reduced-motion.
  - CSS only: `.premium-cta` / `.premium-cta-crown` with keyframes `premium-shine` / `premium-crown` in
    `app/globals.css`. Layout is unchanged.
  - Checks: eslint clean; Chrome with mocked APIs 39/39 (adds a check that both animations run).
  - Files: `app/globals.css`, `components/portal/premium-profile-card.tsx`.

- **Pro dashboard Premium shortcut: compact, light card** — client feedback ("too big, dark colour").
  - Replaced the large navy banner with a one-row white card in the dashboard card style: thin gold left accent, a small
    crown chip, the title "Be the first Pro customers see in your area" with a price pill, one short line, and an outline
    "Upgrade to Premium" button.
  - About 60px tall on desktop (was ~170px).
  - The Premium status strip uses the same white style ("Your business is Premium", Complimentary/Active, Manage Premium).
  - Checks: tsc + eslint clean; Chrome with mocked APIs 38/38.
  - Files: `components/portal/premium-profile-card.tsx`.

- **Premium: dashboard shortcut, selling line, exact cancel warning, complimentary Premium** — client.
  - Pro dashboard: new `PremiumDashboardShortcut` under the action alerts.
    - Not Premium: a navy / gold promo ("Get to the top of local searches — before every standard listing.") with the
      price and an "Upgrade to Premium" link to `/pro/dashboard/settings#premium`.
    - Premium: a gold status strip ("Your business is Premium", renews / ends date, Manage Premium).
    - Hidden while loading or when the admin has Premium switched off.
  - Premium card: the "Be the first business customers see" selling line for Pros who haven't upgraded, plus an
    `id="premium"` anchor.
  - Cancel modal shows the client's exact warning: "No refund will be issued, and you will retain your Premium
    features until the end of your current billing period."
  - Complimentary Premium (given by an admin): "Complimentary" badge, a note that nothing is charged, no cancel / resume
    buttons, and history rows "Given free · Free".
  - Checks: tsc clean; eslint clean on the changed files. Chrome with all APIs mocked, 38/38 (adds the dashboard promo
    and status, the exact cancel text and the complimentary state).
  - Files: `components/portal/premium-profile-card.tsx`, `components/portal/views/dashboard-view.tsx`,
    `store/providerPremiumSlice.ts`.

- **Premium Business Profile (Pro upgrade + badges)** — client.
  - Business Profile (/pro/dashboard/settings): a new `PremiumProfileCard` sits above the wallet card. It shows:
    - the admin price per period, benefits, the wallet balance, and an "Upgrade to Premium" confirm dialog (price,
      balance before and after; API errors shown inline; disabled with a note when the wallet can't cover it);
    - once Premium: active-until date, auto-renew, paid so far, and Cancel (optional reason; kept until the period
      ends) or Resume auto-renew;
    - the last 5 Premium payments.
  - A Premium badge sits next to the company name.
  - Wallet card: new money-out row "Premium Business Profile". The wallet refetches fresh after any Premium action.
  - Customer side: `PremiumBadge` (`components/shared/premium-badge.tsx`) on all three `ProviderCard` layouts (on the
    photo for photo cards) and beside the name on the public profile. Pros arrive premium-first from the API; the order
    is kept.
  - Data: `PublicProfessional` / `Provider` add `isPremium` + `premiumExpiresAt` (mapped from `isPremium` /
    `premium.expiresAt`). New `store/providerPremiumSlice.ts` and `providerCrmApi.premium*` routes; the wallet slice
    adds `premiumFees` / `platformFees`.
  - Checks: tsc clean; eslint clean on the changed files apart from the existing `provider-profile.tsx:91` errors.
    Chrome with all APIs mocked, 29/29: badges, premium-first order, the upgrade error and success paths, cancel with
    reason, resume, low balance, phone width. The Pro session came from the login form against a mocked API; .env was
    not read.
  - Files: `components/portal/premium-profile-card.tsx` (new), `components/shared/premium-badge.tsx` (new),
    `store/providerPremiumSlice.ts` (new), `store/index.ts`, `store/providerWalletSlice.ts`,
    `store/publicProfessionalsSlice.ts`, `lib/types/index.ts`, `components/api/ApiRoutesFile.ts`,
    `components/portal/views/business-profile-detail-view.tsx`, `components/portal/wallet-balance-card.tsx`,
    `components/shared/provider-card.tsx`, `components/marketplace/provider-profile.tsx`,
    `components/marketplace/public-professional-detail.tsx`.

- **Invoices show "Awaiting confirmation", not "Paid", until the Pro confirms; review card on the invoice page** — client.
  - New `components/portal/payment-review.tsx`:
    - `invoiceDisplayStatus()`: "Awaiting confirmation" (amber) while an invoice has unconfirmed customer-entered money.
    - `PaymentReviewCard`: an amber card with Confirm received / Not received per pending payment. Each action asks first, then refreshes payments, invoices and the wallet.
  - The correct status now shows on the invoices board column, the invoice page header and summary (3 spots in `invoice-file.tsx`), and the payment page's "Invoice status".
  - The invoice page shows the review card; the payment page uses the same card (replaces the inline copy).
  - Files: `components/portal/payment-review.tsx` (new), `components/portal/views/record-detail-views.tsx`, `components/portal/invoice-columns.tsx`, `components/portal/invoice-file.tsx`, `components/portal/payment-file.tsx`, `lib/types/index.ts`, `lib/api/crm-mappers.ts`.

- **Payment review: buttons only in the card; both actions ask first** — client feedback.
  - Removed the duplicate Confirm received / Not received buttons from the payment page header; they stay in the amber card.
  - Both actions open a confirmation dialog: Confirm received in green / primary, Not received in red. The Payments board row menu asks first too.
  - `DeleteConfirmDialog` gets an optional `tone="primary"` (green icon, primary button). The default red delete style is unchanged everywhere else.
  - Files: `components/portal/delete-confirm-dialog.tsx`, `components/portal/views/record-detail-views.tsx`, `components/portal/views/records-view.tsx`.

- **Payment page: Confirm received / Not received buttons; wallet card without minus signs** — client feedback.
  - The confirm actions were only in the Payments board row menu, so the client couldn't find them.
  - Payment page, while a customer-entered payment is pending:
    - an "Awaiting confirmation" pill replaces "Succeeded";
    - **Confirm received** and **Not received** buttons sit in the header (Not received asks first);
    - an amber banner on Summary explains it and repeats the buttons;
    - the body shows the status as Pending.
  - Payments board: pending rows show a **Review** button next to "Awaiting confirmation" that opens the payment.
  - Wallet card: "− $0.02" read like negative money. The rows now sit under **Money in** / **Money out**
    with no minus signs, and the last line reads "Wallet balance (money in − money out)".
  - Files: `components/portal/views/record-detail-views.tsx`, `components/portal/payment-columns.tsx`,
    `components/portal/wallet-balance-card.tsx`.

- **Payments board: confirm customer-entered payments; wallet shows what's awaiting confirmation** — client.
  - The Status column shows "Awaiting confirmation" for customer-entered payments not yet reviewed.
  - Row actions:
    - **Confirm received**: the payment is added to the wallet balance.
    - **Not received**: asks first, then takes the payment off the invoice so the balance is due again.
    - Both use `reviewPaymentThunk` → `PATCH provider/payments/:id/review`, then refresh payments,
      invoices and the wallet.
  - Wallet card: an amber note "$X from N customer-entered payments awaiting your confirmation — not in the
    balance yet" with a link to Payments.
  - `Payment.confirmationStatus`: the mapper treats customer entries with no review as pending.
  - Checked: tsc clean; lint shows only the existing `records-view.tsx:248` error. Not checked in a browser.
  - Files: `lib/types/index.ts`, `lib/api/crm-mappers.ts`, `lib/api/crm-client.ts`, `components/api/ApiRoutesFile.ts`,
    `store/paymentsSlice.ts`, `store/providerWalletSlice.ts`, `components/portal/payment-columns.tsx`,
    `components/portal/views/records-view.tsx`, `components/portal/wallet-balance-card.tsx`.

- **Wallet balance on Business Profile; payouts blocked above it; Mark paid records a payment** — client.
  - New read-only **Current wallet balance** card (`components/portal/wallet-balance-card.tsx`) at the top
    of the Business Profile's right column. It shows the balance, Collected from customers, Paid to
    technicians, Paid to contractors and Expenses. There's no input, and it carries a "Read-only" chip.
    The data comes from the new `store/providerWalletSlice.ts` (`GET provider/wallet`, forced refresh on
    mount).
  - Pay contractor (`job-crew.tsx`) and Pay technician (`timesheet-ui.tsx`) dialogs show the wallet
    balance. An amount above it shows "Insufficient balance to complete this payout. Wallet balance: $X."
    and disables Record payment. The API enforces the same rule, and the wallet refreshes after a payout.
  - Invoices list "Mark paid" now opens Record payment, pre-filled with the balance. The API no longer
    marks an invoice paid without a payment record.
  - Checked: tsc clean; lint shows only the existing `records-view.tsx:246` error. Not checked in a
    browser (a signed-in session would need the key from `.env`).
  - Files: `store/providerWalletSlice.ts` (new), `components/portal/wallet-balance-card.tsx` (new),
    `store/index.ts`, `components/api/ApiRoutesFile.ts`, `components/portal/views/business-profile-detail-view.tsx`,
    `components/portal/job-crew.tsx`, `components/time-tracking/timesheet-ui.tsx`, `components/portal/views/records-view.tsx`.

- **Performance follow-up: own-pro cover on the service detail page kept; parity verified** — client: no regressions.
  - `public-fixed-service-detail.tsx`: the cover lookup is restored for this package's own pro only. Its cover is the
    package photo; with no photo, the old code fell back to the pro's banner from their profile, which the
    package API doesn't send. Related pros still make no lookups.
  - Parity: the new backend list code was compared with the running old API on live data, read-only.
    33 requests (16 professionals, 17 fixed services; filters, sorts, pages, location, category, provider) and
    217 rows were all identical field by field. For every pro, the list and related banners match the profile
    banner, so the removed lookups never changed anything shown.
  - Files: `components/marketplace/public-fixed-service-detail.tsx`.

- **Customer side loads faster (home Pros list, Services page, pro / service detail)** — client: performance.
  - The Pros list no longer waits on browser location detection. That wait covered the permission prompt,
    up to 8 s, then a reverse geocode; if the prompt was ignored the skeleton never cleared. While
    detecting, it now loads all areas after `LOCATION_WAIT_MS` (1.2 s), and the local list replaces it
    when the location arrives. Same on the Services page. Old early-returns kept as comments.
  - Removed a client N+1: `attachMissingGalleries` fetched the full profile of every pro without a
    banner (up to 10 extra requests per page) and the list waited for them. The list API already returns
    `businessGallery` from the same data, so those calls never found a banner. The same applies to
    `hydrateProviderCardCovers` on the pro and service detail pages (related pros). Calls are commented
    out; the functions are kept.
  - Both public list slices: newest search wins (`latestRequestId`; an older response that lands later is
    dropped), and the in-flight key is the resolved one (`getPendingMeta`). The pros slice used to drop a
    new search while one was loading, which would have lost the local search above.
  - Measured with a mocked API and an ignored location prompt: before, the Pros section never loaded;
    after, cards show at about 2.8 s from navigation (dev server), with 0 profile requests. When the
    location arrives later, the local list replaces the all-areas list.
  - Files: `store/publicProfessionalsSlice.ts`, `store/publicFixedServicesSlice.ts`, `store/locationSlice.ts`,
    `components/home/featured-providers-section.tsx`, `components/marketplace/services-directory.tsx`,
    `components/marketplace/public-professional-detail.tsx`, `components/marketplace/public-fixed-service-detail.tsx`.

- **Services directory: "Clear all" also removes the location chip** — client.
  - Clear all now runs `resetFilters()` and `dispatch(clearLocation())`. The sidebar Reset and the empty
    state's "Reset filters" are unchanged (location kept). Pre-existing lint errors at lines 795 / 798
    (refs during render) left as they were.
  - Files: `components/marketplace/services-directory.tsx`.

- **Status bar tinted for every status, buttons moved into it; Site visits closed by default with a View visits toggle** — client.
  - `ApprovalStatus`: every status now gets the tinted style of the green bar (was a plain white box for
    drafts / leads). Green accepted / converted / won, blue sent, amber changes requested, red declined /
    expired / lost, indigo lead stages (new, assessment scheduled / completed), grey draft. Always a second
    line saying what's next (e.g. "A site visit is booked. Complete it, then build the estimate.").
    New `actions` slot on the right.
  - Assign contractor / Assign technician / Print / PDF moved from a loose row into that slot (old row
    commented out). Shown on Summary whenever the estimate card has no header of its own.
  - Site visits / Existing information start closed every time the page loads (was open when a prep path was
    chosen and there was no estimate; choosing a path still opens it).
  - Site visits header matches "Customer quote answers": icon, "Site visits · N visits", a one-line summary of
    the latest / open visit, and **View visits ⌄** on the right (**Hide visits ⌃** when open; the Collapse
    button and the left arrow are gone). View / Build estimate stays next to it when closed.
  - Chrome check with mocks: lead with a scheduled visit → indigo bar with the 3 buttons, Site visits closed,
    opens with the toggle; converted / sent / draft bars as expected.
  - Files: `components/portal/estimate-v2/project-panels.tsx`, `components/portal/estimate-v2/new-estimate-workspace-view.tsx`,
    `components/portal/estimate-v2/site-visits-panel.tsx`.

- **Estimate status always in the top banner, never in the sidebar header** — client.
  - `ApprovalStatus` now always renders (was only for accepted / signed estimates). Title = the estimate's
    status ("Sent to customer", "Draft", …), or the lead's status before there is an estimate ("Assessment
    scheduled", …). Tone by status: green accepted / converted, blue sent, amber changes requested, red
    declined / expired, neutral otherwise. One-line note on what's next; signatures, job / customer /
    company links only when that data exists. New optional `opportunity` prop.
  - Sidebar header: status pill removed (`SHOW_SIDEBAR_STATUS = false`, code kept); only the AI tag can show.
  - Chrome check with mocks: converted → green banner as before; draft → "Draft · Not sent to the customer
    yet."; sent → blue "Sent to customer · Waiting for the customer to review and sign."; sidebar header =
    number + title only.
  - Files: `components/portal/estimate-v2/project-panels.tsx`, `components/portal/estimate-v2/new-estimate-workspace-view.tsx`.

- **Photos & files tab always listed; Request progress removed from Work request; Budget tab hidden** — client.
  - Sidebar "Project files" → **Photos & files**, always shown (was only when files existed). The panel has
    the same name and an empty state explaining where files come from (customer request, Existing
    information, site visits, job). No count badge.
  - Work request: "Request progress" timeline removed (it repeated the status banner and Job tab); the
    photos block is titled "Photos & files from the customer" with an "All project photos & files →" link to
    the tab. `estimate` / `job` props on `RequestPanel` removed again; `onOpenFiles` added.
  - Budget sidebar item commented out (not deleted) so it can come back; `BudgetPanel` unchanged; the
    unused Wallet icon import removed (noted in the comment).
  - Chrome check with mocks. Files: `components/portal/estimate-v2/project-lifecycle-nav.tsx`,
    `components/portal/estimate-v2/project-panels.tsx`.

- **Work request card: no empty left column** — client.
  - Under Customer's request (and Quote questions when there are any) the card now shows **Request progress**
    (Request received → Estimate created → Sent to the customer → Accepted / Declined → Converted to job, each
    with its date / number, ticked when done), then **Photos & files** and **Internal notes** (moved inside the
    card from the separate cards below; each has a short note when empty).
  - `RequestPanel` now also gets `estimate` and `job`. Chrome check with mocks, desktop + phone width.
  - Files: `components/portal/estimate-v2/project-panels.tsx`.

- **Work request tab redesigned as one record card** — client ("not good, make it professional").
  - Header: "Work request" + status pill, title, "Category › Service", and Open lead / Customer profile on
    the right. Body in two columns: left = the customer's request (quoted) and the quote questions they
    answered (moved in from a separate card); right = Details (Reference, Received, Source, Service),
    Customer (initials avatar, tap-to-call phone, mailto email) and Service address with a View on map button.
    Photos & files and Internal notes stay as cards below. Stacks on phones (no sideways scroll).
  - "Request number" relabelled "Reference": it shows the estimate's own number (Est-…), not a lead number.
  - New small helpers `DetailRow` / `RequestHeading`; `Fact` kept for the commented-out grids. Unused icon
    imports removed.
  - Chrome check with mocks, desktop + 390px. Files: `components/portal/estimate-v2/project-panels.tsx`.

- **Sidebar group "Changes" renamed "Change management"** — client (wanted a professional CRM label).
  - Same items (Change requests, Scope changes). Chrome check: menu shows CHANGE MANAGEMENT.
  - Files: `components/portal/estimate-v2/project-lifecycle-nav.tsx`.

- **Estimate sidebar: own "Changes" group; "Change orders" renamed "Scope changes"** — client.
  - Change requests and Scope changes moved out of Production into a new "Changes" group (after Production,
    before Project). "Change orders" label → "Scope changes" (client's pick); section id unchanged.
  - Estimate-page wording updated to match (Change requests description, note on the Scope changes section).
    The shared job-page panel heading ("Change orders & scope changes") is unchanged.
  - Chrome check with mocks: menu shows PRODUCTION (Job, Schedule, Invoices, Budget) then CHANGES
    (Change requests 1, Scope changes).
  - Files: `components/portal/estimate-v2/project-lifecycle-nav.tsx`, `components/portal/estimate-v2/project-panels.tsx`.

- **Estimate sidebar: live blinking Change requests badge, actionable-only badges, Change requests vs Change orders labels** — client.
  - Change requests badge = requests still waiting for review only (was "N new" or the total), blue. It
    blinks while some arrived after the section was last opened; opening Change requests stops the blink,
    approve / decline lowers the count (it goes when none are left). Live from the existing socket chain
    (`contractor:requests` → `CONTRACTOR_REQUESTS_CHANGED` → `contractorReviews.version` → recount).
    "Seen" is kept per job in this browser (`rs-seen-requests:<jobId>`, try/catch) and only updated once the
    counts have loaded (new `jobRequestsLoaded` on `useProjectData`).
  - Badges only for actionable items: Change orders "N pending" (draft / waiting for customer), Invoices
    "1 due" (estimate invoice with a balance), Change requests count. Removed static counts on Parts &
    Labour, Selections, Schedule, Project files, Activity and the "Signed" tag on Preview (now a tooltip).
    Job keeps its job number.
  - Change requests listed above Change orders with tooltips; the requests table on the estimate page is
    titled "Change requests" with a line saying approving creates a change order (new optional `title` /
    `description` on `JobRequestsTab`; job page unchanged). The Change orders section has a note linking
    to Change requests.
  - Chrome check with mocks: load → "1" blue blinking; open → not blinking; reload → still not blinking;
    simulated socket push with 2 pending → "2" blinking; other badges gone.
  - Files: `components/portal/estimate-v2/project-lifecycle-nav.tsx`, `components/portal/estimate-v2/new-estimate-workspace-view.tsx`,
    `components/portal/estimate-v2/project-panels.tsx`, `components/portal/job-requests-tab.tsx`.

- **Job tab table: back to columns, clearer column labels** — client (wanted only the labels changed, not the table).
  - Reverted the one-row-per-detail version below (file restored to the side-by-side `PortalDataTable`).
  - Column labels: Start date, Due date, Assigned crew, Job total, Invoice status, Job address
    (were Scheduled, Due, Crew, Job value, Invoice, Job site). Values unchanged.
  - Chrome check with mocks. Files: `components/portal/estimate-v2/project-panels.tsx`.

- **(Reverted) Job tab details: one row per detail (label left, value right)** — client ("different label, easy to confirm").
  - Six columns side by side didn't fit and the table scrolled sideways (Job site cut off). Same
    `PortalDataTable`, now "Detail | Value" with a row each for Scheduled, Due, Crew, Job value, Invoice and
    Job site (icon + label on the left). Export gives the same label / value pairs. Count reads "6 Job details".
  - Chrome check with mocks, no sideways scroll. Files: `components/portal/estimate-v2/project-panels.tsx`.

- **Job tab facts use the project's table (`PortalDataTable`)** — client ("table that we have in our project").
  - Scheduled / Due / Crew / Job value / Invoice / Job site are columns of `PortalDataTable` (same component
    as Invoices and Change requests), one row for the job: count + Export on top, the usual footer below.
    Replaces the hand-made table from 2026-11-11. Unused icon imports removed.
  - Chrome check with mocks. Files: `components/portal/estimate-v2/project-panels.tsx`.

### 2026-11-11

- **Job tab: Scheduled / Due / Crew / Job value / Invoice / Job site as a table** — client.
  - The grid of boxes under the step tracker is now a bordered table: one grey header row (icon + label,
    same style as the app's tables) and one row of values. Scrolls sideways on narrow screens. Header,
    tracker, Review bar and Latest activity unchanged. Old grid kept commented out.
  - Chrome check with mocks. Files: `components/portal/estimate-v2/project-panels.tsx`.

- **Estimate header: "Notes & updates" button** — client.
  - Outline button with the notes icon next to Open job / Open invoice / More (any saved estimate).
    Click scrolls down to the Notes & updates card on Summary (same `openView(NOTES_VIEW)` as the sidebar item).
  - Chrome check: button shown, click scrolls the card into view.
  - Files: `components/portal/estimate-v2/new-estimate-workspace-view.tsx`.

- **Set schedule: outline button with blue border, only the clock icon blinks** — client.
  - Was a filled blue button that blinked as a whole. Now `variant="outline"` with `border-primary
    text-primary` while unscheduled, and `animate-pulse` on the `Clock3` icon only.
  - Chrome check: button animation none, icon "pulse", border / text rgb(0,63,125), white background.
  - Files: `components/portal/estimate-v2/project-stages.tsx`.

- **Status banner links animate continuously** — client ("animated").
  - Job / customer / company links: the ↗ arrow nudges up-right on a 1.6s loop and a faint underline
    breathes (35% → 100% → 35%, 2.4s). Hover / focus stops the loop and shows the full underline with the
    arrow raised. Keyframes `banner-link-nudge` / `banner-link-underline` and classes `.rs-banner-link`,
    `.rs-banner-link-arrow` added to `app/globals.css`; `BannerLink` uses them.
  - Chrome check: all three links run both animations; hover → underline 100%, arrow translate(2px,-2px).
  - Files: `app/globals.css`, `components/portal/estimate-v2/project-panels.tsx`.

- **Status banner: job, customer and company open their pages (animated); Set schedule blinks on every estimate; sidebar header aligned** — client.
  - New `BannerLink` in `ApprovalStatus`: blue, underline slides in on hover, arrow nudges up-right.
    JOB-… → `/pro/dashboard/jobs/:id`, customer name → `/pro/dashboard/customers/:customerId`,
    company signer → Business Profile (`/pro/dashboard/settings`).
  - Set schedule: blinks whenever the section has no schedule (`attention` now defaults on; was off for
    signed estimates) and uses plain `animate-pulse` (was `motion-safe:`, which hid it when Windows
    animation effects are off). Chrome check with reduced motion on: animation "pulse", blue fill.
  - Sidebar header: the empty badge row (signed estimates) no longer pushes the title up; title and back
    button are centred (`hasIdentityBadge`).
  - Files: `components/portal/estimate-v2/project-panels.tsx`, `components/portal/estimate-v2/project-stages.tsx`,
    `components/portal/estimate-v2/new-estimate-workspace-view.tsx`.

- **Estimate page: Set schedule (blinking, required to send), Notes & updates shortcut, no Optional column, job link, sidebar border** — client.
  - Section "Set time" button (stage time) is now **Set schedule**: blue + `motion-safe:animate-pulse`
    while the section has no time (only on editable estimates, new `attention` prop), **Change schedule · 2d**
    once saved. `sendNow` refuses while any section with line items has no schedule (toast names the
    sections and scrolls to the sheet); an unsaved estimate is told to build first. Sections without
    filled lines don't count.
  - Sidebar Details: **Notes & updates** (when the estimate exists). Opens Summary and scrolls to the
    Notes & updates card (`openView`, `notesSectionRef`); not a page of its own.
  - Line items: the Optional toggle column is gone (header / cell commented out, `colSpan` adjusted). Each
    row has a small "Mark optional" / "Include in total" link under the description (next to Add image),
    plus an "Optional · not in total" chip on optional rows. Selections / totals unchanged.
  - "Converted to job · JOB-…" under the estimate title is a bold blue link to the job; the banner's
    "Converted to job JOB-…" also links to it.
  - Project sidebar card border `#94a3b8` + the same light shadow as the main estimate card.
  - Chrome check with mocks: no Optional column / switches, chip shows, job links go to the job, Notes &
    updates in the menu and scrolls, nav border rgb(148,163,184). Blinking / send block not checked live
    (test estimate is signed).
  - Files: `components/portal/estimate-v2/project-stages.tsx`, `components/portal/estimate-v2/new-estimate-workspace-view.tsx`,
    `components/portal/estimate-v2/project-panels.tsx`, `components/portal/estimate-v2/project-lifecycle-nav.tsx`,
    `components/portal/line-items-editor.tsx`.

- **Estimate page Change orders tab = the job's full Change Orders tab** — client.
  - Was a short list (number, title, status, amount). Now renders the job page's `JobChangeOrdersPanel`
    inside the page card: Original / Approved / Pending / Rejected tiles, each change order card with its
    type (customer change order / internal scope update), status, who requested it, its lines, amount and
    "Not billed" / Create invoice, plus "Create change order". Same props and lock rule as the job page
    (no new change orders once the job is completed or invoiced).
  - New `replaceJob` on `useProjectData` so a created / approved change order shows at once (no reload).
    The old `ChangeOrdersPanel` list is kept, unused.
  - Checked in Chrome with mocks. Files: `components/portal/estimate-v2/project-panels.tsx`.

- **Site visit: black bold section titles, Reschedule hint on the Date / time label row** — client.
  - Photos, Measurements, Work items and Visit schedule history titles: `text-xs font-bold text-slate-900`
    uppercase (were 11px `slate-500` semibold). Work items title is in the shared `WorkItemsEditor`, so the
    Existing information panel matches.
  - "Use Reschedule to change time…" moved from under the date / time fields to the right of the
    "Date / time" label (wraps under it on narrow screens), removing the extra row.
  - Measurement field labels (What are you measuring? / Value / Unit) `slate-700` instead of grey; the other
    field labels already use the standard dark text.
  - Files: `components/portal/estimate-v2/site-visits-panel.tsx`, `components/portal/estimate-v2/work-items-editor.tsx`.

- **Dropdowns no longer open when their label is clicked (app-wide) + softer grey hints on site visits** — client.
  - Clicking a `<label>` makes the browser send a click to its field. Radix Select treats that click as
    a touch tap and opened; `PaginatedEntitySelect` opened on any click. Both now open only on a press
    on the field itself (pointer, touch or Enter / Space); a label click just focuses the field.
    `SelectTrigger` does this with a `pressedRef` + `preventDefault` (skips Radix's click handler), so
    every Select in the app gets it. Chrome check: label click → closed and focused; mouse click,
    Enter and touch tap → open.
  - Site visit: the Work items hint, Measurements hint, "Save or complete the visit…" note and the
    Visit schedule history lines use the muted `slate-400` (same as the "Use Reschedule…" note);
    history action words `slate-600` instead of near-black. Section titles were already one style
    (11px uppercase `slate-500` semibold), unchanged.
  - Files: `components/ui/select.tsx`, `components/portal/paginated-entity-select.tsx`,
    `components/portal/estimate-v2/work-items-editor.tsx`, `components/portal/estimate-v2/site-visits-panel.tsx`.

- **Searchable pickers (technician / contractor): menu now lines up with the field, like Select** — client.
  - `PaginatedEntitySelect` put the caller's `className` (border, padding, background) on its outer
    wrapper, not the field. That drew a second box around the field, and the menu, sized from the
    wrapper, came out ~16px wider on each side (seen in the site-visit dialogs).
  - `className` now goes on the field (button / search input), as `SelectTrigger` does; the wrapper is
    plain `relative w-full`. Applies everywhere the picker is used.
  - Files: `components/portal/paginated-entity-select.tsx`.

- **Change requests table: no reload / spinner when the request dialog is closed** — client.
  - Closing the review dialog always bumped a local `reload` counter, so the table refetched and
    showed its loading overlay even when nothing was decided.
  - The table now reads its rows from the existing `contractorReviews` slice (`fetchContractorReviews`,
    same `provider/contractor-requests` API). Approve / reject already replace the row there, so close
    makes no API call. Refetches still happen on open, filter / page change and socket updates
    (`version`), and keep the current rows on screen instead of the spinner.
  - The pending-count call now runs only where a badge uses it (`onCountsChange`) and after a decision.
    New `onDecided` callback on `ContractorReviewDialog` / `JobRequestsTab`; the estimate page uses it to
    refresh its "N new" count after a reject or a completion approval. `listKey` exported from the slice.
  - Checked in Chrome with mocks: 3 open/close rounds, 0 extra list calls.
  - Files: `components/portal/job-requests-tab.tsx`, `components/portal/contractor-review-dialog.tsx`,
    `store/contractorReviewsSlice.ts`, `components/portal/estimate-v2/project-panels.tsx`.

- **Site visits: "Schedule follow-up visit" blocked while a visit is still open** — client bug report.
  - The button is disabled while any visit is scheduled / rescheduled / in progress, with an amber note
    ("Visit #2 is still scheduled. Complete, cancel or reschedule it…") and an "Open Visit #N" link.
    Same rule is enforced by the API (409), see backend log.
  - Files: `components/portal/estimate-v2/site-visits-panel.tsx`.

- **Estimate page Job tab: Crew showed "Nobody assigned" though a technician was assigned** — client.
  - Crew names only came from the team list (`usePortalCrew().employeeLabel`), which returns "" when the
    person isn't in it / it hasn't loaded, and a job made without a copied technician had no crew at all.
  - Now falls back to the name saved on the job (`job.assignedTo`), then to the technician assigned on
    the estimate (passed in as `estimateTechnician` from the workspace's `technicianLabel`).
  - Files: `components/portal/estimate-v2/project-panels.tsx`, `components/portal/estimate-v2/new-estimate-workspace-view.tsx`.

- **Estimate page: status banner on every tab, no duplicate badge, richer Job tab** — client.
  - The accepted / converted banner now heads every tab (was Summary + Preview only) and reads
    "Converted to job JOB-… · accepted by <customer> · <date>" (the separate "Customer:" line is folded in;
    Company line kept). The sidebar status badge is hidden once accepted / converted (the banner shows it).
  - Job tab redesigned: header (job number, status, title, **Open job**), 5-step tracker (Booked → Scheduled
    → In progress → Completed → Invoiced; "cancelled" note), facts grid (Scheduled, Due, Crew technicians +
    contractors, Job value incl. approved change orders, Invoice link, Job site), an amber "N change requests
    waiting for your review" bar with **Review** (opens Change requests), then Stages and Latest activity.
  - Files: `components/portal/estimate-v2/project-panels.tsx`, `new-estimate-workspace-view.tsx`

- **Estimate page: estimate number, latest status, Job + Change requests sections** — client: the page showed
  the work-request number (Est-1677) while the list shows EST-248, still said "Accepted" after it became a job,
  and the technician's change-order request wasn't visible from the estimate.
  - Menu header shows the estimate's number (same as All estimates), the work-request number only when
    there's no estimate yet.
  - Status badge and card subtitle show the latest status incl. **Converted to job · JOB-…** (was hidden);
    the approval banner reads "Converted to job JOB-… · accepted by the customer".
  - Production: **Job** (was "Progress", meta = job number) with job status, progress, stages, latest
    activity and **Open job**; **Change requests** (when the job has any, meta "N new" while pending) with the
    same table as the job's Requests tab (approve / reject / create the change order; live via the socket);
    Change orders stays as before. New `jobRequests` + `reloadJob` in `useProjectData`.
  - Files: `components/portal/estimate-v2/project-panels.tsx`, `project-lifecycle-nav.tsx`,
    `new-estimate-workspace-view.tsx`

- **Per-role sessions: "/" and all public pages are the customer site** — client: opening `localhost:3000` in
  a new tab went to `/contractor/dashboard`, because public pages used the last-used session (a contractor
  signed in elsewhere) and the route guard then sent that contractor to their portal. Now the URL alone
  decides: `/technical/*` technician, `/contractor/*` contractor, `/pro/*` + Pro marketing / sign-up
  (`/for-pros*`, `/for-providers`) provider, estimate share links (`/e/…`, `/<uuid>`) keep the tab's own
  session, and everything else (`/`, `/account`, `/login`, `/register`, services, profiles, blog, quote…)
  uses the **customer** session only. A Pro / Technician / Contractor in another tab never takes over the
  customer site. Verified: page sweep with a Pro + Technician signed in (16 pages, all correct: e.g. `/`,
  `/services`, `/login` stay put, `/account/dashboard` → `/login`, `/technical/jobs` stays, `/contractor/jobs`
  → contractor login); multi-tab test 17/17; unit test all pass. · `lib/session-scope.ts`

- **Fix: Pro portal render loop ("Maximum update depth exceeded") when the business has no office hours** —
  client saw a blank "Rendering…" Pro dashboard in a new tab. `usePortalSettings` built a new
  `sourceHours` array on every render when the session had no working hours, and its effect copied it into
  state each time → endless re-render. `sourceHours` is now memoized. (Opening `/` while signed in as a Pro
  still goes to `/pro/dashboard` — the existing route-guard rule, unchanged.)
  · `components/portal/use-portal-settings.ts`

- **Per-role sessions: a Technician / Contractor / Customer / Pro in one tab no longer replaces another tab's
  session** — client: multi-role session isolation on the live site, additive and production-safe.
  - Cause: all portals shared one localStorage key (`persist:userData`). Signing in as another role in any
    tab overwrote every tab's session on its next reload / token refresh; signing out anywhere signed every
    tab out.
  - Now one saved session per role: `persist:userData:provider | :technician | :contractor | :customer`,
    chosen by URL — `/pro/*` Pro, `/technical/*` Technician, `/contractor/*` Contractor, `/account/*` +
    `/login`, `/register`, `/verify-otp`, forgot / reset → Customer. Public pages use the role this tab
    already uses (sessionStorage holds only the role name), else the last used session.
  - Writes go to the slot of the role inside the session (login, token refresh, profile update). Sign-out
    clears only that role's slot. Unknown roles (e.g. admin) use the shared key exactly as before.
  - Zero regression: `persist:userData` is still written ("last used") and read as a fallback; a session
    saved before this change is copied into its slot on first use, so live users are not signed out.
  - Security unchanged: slots hold the same AES-encrypted redux-persist value (`encryptData`,
    `NEXT_PUBLIC_ENCRYPTION_KEY`); auth state is still the encrypted Redux + redux-persist store; no token
    in sessionStorage; no API / backend change.
  - Cross-role URLs: a portal whose own session is missing shows its own login (e.g. a Technician URL in a
    tab where only a Pro is signed in → technician login, not the Pro dashboard). Gates and the route guard
    wait while a tab's session is being swapped (`useSessionSwitchPending`) instead of redirecting with the
    old one; `switchSession` swaps auth in one step and drops the previous user's cached lists / GETs.
  - Kill switch: build with `NEXT_PUBLIC_SCOPED_SESSIONS=off` → the single shared key, as before.
  - Verified: Chrome multi-tab test (same browser storage, mocked API, fake encrypted sessions) — 14 checks
    pass (legacy Pro session still works, technician login in tab B keeps Pro in tab A after reload, customer
    URL asks for customer login, new tabs open the right portal without re-login, technician sign-out keeps
    the Pro signed in); unit test of the storage adapter — 26 checks pass; estimate page regression run clean.
  - Files: `lib/session-scope.ts` (new), `components/auth/use-session-switch-pending.ts` (new),
    `store/index.ts`, `store/authSlice.ts`, `store/redux-provider.tsx`, `components/api/apiFuntions.ts`,
    `components/portal/portal-gate.tsx`, `components/technician/technician-gate.tsx`,
    `components/contractor/contractor-gate.tsx`, `components/account/customer-gate.tsx`,
    `components/auth/auth-route-guard.tsx`

- **Wrong-portal login: clear message + button to the right sign-in page** — client: a technician on the
  contractor login got a vague error. The API now says which account type it is and where to sign in (see the
  backend log); new `showLoginErrorToast` (`lib/login-portal-hint.ts`) shows that message for 10 s with a
  "Go to technician / contractor / Pro / customer sign-in" button when it names a sign-in path. Used by the
  contractor, technician and Pro / customer login forms. · `lib/login-portal-hint.ts`,
  `components/contractor/views/contractor-login-view.tsx`, `components/technician/views/technician-login-view.tsx`,
  `components/auth/auth-form.tsx`

- **Activity shows the time, not only the date** — client: activity entries only had the date. New
  `formatDateTime` in `lib/format.ts` ("November 11, 2026 · 10:42 AM"; a date-only value still shows just the
  date). Used in: estimate Activity tab, customer updates in the change-requests rail, Progress → Latest
  activity (job), customer detail History and Timeline, dashboard Recent activity. The job file activity feed
  already showed the time. · `lib/format.ts`, `components/portal/estimate-v2/new-estimate-workspace-view.tsx`,
  `project-panels.tsx`, `components/portal/views/customer-detail-view.tsx`, `dashboard-view.tsx`

- **Estimate card header: Print in More, no New estimate button** — client: the extra buttons pushed the
  actions under the title; New estimate belongs only in the app sidebar (Estimate → Create estimate). Print /
  PDF is now the first item in the More menu (same disabled rules); the New estimate button and More item and
  the top-bar New estimate button were removed. The actions sit on the right of the title again.
  · `components/portal/estimate-v2/new-estimate-workspace-view.tsx`

- **Searchable pickers look like the app Select (global)** — client: the technician / contractor / team
  dropdowns looked different from Visit type. `PaginatedEntitySelect` menu now matches `SelectContent` /
  `SelectItem`: 4px gap under the field (no longer glued to it), ring + shadow, padded list (`p-1`), rounded rows
  (`py-1.5 pl-2 pr-8`), `bg-accent` hover / selected, check mark on the chosen option; the "+ Add…" row uses
  the same row shape in primary text (no grey band). Behaviour, paging and search unchanged. Applies everywhere
  the picker is used (estimate crew, site visits, jobs, schedule dialogs…).
  · `components/portal/paginated-entity-select.tsx`

- **Preview & send: "Not now" on the template prompt opens the send dialog with no API calls** — client: after
  "Not now" the page created the estimate (POST `…/opportunities/:id/estimates`) and reloaded the opportunity
  and schedule before the dialog opened, which was slow. "Not now" itself never called the API; the calls came
  from `openSendDialog` creating the draft when the estimate didn't exist yet. Now the dialog opens immediately
  with a preview built from the sheet ("Send estimate for approval"); the draft is created by `prepareForSend`
  (no reload) only when **Send for approval** is clicked. Old code kept commented. Saving the template still
  calls the template API as before. · `components/portal/estimate-v2/new-estimate-workspace-view.tsx`

- **Site visits: time is typed in, not picked from a dropdown** — client: no 15-minute slot list. `DateTimeField`
  now pairs the date input with a native time input (any minute; keeps a draft while a segment is half-typed).
  Value is still the local `YYYY-MM-DDTHH:mm` string, sent as `scheduledAt` ISO as before, so no payload or
  backend change (the API takes any time). Used by the visit card, Schedule follow-up visit and Reschedule.
  · `components/ui/date-time-field.tsx`

- **Estimate page: Invoices tab is a table like the Invoices page** — client: the invoice document view wasn't
  wanted. The tab now shows Invoiced / Paid / Balance due tiles and the same `PortalDataTable` +
  `invoiceBoardColumns` as `/pro/dashboard/invoices` (invoice no., job no., issued, status, due, days overdue,
  customer, address, totals…, row opens the invoice; View / Record a payment / Open job). Rows: the estimate's
  invoice plus the job's change-order invoices (fetched with `getInvoice`). The `InvoicePrintDocument` view and
  the separate change-order table were removed. · `components/portal/estimate-v2/project-panels.tsx`

- **All estimates: table inside a bordered card** — client: Estimate templates has its search + table inside a
  bordered white card, All estimates didn't. Wrapped the estimates `PortalDataTable` in the same card
  (`rounded-2xl border border-[#94a3b8] bg-white p-4`). · `components/portal/estimate-v2/new-estimate-list-view.tsx`

- **Estimate page: Parts & Labour = real line items + summary; invoice document; detailed Work request;
  Create estimate in the menu** — client: the new Parts & Labour table "changed everything", the invoice tab
  wasn't good, Work request needed more detail, and there was no create option in the app menu. Front end only.
  - **Parts & Labour** now shows the estimate's own **Line items** card (same `SectionedLineItemsEditor`) and
    the **Estimate summary** card, nothing else (header, scope, approval, crew, visits, notes hidden). It is
    the same mounted sheet as Summary, so edits and auto-save are shared. The custom read-only table
    (`PartsLabourPanel`) and the `totals` prop were removed.
  - **Invoices**: the stat row plus the real invoice document (`InvoicePrintDocument`, the invoice page's print
    layout, shown on screen with `block`): letterhead, bill to, service address, items by section, totals,
    balance due, payment history. "Open invoice" in the header. Change-order invoices table kept.
  - **Work request**: status badge, title, "What the customer needs" box, a bordered facts grid (request no.,
    received, customer + phone/email, source, service address + View on map), Open lead / Customer profile,
    customer answers as a table, customer photos & files, internal notes (not shown to the customer).
  - App sidebar: **Estimate → Create estimate** (`/pro/dashboard/new-estimate/new`). The shell now marks only
    the most specific child active, so "All estimates" doesn't light up on that page.
  - Files: `components/portal/estimate-v2/new-estimate-workspace-view.tsx`, `project-panels.tsx`,
    `components/portal/portal-shell.tsx`, `lib/data/portal-nav.ts`.

- **Estimate page: Summary back on top, totals under Parts & Labour, Summary-style card borders, visible New
  estimate** — client correction of the pass below; front end only.
  - Menu: **Summary** is the first item again, **Parts & Labour** right under it; Budget stays last in Production.
  - Parts & Labour: under the line-items table, a **Summary** box (subtotal, discount, tax %, total) with the
    live numbers from the Summary sheet (new optional `totals` prop on `ProjectPanel`).
  - Borders: panel cards (Work request, Progress, Invoices…), side cards (Activity, Preparation) and the
    approval banner use the Summary card's outline `#94a3b8` (was `slate-300`).
  - **+ New estimate** is now a visible button in the estimate card header (next to Print / PDF), and still
    in the More menu.
  - Files: `components/portal/estimate-v2/project-lifecycle-nav.tsx`, `project-panels.tsx`,
    `new-estimate-workspace-view.tsx`.

- **Estimate page: menu reorder, Parts & Labour, invoice table, clearer borders, New estimate** — client
  UI pass; front end only, no API, data or workflow changes (convert to job, invoicing, sending unchanged).
  - Menu: new **Parts & Labour** item at the top (read-only table of the line items by section: type, qty,
    unit, rate, amount, optional tag; Labour / Parts / Equipment / Optional totals; "Edit on Summary").
    **Estimate** is renamed **Summary** (same page, untouched). **Budget** moved to the end of Production.
  - **Invoices** tab: full invoice view — status, total / paid / balance / due, line-items table, totals
    breakdown (subtotal, discount, tax, total, paid, balance due), payments table (loaded with
    `getInvoiceWithPayments`), and change-order invoices as a table with Open links.
  - Borders: panel cards, side cards (Activity, Preparation, Work request, Progress…), stat tiles, table
    outlines / header rules / row dividers and the unselected Preparation choices now use `slate-300` /
    `slate-200` instead of the washed-out `slate-200/60`. The Summary card (`MAIN_CARD`) is unchanged.
  - Shared `PortalDataTable`: the search box and table outline use `border-slate-300` (was `border-soft`
    `#e2e8f0`), so list tables (e.g. All estimates) have a visible grid. Dark mode unchanged.
  - **New estimate**: in the estimate card's More menu, and as a header button before the estimate card
    exists (site-visit stage); both go to `/pro/dashboard/new-estimate/new`, same as the list page.
  - Panel header asides that are buttons keep their own colours (only text asides are muted).
  - Files: `components/portal/estimate-v2/project-lifecycle-nav.tsx`, `project-panels.tsx`,
    `new-estimate-workspace-view.tsx`, `components/portal/portal-data-table.tsx`.

### 2026-11-10

- **Estimate page: project menu never scrolls inside** — client: on a smaller screen the menu had its own
  scrollbar.
  - No inner scroll: the card is at least the screen height (`lg:min-h-[calc(100dvh-72px)]`) and grows with
    its items; rows, group gaps and header padding tightened.
  - Follow-up folds into one "Follow-up" row at the bottom (click to open the date / notes / Save form) on
    desktop too, so it no longer pushes the menu past the screen.
  - Measured: no scrolling element inside the menu; a sent estimate fits a 1366×620 screen.
  - Files: `estimate-v2/project-lifecycle-nav.tsx`, `new-estimate-workspace-view.tsx`.

- **Estimate page: project menu sticks properly and fills the screen** — client: while scrolling, the menu's
  top went under the header and it ended short of the bottom.
  - The rail's sticky offset never applied (`lg:top-4` / `lg:top-[61px]` computed to `top: auto`, so it just
    scrolled away). Now `lg:top-15` (60px, below the 49px header), and the card is exactly
    `lg:h-[calc(100dvh-72px)]` tall; its item list scrolls inside if it's ever taller.
  - Verified: after scrolling, the menu stays 11px under the header and ends 12px above the bottom.
  - Files: `estimate-v2/project-lifecycle-nav.tsx`, `new-estimate-workspace-view.tsx` (rail + loading skeleton).

- **Estimate page on phones: project menu is a swipeable row of tabs** — client: on mobile the menu stacked
  top to bottom and filled the screen.
  - Below `lg`, the menu is one horizontal, scrollable row of pill tabs (icon, label, count); the open tab
    scrolls into view. Desktop keeps the full-height sidebar.
  - The follow-up form folds into a "Follow-up" disclosure under the tabs on phones.
  - `min-w-0` on the rail so the row scrolls inside the screen (no sideways page scroll at 390px).
  - Files: `estimate-v2/project-lifecycle-nav.tsx`, `new-estimate-workspace-view.tsx`.

- **Estimate summary: Total is a ruled line, not a filled block** — client: the solid blue Total looked like a
  button. Now a dark rule above "Total" with the amount large in the brand blue (no fill). Files:
  `estimate-v2/new-estimate-workspace-view.tsx`.

- **Estimate summary card redesigned (CRM style)** — client asked for a pro-level summary; same data and logic.
  - Left: cost breakdown with a stacked bar (labour / material / equipment, shades of the brand blue) and
    three tiles with amount and share; Terms below.
  - Right: totals ledger (subtotal, discount input, tax) ending in a solid primary Total block, plus a line
    for optional add-ons that aren't in the total.
  - Project stages summary still sits under the header when the estimate has stages.
  - Files: `estimate-v2/new-estimate-workspace-view.tsx`.

- **Estimate page: cleaner menu top, full-length Activity** — client: the menu's top looked shadowed with a
  missing border; Activity had a fixed-height inner scroll.
  - Menu: header tint removed, clear card border (`slate-300`), the active accent bar that stuck out past
    the card edge removed (active item keeps its filled icon and tint).
  - Activity tab lists every entry on the page (no max-height scroll, no Show more / less).
  - Files: `estimate-v2/project-lifecycle-nav.tsx`, `new-estimate-workspace-view.tsx`.

- **Send estimate: working company confirmation checkbox** — client: the "I have read pages 1 and 2…"
  box did nothing on the pro side. That box is the customer's consent (works on their signing page), so
  instead the company side gets its own:
  - Under Company authorization: "I confirm this estimate is accurate and authorize sending it to
    {customer} for {total}" — must be ticked (with the signature) before Send; otherwise it scrolls to it and
    explains. It gates sending only; nothing new is stored.
  - The customer's box shows "The customer ticks this box when they sign." in the pro preview
    (`customerBoxNote`; hidden in print).
  - Files: `components/portal/send-approval-dialog.tsx`, `components/estimate/estimate-pdf.tsx`.

- **Estimate page: Estimate summary and Notes & updates are their own cards; loading skeleton matches the
  layout** — client: they were inside the line-items card; the skeleton still showed the removed
  "Work / Estimate" header.
  - Summary (with Terms) and Notes & updates moved out of the estimate card into separate cards below it
    (same content and logic; shown when the sheet is).
  - Loading state: headerless, a full-height menu card with item placeholders, the estimate card and a
    summary card.
  - Files: `estimate-v2/new-estimate-workspace-view.tsx`.

- **Estimate page: full-height project menu, no shadow, follow-up back in the sidebar** — client: the white
  menu card stopped halfway down; no shadow; Follow-up wasn't a page before.
  - The menu card fills the screen height below the header (`lg:min-h-[calc(100dvh-5.75rem)]`), shadows removed.
  - Follow-up is no longer a tab: a compact date + notes + Save form is pinned to the bottom of the menu
    (new `footer` slot on `ProjectLifecycleNav`), shown while the estimate is sent and not accepted.
  - Files: `estimate-v2/project-lifecycle-nav.tsx`, `new-estimate-workspace-view.tsx`.

- **Estimate page: map on the Customer tab, Print only where the document is, restyled project menu; header
  record tabs removed** — client feedback.
  - Customer tab ends with the route map (business → job site), the same `RouteLocationMapInner` as the
    "View on map" dialog, loaded lazily.
  - Print / PDF sits on the Estimate card and the Preview card only; the floating toolbar no longer shows on
    other tabs (it stays on the Estimate tab before an estimate exists).
  - Project menu restyle: tinted header, icon tiles, accent bar + filled icon for the active item, count pills.
  - Portal header: the recently-opened records tab bar (Dashboard · REQ-… · JOB-…) is off everywhere
    (`SHOW_RECORD_TABS = false` in `portal-shell.tsx`; code kept).
  - Files: `estimate-v2/project-panels.tsx`, `project-lifecycle-nav.tsx`, `new-estimate-workspace-view.tsx`,
    `components/portal/portal-shell.tsx`.

- **Estimate page: real Schedule calendar, sidebar lists only sections with data, Customer tab, no dialogs,
  panels in the page's card style** — client: Schedule wasn't the project's schedule; empty tabs (Invoices,
  Change orders…) shouldn't show; Work request / Preparation should be in the page, not a modal; bring back a
  Customer tab instead of the identity card; the panels didn't match the app's UI.
  - **Schedule** is the company calendar (`EventCalendar`, same as Schedules) with only this project's rows
    (lead, estimate and job). Drag to move (`updateSchedule`), click to reschedule / assign (`AssignEventDialog`).
    New `listRecordSchedule(recordId)` reads the API's own rows for one record (no company-wide merges).
  - **Dynamic sidebar** (`projectNavGroups`): Preview / Budget only with line items, Selections only with
    optional items, Progress only with a job, Change orders / Schedule / Invoices / Project files only when
    they have entries (with counts); empty groups disappear. A hidden section falls back to the estimate.
  - `useProjectData` loads the job, the customer's request photos and the calendar rows once per project.
  - **Customer tab** (name, email, phone, property + map, Customer profile) and **Work request** (with the
    quote answers) render in the centre; Preparation too. The Work request / Preparation dialog is removed.
  - The identity card is gone: number, title and status head the menu; customer and address are the Customer tab.
  - Panels use the estimate page's own card (`RAIL_CARD` surface) and uppercase section labels.
  - Files: `components/portal/estimate-v2/project-panels.tsx`, `project-lifecycle-nav.tsx`,
    `new-estimate-workspace-view.tsx`, `lib/api/crm-client.ts`.

- **Estimate page: every sidebar section renders in the page; details in dialogs; approval status** — client: the
  sidebar still sent people to other pages, and details cluttered the centre.
  - **No page changes.** Each project menu item renders in the centre (`project-panels.tsx`):
    - **Preview** shows the customer document inline (from `buildPrintJob`, split out of `printEstimate`).
    - **Selections** lists optional items by "Option for", with included vs optional totals and "Include in total".
    - **Budget** shows price, cost, profit and margin per section from the line items (internal only), plus
      approved change orders.
    - **Progress** shows the job status steps, stages and latest activity.
    - **Change orders** and **Schedule** (start, due and stage dates) come from the job.
    - **Invoices** shows the linked invoice (total, paid, balance, due) and change-order invoices.
    - **Project files** is a labelled grid; see below.
    - The job loads only when a production panel opens (`getJob`). Panels that need it say so until it exists.
  - **Centre clean-up.** "Customer & property" is gone; the sidebar title card already shows the customer, address
    and map. Work request and Preparation open as dialogs. Preparation still shows inline as the first step when
    nothing is chosen yet.
  - **Accepted / converted.** No send action anywhere: the card row was already accept-aware, and Preview shows
    "Review and send" only before acceptance. `ApprovalStatus` sits on top of the estimate and in Preview: who
    signed for the customer and the company, when, and that signed estimates are locked.
  - **Project files.** Each file is labelled by source: Uploaded by customer (the original request's photos, loaded
    when the tab opens), Added by company (Existing information and estimate attachments), Site visit, and Job. It
    is a compact 2–4 column grid with thumbnails, PDFs as icons, and each file opening in a new tab.
  - Checked in Chrome with an accepted estimate, job, change order and files:
    - Every menu item rendered with the URL unchanged, and no send button was visible.
    - The approval strip shows both signatures.
    - Budget: $990 price, $500 cost, $150 profit.
    - Files: customer 1, company 2, job 1.
    - Work request opened as a dialog.
    - `tsc` and eslint are clean.
  · `components/portal/estimate-v2/project-panels.tsx` (new), `project-lifecycle-nav.tsx`,
  `new-estimate-workspace-view.tsx`

- **Estimate page: no "Work / Estimate" header; Print moves into the estimate card** — client: the header card was
  still there. `PortalPage` takes `headerless` (the title stays as an sr-only `<h1>`).
  - The estimate number, title, status, customer and address (with View on map) are now a compact card at the
    top of the project sidebar, with the back arrow.
  - The header buttons moved into the estimate card: **Print / PDF** sits next to Save draft / Preview & send /
    More. Assign or change contractor and technician, and In-person presentation, are in More.
  - The header's "Save changes ▾" is dropped; it duplicated Save draft and Preview & send.
  - With no estimate card on screen (site-visit path, or a Details panel open), the crew buttons and Print show
    in a small toolbar above the centre. The print document renders at page level.
  - Checked in Chrome: no eyebrow on the page, Print in the card and enabled, More lists the crew and in-person
    options. `tsc` and eslint are clean · `components/portal/portal-page.tsx`,
  `components/portal/estimate-v2/new-estimate-workspace-view.tsx`

- **Estimate page: details move into the sidebar, centre is the sheet; Work tabs desktop-hidden everywhere** —
  client: the first pass still cluttered the page.
  - **Work tabs** (`Leads | Messages | Estimate | Jobs…`) are now `lg:hidden` on every Work page, not just the
    estimate. The main sidebar has the same links, and phones and tablets keep the bar · `portal-shell.tsx`
  - **Left rail is only the project menu:** 232px and sticky. Its new **Details** group holds Customer & property,
    Work request and Preparation, plus Follow-up and Activity when they apply. These cards are no longer stacked
    on the page.
  - **Centre:** each Details tab opens its card there, with "Back to estimate". Picking a preparation option
    returns to the sheet. The estimate column stays mounted (hidden) under a panel, so drafts, auto-save and
    dialogs keep running. The page opens on Preparation only when nothing is chosen and no estimate exists yet.
    The change-request notice moved to the top of the centre.
  - Checked in Chrome: no Work tabs on desktop (estimate and Jobs) and still there at 390px. Nav 232px, centre
    about 1,090px at 1600. Each tab hides the sheet and shows its card; Back restores the sheet and its inputs.
    `tsc` and eslint are clean.
  · `components/portal/estimate-v2/new-estimate-workspace-view.tsx`,
  `components/portal/estimate-v2/project-lifecycle-nav.tsx`, `components/portal/portal-shell.tsx`

- **Estimate page, Bolster-style: project menu, spreadsheet line items, optional add-ons, Review and send** —
  client asked for a cleaner estimate detail view. Leads → Estimates → Jobs → Invoices is unchanged. The user
  approved adding optional item fields; the backend change is additive (see the backend log).
  - **Top Work tabs** are hidden on desktop on the estimate detail page only (`/pro/dashboard/new-estimate/:id`).
    Phones keep them · `portal-shell.tsx`
  - **Project menu** (`ProjectLifecycleNav`, top of the left rail):
    - Pre-production: Estimate scrolls to the sheet, Preview opens the existing preview & send, Selections scrolls
      to the line items and shows the optional count.
    - Production (Budget, Progress, Change orders, Schedule, Invoices) is locked with a reason until the job
      exists, then opens the job's tabs (`?tab=materials`, `?tab=change-orders`), the schedule, and the invoice.
    - Project: Project files (Existing information, or the job's attachments) and Project details.
  - **Spreadsheet line items** (`LineItemsEditor` with the opt-in `spreadsheet` prop; jobs and invoices unchanged):
    - Cost and Profit % columns. Profit sets the price. Editing cost or price keeps the price and recalculates
      profit, which is safe while typing digit by digit.
    - An Optional switch with an "Option for…" field. Optional lines are tinted, in italics, and left out of the
      line, section and estimate totals (`jobCostMix`, `groupLinesBySection`).
    - Unit (each / ft / sq ft / hr) is now sent to the API; before, it was dropped on save.
  - **Fields end to end:** `unitCost`, `profitPercent`, `optional` and `optionGroup` on `JobCostLine` and
    `EstimateItem` (`lib/estimate-line-extras.ts`). They go through the mapper and the API payload, the sheet
    change signature (so edits auto-save), and the estimate items builder. `linesToJobItems` and
    `linesToInvoiceItems` drop optional lines.
  - **Customer copy:** snapshots use `optionExtras` (optional flag and group only), so cost and profit never
    reach the customer. The customer document lists included work as before, then a dashed "Optional add-ons"
    table marked "Not included in the total" · `estimate-pdf.tsx`, `customer-estimate.tsx`, `use-estimate-share.ts`
  - **Header:** "Save changes" plus a menu with Review and send (the existing preview → company signature →
    email flow), In-person presentation (confirm, then open the customer's signing link in a new tab on this
    device), and Print / PDF. E-signatures already existed and are unchanged.
  - Checked in Chrome with a sample estimate:
    - The menu locks Production; the columns appear.
    - Cost 60 on an $85 line gives 41.7%, and 50% gives $90.
    - The optional toggle drops the total; the auto-save PUT carries unit, cost, profit, optional and group.
    - The preview shows the add-ons box with no cost; the phone width keeps the tabs with no overflow.
  · `components/portal/estimate-v2/project-lifecycle-nav.tsx` (new), `lib/estimate-line-extras.ts` (new),
  `components/portal/line-items-editor.tsx`, `components/portal/estimate-v2/sectioned-line-items-editor.tsx`,
  `components/portal/estimate-v2/new-estimate-workspace-view.tsx`, `components/portal/estimate-v2/line-sections.ts`,
  `components/portal/use-job-costing.ts`, `components/portal/work-builders.ts`, `components/portal/use-estimate-share.ts`,
  `components/estimate/estimate-pdf.tsx`, `components/estimate/customer-estimate.tsx`, `lib/api/crm-client.ts`,
  `lib/api/crm-mappers.ts`, `lib/types/index.ts`, `components/portal/portal-shell.tsx`

- **Pipeline: new lead lands on the board instantly** — client: after "+ Create new → New lead", stay on the
  Pipeline and add the lead from the create response, with no navigation and no full reload.
  - `CreateLeadDialog` takes an optional `onCreated`; when it's set, the dialog hands back the saved lead (with the
    picked customer's name) instead of opening its page. The dashboard and Leads tab still navigate.
  - `CreateNewMenu` turns the response into a "New leads" card (`leadCard`) and dispatches the new
    `pipelineCardAdded`. It reuses `settle`, so the card goes on top with group and column totals updated. It's
    skipped while a search is shown.
  - `pipelineCardAdded` also sets `quietUntil` (3s). `usePipelineBoard` ignores `PIPELINE_INVALIDATE` until then,
    because the server's "something changed" echo for our own save would otherwise reload every column.
  - Checked in Chrome: POST sent, dialog closed, URL unchanged, Leads 5→6, REQ-2001 under "Added by you", 0 extra
    board loads.
  · `components/portal/create-work-dialogs.tsx`, `components/portal/pipeline/create-new-menu.tsx`,
  `store/pipelineSlice.ts`, `components/portal/pipeline/use-pipeline-board.ts`

- **Create lead form: proper dropdowns** — client: the Window field opened the browser's unstyled list, and Service
  should be picked from the services the business offers. Window now uses the app's `Select` (popper, inside the
  dialog). Service is a searchable list of the business's own sub-services (Business Profile → Services), labelled
  by category. If none are listed yet, it falls back to the text box with a hint. That list now comes from a shared
  `useOfferedServiceOptions` hook, also used by the team-member `ExpertisePicker`. Checked in Chrome: options listed,
  a pick fills the field · `components/portal/create-work-dialogs.tsx`, `components/portal/expertise-picker.tsx`

- **Pipeline: fewer colours** — client: the board looked too busy and colourful. The refresh button and the
  lead colour key are commented out (the board already updates itself live). Column underlines, group boxes, the
  drop highlight and the "Move to" dots are now neutral grey. Removed the lead cards' coloured left edge, the 24-hour
  pulsing dot and the section dots. Source badges (Web / AI call / Manual) are plain grey. Status pills and the amber
  "can't book yet" warning are unchanged. The sample-board test passes again · `components/portal/pipeline/pipeline-board.tsx`

- **Pipeline UI, Bolster-style** — client asked for a "+ Create new" menu, a "⋯" menu on cards, and clearer lead and
  estimate sub-stages. Frontend only; the routes, schemas and move rules are unchanged.
  - **"+ Create new"** next to search: a chooser (New lead / New estimate / Schedule a job) that opens the existing
    flows: `CreateLeadDialog`, the estimate wizard (`/pro/dashboard/new-estimate/new`), and `CreateJobDialog`.
  - **"⋯" on every card**: Open, plus "Move to" any group that takes the card. It runs the same `dropCard` rules as
    dragging: the blocker toast for unfinished estimates, flows that open a page, and the booking dialog for Booked.
    Lock, calendar and arrow icons show which of those applies.
  - **Leads** split into "Incoming · web & calls" and "Added by you", using the lead's `source`. Each card has a
    coloured left edge (sky for incoming, slate for added by you) and a badge (Web / Message / AI call / From RS /
    Manual / Walk-in). Incoming leads from the last 24 hours get a live dot, and lead cards show the received date.
  - **Sent estimates** split into "Waiting on customer" and "Accepted · ready to book".
  - Column headers have a coloured underline and bold totals; group borders take the column colour. A key for the
    lead colours sits on the left of the toolbar.
  - The split is display only: group counts and paging still come from the server. Lead sections hide when the API
    doesn't send `source`. The card is now a draggable `div` holding the link and the menu button side by side, since
    a button inside a link is invalid.
  - Verified in Chrome against a sample board: chooser, job dialog, blocked move (no request sent), booking dialog,
    a menu move (PATCH sent), keyboard drag, and 390px with no overflow. `tsc` and eslint are clean.
  · `components/portal/pipeline/pipeline-board.tsx`, `components/portal/pipeline/create-new-menu.tsx` (new),
  `lib/api/pipeline-client.ts`, `components/portal/views/pipeline-view.tsx`

### 2026-11-05

- **/home-v3 customer reviews: whole cards only** — client: a neighbouring card stuck out, half cut and faded.
  Removed the edge fade and the track overhang, so the carousel is exactly the content width: 3 cards on
  desktop, 2 on tablet, and 1 full-width card on phones (was 85% with the next one peeking). Arrows, dots,
  and swipe unchanged · `components/home-concepts/reviews-carousel.tsx`, `app/globals.css`

- **Blog SEO, end to end** — admin create and edit dialogs get one optional SEO section (custom slug with
  URL preview, meta title, meta description, focus keywords); empty fields fall back to the title and
  summary, and the create dialog no longer overwrites saved SEO with the title and summary on every save.
  Metadata now renders in `<head>` for browsers too: `htmlLimitedBots: /.*/` turns off Next's streaming of
  metadata into `<body>` **site-wide**. `admin/src/pages/blog-editor.jsx` has no route and is unused ·
  `next.config.ts`, `admin/src/components/shared/blog-seo-fields.jsx` (new), `admin/src/lib/blog-seo.js` (new),
  `admin/src/pages/blog-posts.jsx`, `admin/src/pages/blog-detail.jsx`

- **/home-v3: outer frames removed from two sections** — client request. "Hire With Confidence" and
  the "Your project, step by step" timeline now sit directly on the page background: outer border,
  shadow, card background, and the timeline's soft layer are gone, and the content lines up with the
  section heading. Steps, icons, inner cards, and the line under the timeline header are unchanged ·
  `components/home-concepts/hire-with-confidence-section.tsx`,
  `components/home-concepts/peace-of-mind-timeline.tsx`

### 2026-11-04

- **/home-v3 header: brand slogan** — client request. "Find the Right Pro. Get the Job Done." sits under
  "Request Service" in the header (small, muted, tight spacing) on /home-v3 only; other pages keep the
  plain logo. New optional `tagline` prop on `Logo` · `components/layout/logo.tsx`,
  `components/layout/site-header.tsx`

- **/home-v3: "Hire With Confidence" trust section + logos on pro cards** — client request. New
  section between the featured pros and the AI designer: eyebrow "Built for your peace of mind",
  heading, intro, and four point cards (Know Who You're Hiring, Clear Written Estimates, Customer
  Reviews, Your Project, Organized). Featured pro cards on home-v3 now show the company logo (the
  pro's uploaded image, initials when there is none or it fails to load) beside the full name, with
  location and category on the line below — opt-in `showLogo` on `ProviderCard`, so the card on other
  pages is unchanged · `components/home-concepts/hire-with-confidence-section.tsx` (new),
  `components/shared/provider-card.tsx`, `components/home/featured-providers-section.tsx`,
  `app/(marketing)/home-v3/page.tsx`

- **AI designer: slider back on the landing page, "after only" moved into the tool** — client
  clarified: the after-only view was meant for the customer's own result after they log in and try
  the designer, not the landing page. /home-v3 shows the before/after slider again (`afterOnly` no
  longer passed); the wizard result on /ai-kitchen-bath-designer now shows only the redesigned image
  (slider commented out). Footer "Chat With Us" renamed "Contact With Us" (still goes to /contact) ·
  `app/(marketing)/home-v3/page.tsx`, `components/ai-redesigner/redesigner-wizard.tsx`,
  `components/layout/site-footer.tsx`

- **/for-pros-v1 Timesheets tab: third column** — client: fill the empty space beside the phone and
  cards. Wide stages (`@2xl`) add a "Sessions today" timeline for Tate (clocked in, started JOB-983,
  break, clocked out — each appears as the day plays, with a "Not clocked in yet" line before the
  shift) and a "Pay period" card (hours, overtime, to pay, pay date) that counts up with the phone;
  same height as the phone · `components/pro-v1/pro-dashboard-mocks.tsx`

- **/for-pros-v1 new tabs fill the stage like Dashboard** — client: the 10 new tab visuals were one card
  in empty space. Each now uses the Dashboard layout (new `BoardLayout` / `StatRow` / `Panel` helpers):
  four stat tiles (two on phones), the animated main card filling the left, and two side cards on
  the right (e.g. Contractors: subcontractor list + assignments; Vendors: vendor terms + recent POs;
  Tracking: crew now + arrivals; Messages: chat with composer + conversation list + technicians;
  Service areas: ZIP chips + cities). Same per-tab animations; stats count up with them. Initials
  capped at two letters · `components/pro-v1/pro-dashboard-mocks.tsx`

- **/for-pros-v1 feature tabs: 10 more sidebar options** — client: show the sidebar items that were
  missing. New tabs, each with its own animated visual and copy that matches the real page: Contractors
  (compliance checklist ticks off, then assigned to a job), Vendors (purchase order fills in, Draft →
  Sent → Received), Employee tracking (tech drives the route, geofence pulse on arrival), Reminders
  (due reminder rings, queue gets done), Messages (chat types itself out), Tasks (checklist
  strike-through with a progress bar), Fixed service orders (New → Accepted → Scheduled → Completed with
  a click on Accept), Business Profile (public profile builds up piece by piece), Portfolio (photo grid
  spotlight), Service areas (city pins drop in, ZIP codes fill the list). Tabs now follow the sidebar
  order (24 in all); Subscription and Utilities left out as account settings, not selling points ·
  `components/pro-v1/pro-dashboard-mocks.tsx`, `components/pro-v1/pro-feature-tabs.tsx`, `app/globals.css`

- **/for-pros-v1 Customers & Timesheets tabs: aligned and balanced** — client: awkward white space.
  Customers: list and detail share one height, so the profile card lines up with the list top and
  "Recent activity" with its bottom; the activity card gets times (Today / Yesterday / Mon), a
  "<name>'s file" label, matching padding, and now shows on phones too. Timesheets: phone and cards
  share one height (tops and bottoms line up); the phone's empty middle shows the current job
  ("On the clock · JOB-983 · Furnace cleaning"); both cards use the same padding ·
  `components/pro-v1/pro-dashboard-mocks.tsx`

- **/home-v3: reviews manual again, softer timeline header line** — client feedback. Customer
  reviews no longer auto-scroll: a manual snap carousel with the arrows beside the heading and dots
  below (edge fade and fade-up on first view kept; marquee CSS removed). The line under the
  "Your project, step by step" header is now a faint slate hairline ·
  `components/home-concepts/reviews-carousel.tsx`, `components/home-concepts/customer-reviews-section.tsx`,
  `components/home-concepts/peace-of-mind-timeline.tsx`, `app/globals.css`

- **/home-v3 steps timeline copy** — client asked for clearer text. Intro no longer names a
  competitor ("Find a local pro, compare written estimates, and follow the work through to payment…");
  card header reads "Your project, step by step" · "Example: water heater replacement · Aurora, IL"
  with an "All in one place" badge (was "Your project file" / "One record") ·
  `components/home-concepts/peace-of-mind-timeline.tsx`

- **/home-v3 customer reviews: continuous loop** — client: smooth, nonstop right-to-left scrolling
  instead of stepping. The card row now glides in an endless loop (list drawn twice, CSS
  `rs-review-x`, ~46 px/s), pauses on hover / focus, fades out at the left and right edges, and
  fades up on first view; reduced motion stands still and scrolls by hand. Arrows removed (the row
  moves itself); hover accent line removed · `components/home-concepts/reviews-carousel.tsx`,
  `components/home-concepts/customer-reviews-section.tsx`, `app/globals.css`

- **/home-v3 customer reviews: polish on the compact layout** — client: the plain version looked
  too basic. Cards get a quote-mark chip, rounded-2xl corners, a soft blue shadow, a hover lift with
  a blue accent line, and gradient initials avatars with a green verified check by the name; round
  arrows fill blue on hover; faint blue glow in the background. Spacing stays tight ·
  `components/home-concepts/customer-reviews-section.tsx`, `components/home-concepts/reviews-carousel.tsx`

- **/home-v3 customer reviews: tighter and plainer** — client feedback: too much space above and
  below, wanted a basic look. Tight section spacing (as the steps timeline), left-aligned heading on
  one line with the arrows beside it (dots row removed; phones swipe), and simple cards: smaller
  radius and text, light border, small shadow, plain verified label, initials avatar ·
  `components/home-concepts/customer-reviews-section.tsx`, `components/home-concepts/reviews-carousel.tsx`

- **/home-v3 customer reviews: light theme** — client feedback, better contrast. Section is now
  light (slate-50) with white cards (subtle border, soft shadow), dark headings and text, and
  primary-blue accents; carousel arrows and dots restyled to match. Layout and carousel unchanged;
  dark mode uses the site tokens · `components/home-concepts/customer-reviews-section.tsx`,
  `components/home-concepts/reviews-carousel.tsx`

- **/home-v3: steps timeline restored, reviews moved down** — client feedback: the reviews had taken
  the timeline's slot. "You stay in control at every step" is back right after Browse services;
  Customer reviews now sits after the AI designer, before the FAQ · `app/(marketing)/home-v3/page.tsx`

- **Pipeline: unfinished estimates can't be booked** — client rule. An estimate card without
  line items, not yet sent, or never built shows an amber hint ("Add line items to book it",
  full reason on hover); while it is dragged, the Scheduled jobs groups show a dashed amber
  outline and the reason, and dropping there leaves it in place with a warning and an "Open
  estimate" button. The server enforces the same rule; other moves unchanged ·
  `components/portal/pipeline/pipeline-board.tsx`, `lib/api/pipeline-client.ts`

- **/home-v3 customer reviews simplified** — client feedback: less crowded. Removed the 4.9
  rating / star-breakdown box, the subtitle paragraph and the trust points; the heading is now
  centered over a snap carousel (3 cards per view on desktop, 2 on tablet, 1 on mobile) with
  arrows and dots, replacing the scrolling columns. Larger, roomier glass cards. Unused marquee
  CSS removed · `components/home-concepts/customer-reviews-section.tsx`,
  `components/home-concepts/reviews-carousel.tsx` (new), `app/globals.css`

- **/for-pros-v1 feature tabs: fuller mockups, new Jobs board, live fixed services** — client
  feedback. Dashboard shows 5 important actions; Pipeline columns get a third card with amounts,
  a live count, and a column total; Customers adds a per-customer "Recent activity" card and a
  longer search list with a total; Timesheets adds a "Crew today" card; Leads shows 5 rows with
  stages; Jobs replaces the map/van with a "Today's jobs" card list and a stage-tracker card;
  Schedules event blocks now use the portal calendar's event-card look (accent bar, time tag);
  Payments adds a month summary card. Fixed services cards now load live public fixed services
  (`public/fixed-services`: name, category, price/unit, first uploaded photo) once per page,
  one per category first, falling back to the sample cards if the request fails. Estimate
  untouched (its brief was cut off) · `components/pro-v1/pro-dashboard-mocks.tsx`

- **/home-v3: AI designer shows only the "after" image** — client feedback. The before/after
  drag slider is replaced on home-v3 by the redesigned image alone, with an "AI redesign · style"
  label instead of "Drag to compare". New opt-in `afterOnly` prop on `RedesignerSection`
  (showcase variant), so /home-v1 keeps its slider and the copy/steps are untouched ·
  `components/ai-redesigner/redesigner-section.tsx`, `app/(marketing)/home-v3/page.tsx`

- **/home-v3: customer reviews section replaces the "Peace of mind" timeline** — client spec.
  `PeaceOfMindTimeline` is commented out (file kept). New dark split section right after Browse
  Services: heading, rating summary (average and 5→1 breakdown computed from the reviews shown),
  three trust points, and a "Find a reviewed pro" link on the left; glass review cards (stars,
  verified badge, service, quote, avatar initials) on the right that scroll in slow vertical
  columns from `lg` (one column, two from `xl`; paused on hover, static with reduced motion) and
  become a swipeable row below `lg`. There is no public review feed yet, so the eight reviews are
  labelled samples, in line with /about and /terms; swap in live reviews from completed jobs when
  available · `components/home-concepts/customer-reviews-section.tsx`,
  `app/(marketing)/home-v3/page.tsx`, `app/globals.css` (`rs-review-*`)

- **/home-v3: "Peace of mind" steps redesigned as a timeline card, in the old "next step" spot** —
  client spec. "Your home problem has a next step" is commented out; the seven steps now sit right
  after Browse Services as one "project file" card (numbered icons on a connecting line, title, and
  a status chip with the step's sub-text), horizontal at `xl` and a vertical timeline below. The
  pinned scrolling list is no longer used, so the AI designer now follows Featured Pros on its own
  (`peace-of-mind-list.tsx` kept, unused) · `components/home-concepts/peace-of-mind-timeline.tsx`
  (new), `app/(marketing)/home-v3/page.tsx`.

### 2026-11-03

- **/home-v3: Proof of Control, testimonial strip, and "Ready to solve it?" commented out** — client
  feedback. Hidden on this page only, by commenting out their imports and JSX so they're easy to
  bring back; the components are unchanged · `app/(marketing)/home-v3/page.tsx`.
- **/for-pros-v1 tabs: faster switching, fuller visuals** — client spec. Switching: only the visual
  and copy swap (0.2s fade, was 0.7s on the whole panel), the highlight slides in 0.3s, loops start
  after 0.25s, and animated numbers write straight to the DOM instead of re-rendering per frame;
  background blur removed. Dashboard is now stats, important actions, quick actions, and
  notifications. Employees is an org chart (owner, office, field) with role, pay, and technician
  login. Estimate is wider with status, customer, property, validity, line types, tax, and a
  signature. Fixed services is a price-tagged grid. Payments keeps the card and balance and adds
  Credit card, ACH, Check, and Cash rows. Customers and Invoices gained side panels; the stage
  background is a soft tint with a dot grid. Apple Pay and per-role permission toggles were left
  out because the product has neither · `components/pro-v1/pro-dashboard-mocks.tsx`,
  `components/pro-v1/pro-feature-tabs.tsx`, `app/globals.css`.
- **/for-pros-v1 tabs: new tab style, a different visual and motion per tab** — client feedback
  with a reference: tabs were too heavy, and every panel looked the same. Tabs are now plain text
  with one highlight (white, soft glow, spinning primary-color border) that slides to the active
  tab. The panel is a soft gradient with the visual on the left and copy on a white card. Visuals:
  Dashboard bento with count-ups and a ring, Pipeline card carry, Customers card deck, Employees
  network, Timesheets phone timer, Leads flowing from sources, Estimate paper with a drawn
  signature, Jobs van on a route, Schedules drag with a ripple, Invoices printing receipt with a
  PAID stamp, Payments flipping card and ring, Fixed services marquee, Reports self-drawing chart
  with a phone. All sample data; reduced motion is respected ·
  `components/pro-v1/pro-dashboard-mocks.tsx`, `components/pro-v1/pro-feature-tabs.tsx`,
  `app/globals.css`.
- **/for-pros-v1 tabs: animated working mock-ups instead of scrolling screenshots** — client spec.
  Each of the 14 tabs now plays a short loop of its screen, in portal style with sample data:
  Pipeline drags a card across stages, Schedules drags a job onto a technician, Estimate and
  Invoices build line items and recalculate totals, and AI Receptionist reuses the approved call
  widget. Tabs advance after one pass of the loop. Scroll animation removed;
  `dash-*.webp` captures are no longer used but kept in `public/marketing/pro/` ·
  `components/pro-v1/pro-dashboard-mocks.tsx` (new), `components/pro-v1/pro-feature-tabs.tsx`,
  `components/pro-v1/pro-ai-receptionist.tsx` (`CALL_LOOP_MS`), `components/pro/pro-screenshot.tsx`,
  `app/globals.css`.
- **/for-pros-v1 tabs now use the pro dashboard's own options and real captures** — client: tabs
  must match the sidebar and show our screens, not mock-ups or Workiz's feature names. Fourteen
  sidebar options (in sidebar order), each with a new capture from the live pro portal that scrolls
  slowly like a recording; tabs auto-advance while on screen until one is clicked. Removes Service
  Plans, QuickBooks, and the mock-ups. Captures hide the portal sidebar and header, and customer,
  business, and staff details were swapped for sample data in the browser before capture, because
  the account holds personal details; nothing in the account changed. Messages left out: opening a
  conversation could mark it read · `components/pro-v1/pro-feature-tabs.tsx`,
  `components/pro/pro-screenshot.tsx` (`animated`, default off), `app/globals.css`
  (`rs-shot-move`), `public/marketing/pro/dash-*.webp` (new).
- **/for-pros-v1: feature tabs replace the sections above the "Get started" band** — client spec
  with Workiz references. The portal showcase, AI receptionist, technician, contractor, and team
  sections are off the page (components kept); the hero is now followed by ten pill tabs over one
  panel of copy beside a small mock-up. Workiz's "Genius" names became AI Answering, Business Phone,
  and Marketing. Service Plans and QuickBooks show "Coming soon" because the product has neither.
  Automations copy covers reminders and signed scope → job only, since there are no automated
  customer SMS flows. Business Phone and Marketing use real captures; the AI tab reuses the call
  widget, now exported as `ReceptionistCallCard` · `components/pro-v1/pro-feature-tabs.tsx` (new),
  `components/pro-v1/pro-ai-receptionist.tsx`, `app/(marketing)/for-pros-v1/page.tsx`.
- **/home-v3: "Ready to solve it?" directly above the FAQ; step sub-text on two lines** — client
  request. Proof of Control and the testimonial strip now come before the banner, and the spacer
  above the banner is gone as it no longer follows the AI designer. Proof of Control pins with the
  list so the screen stays filled if the AI designer is off. Step sub-text is narrowed to wrap to
  about 2 even lines · `app/(marketing)/home-v3/page.tsx`,
  `components/home-concepts/peace-of-mind-list.tsx`.

- **/home-v3: Peace of mind list now the 7 steps, no gap while pinned** — client: blank space showed
  below the section while it was pinned, and the list should be the 7 steps, not 10 rows. Dropped
  the 3 assurance rows (`ASSURANCES` private again). The AI designer and "Ready to solve it?" now
  pin with the list, so they fill the screen below it and everything moves up together at the last
  row · `components/home-concepts/peace-of-mind-list.tsx`, `app/(marketing)/home-v3/page.tsx`,
  `components/home-v1/assurance-split.tsx`.

- **/home-v3: Peace of mind section pins while its list scrolls** — client: only the list should
  move until every row has been seen, then the page continues. The wheel listener let the page
  drift, so it was replaced: the section is sticky under the header inside a taller track and page
  scroll drives the list 1:1, for wheel, trackpad, keyboard and touch. Windows too short to fit
  the section fall back to the list's own scroll · `components/home-concepts/peace-of-mind-list.tsx`.

- **/home-v3: Peace of mind list scrolls from anywhere in the section** — client: the wheel should
  move the list with the cursor on the left or right, not only over the list. Non-passive wheel
  listener on the section with eased scrolling; applies only while the list is fully on screen, and
  the page takes over at either end · `components/home-concepts/peace-of-mind-list.tsx`.

- **/home-v3: 7-step section replaced by a scrolling "Peace of mind" list** — client: remove the
  horizontal steps, use v1's "You stay in control at every step", 4 items visible, inner scroll
  with no scrollbar, tighter rows and lighter lines. v1 has only 3 points, so (agreed) the list is
  those 3 then the 7 steps as text rows, 01–10. Native scrolling, so the page continues at the end
  of the list; the visible height is measured to fit exactly 4 rows; a fade hints at more.
  `/home-v1` keeps its own section · new `components/home-concepts/peace-of-mind-list.tsx`,
  `app/(marketing)/home-v3/page.tsx`, `components/home-v1/assurance-split.tsx` (exports
  `ASSURANCES`).

- **/home-v3: space above "Ready to solve it?"** — client: the two dark sections touched, so added
  a gap between the AI designer and the band · `app/(marketing)/home-v3/page.tsx`.

- **/home-v3: testimonial strip moved, v1 AI designer added** — client: Proof of Control and the
  testimonial/stats strip both belong under "Ready to solve it?", so the strip moved there too.
  The AI designer is back, using v1's dark full-width version (not v3's light card), before
  "Ready to solve it?" · `app/(marketing)/home-v3/page.tsx`.

- **/home-v3: removed the "Start with a quote request" band** — client asked to take it out after
  seeing it. "Ready to solve it?" now follows How it works directly. `/home-v1` still shows the
  band · `app/(marketing)/home-v3/page.tsx`.

- **/home-v3 restructure** — client layout request, this page only. Removed the RS AI, on-site
  verified (geofence) and kitchen/bathroom redesigner sections. Featured Pros now follows "Your
  home problem has a next step", with v1's "Built for homeowners" heading and 8 cards (two rows
  of four on desktop). Proof of Control moved directly under "Ready to solve it?". v1's dark blue
  band takes the redesigner's slot, using v1's copy since the client gave none. `/` and `/home-v1`
  are unchanged: the new look is behind `variant="homeowners"`, and the band was only extracted
  as `QuoteBand` · `app/(marketing)/home-v3/page.tsx`,
  `components/home/featured-providers-section.tsx`, `components/home-v1/assurance-split.tsx`.

### 2026-11-02

- **/for-pros-v1 AI receptionist: grey by default, brand blue when active (no green)** — client:
  waveform is grey between lines and blue while someone speaks (caller a lighter blue); done
  steps, check pulse, progress track, "Done/Confirmed" labels, avatar ping and the booked footer
  now use primary blue instead of emerald. Only the small "online" dot in the section badge stays
  green · `components/pro-v1/pro-ai-receptionist.tsx`, `app/globals.css` (`rs-check-pulse` blue).
- **/for-pros-v1 AI receptionist widget made compact, new pattern** — client: the glass widget
  was too tall. Now one short card: caller header (live status, Daniel Reyes, details, timer),
  a slim waveform with the spoken line under it, a horizontal 4-step call log (spinner → pulsing
  green check, track fills green; "Visit booked" Waiting → Confirming… → Confirmed) and a one-line
  status footer that ends on "Added to your Schedule". Bar timings rounded to integers / 2 dp so
  server and client styles match (likely source of the dev "1 issue" hydration warning) ·
  `components/pro-v1/pro-ai-receptionist.tsx`.
- **/for-pros-v1 AI receptionist rebuilt as a frosted-glass "live call" widget** — client spec: glass
  panel over soft animated brand glows; large mirrored voice waveform on top (blue for the AI, green
  for the caller, idle shimmer between lines, live call timer); "Live call active · Daniel Reyes"
  with phone / area / job and the typing transcript; a call-log rail whose steps go queued →
  spinning ring → pulsing green check (rail fills green), "Visit booked" going Waiting → Confirming
  → Confirmed, then an "Added to your Schedule" strip. "Get your AI number" / "See plans" moved
  under the widget. New `rs-wave-idle`, `rs-check-pulse`, `rs-glow` keyframes (reduced-motion
  safe) · `components/pro-v1/pro-ai-receptionist.tsx`, `app/globals.css`.
- **/for-pros-v1 technician + contractor previews in the pro brand blue** — client request: the
  technician mock (was indigo/violet) and the contractor mock + sign-in card (was slate/teal) now use
  brand blue #003F7D for the sidebar, buttons, accents and tints (fixed hex, so dark mode doesn't
  shift them); only the small green "live" dot stays · `components/pro-v1/pro-field-portals.tsx`.
- **/for-pros-v1 quote + "Open your account" CTA moved mid-page, full width** — client request:
  it now sits between the team / field portals and the Pipeline as an edge-to-edge brand band
  (no rounded card, content in the page container). `ProClose` got a `band` option (default off,
  so /for-pros keeps the rounded card at the bottom) · `components/pro/pro-close.tsx`,
  `app/(marketing)/for-pros-v1/page.tsx`.
- **/for-pros-v1 closing section restored** — the client wants the original closing CTA (customer
  quote + "Open your account today", Create your account / Log in) back, so the compact banner
  (`pro-close-v1.tsx`) was removed and the shared `ProClose` is used again ·
  `app/(marketing)/for-pros-v1/page.tsx`.
- **/for-pros-v1 final layout pass** — new compact closing CTA: one full-width brand banner in the
  page container (heading + assurances left, Start free / Log in right) instead of the tall shared
  quote block. Tighter page rhythm (`.pros-v1 .section-space` 3rem / 4rem); process rail gets a
  `compact` option (smaller gaps, brand-blue trade icons) used only here, its extra wrapper padding
  removed; FAQ wrapper padding removed; tighter technician / contractor feature rows. Brand blue for
  pricing checkmarks and the AI caller avatar; green kept only for live / done status ·
  `components/pro-v1/pro-close-v1.tsx` (new), `components/pro/pro-product.tsx` (`compact` prop,
  default off so /for-pros is unchanged), `components/pro-v1/pro-field-portals.tsx`,
  `pro-pricing-v1.tsx`, `pro-ai-receptionist.tsx`, `app/(marketing)/for-pros-v1/page.tsx`,
  `app/globals.css`.
- **/for-pros-v1 client review refinements** —
  Contractor: preview first (left on desktop, first on smaller screens), copy accents in the brand
  blue (badge, icons, button). Technician: the tilted sign-in card + dashboard replaced by one
  clean technician dashboard in the same light browser frame as the real captures (dark sidebar,
  live JOB-333 timer, greeting, clocked-in bar, stats, schedule, pay); brand-blue accents in the
  copy. Pricing: four separate cards with soft borders and shadows, the popular plan outlined in
  blue. Spacing: page-only tighter rhythm (`.pros-v1 .section-space` 3.5rem / 4.5rem), smaller
  process-rail and FAQ padding, tighter inner gaps in the showcase, pipeline, team, and pricing ·
  `components/pro-v1/pro-field-portals.tsx`, `pro-pricing-v1.tsx`, `pro-showcase.tsx`,
  `pro-pipeline-section.tsx`, `pro-office-sections.tsx`, `app/(marketing)/for-pros-v1/page.tsx`,
  `app/globals.css`.
- **/for-pros-v1 AI receptionist: live call log with status badges** — steps read "Caller
  identified", "Job captured", "Address verified", "Visit booked", each with a Queued → Working →
  Done badge, a spinner then a check, and its detail sliding in; taller waveform and roomier
  padding · `components/pro-v1/pro-ai-receptionist.tsx`.
- **/for-pros-v1 AI receptionist: compact live-call card** — first try (big voice orb + week
  calendar) was too tall and loose, so it's now a split section: copy with three checkpoints +
  CTAs, and one compact card — caller with a pulse ring and live timer, a slim waveform (blue AI /
  green caller), the spoken line typing out, an "AI actions" checklist that ticks off (caller,
  job, area, visit booked), and an "Added to your Schedule" toast that slides in. Loops only on
  screen; reduced motion shows the booked state · `components/pro-v1/pro-ai-receptionist.tsx`.
- **Backend got its own project log** — `request-service-backend/PROJECT_LOG.md` (backend
  overview, modules, conventions, backend changes); this log points to it for backend details.
- **Project log moved into the webapp** — now `request_service_webapp/PROJECT_LOG.md` (was the
  repo root); still covers backend, webapp, and admin · `PROJECT_LOG.md`, root `CLAUDE.md`.
- **Project log added; removed unused Markdown** — removed `request_service_webapp/AGENTS.md`,
  `CLAUDE.md`, `README.md`, `SCHEDULE_README.md` (`AGENTS.md` is re-created by `next dev`).
  This file is now the single project record · `PROJECT_LOG.md`.
- **/for-pros-v1 final hierarchy** — Hero → CRM portal showcase → AI receptionist → Technician /
  Contractor / Team (timesheets, live tracking) → Pipeline + workflow → Pricing → FAQ → final CTA.
  Strict white / soft-grey alternation, shared section spacing everywhere (shared "tight" sections
  padded on this page only), "Also in the portal" removed from this page ·
  `app/(marketing)/for-pros-v1/page.tsx`, `components/pro-v1/*`.
- **Dark mode fix for light tints, app-wide** — pale rows / pills / note boxes with washed-out
  text in dark mode (customer Orders change-order rows, technician, contractor, pro). One
  generated stylesheet turns them into soft translucent tints with readable text ·
  `app/dark-tints.css`, `app/globals.css`; `data-light` on landing-page mock-ups.
- **/for-pros-v1 compact sections** — AI receptionist and Employees/Timesheets/Tracking rebuilt
  smaller: heading row, 2×2 feature cards, one compact preview ·
  `components/pro-v1/pro-ai-receptionist.tsx`, `components/pro-v1/pro-office-sections.tsx`.
- **Customer payment receipt is email-only** — the customer no longer gets a bell item / badge
  for their own payment · `request-service-backend/src/modules/users/service.js`.
- **Invoice & payment notifications + pro sidebar badges** — Pro gets an in-app "Invoice sent"
  confirmation and an Invoices badge; when a customer pays, the Pro gets bell + Payments badge +
  email, and the customer gets an email receipt. New `invoices` / `payments` notification sections
  (fixed-service order payments stay under Orders) · backend `notification/sections.js`,
  `notification/validation.js`, `crm/invoices/service.js`, `users/service.js`,
  `crm/chat/service.js`, `websocket/index.js`; webapp `components/portal/portal-shell.tsx`,
  `use-portal-inbox.ts`, `portal-inbox-counts-store.ts`, `lib/api/notifications-client.ts`.
- **Customers never see draft invoices** — "View invoice" showed for a draft and opened "Invoice
  not found"; an "invoiced" job also read as Settled. Now the link appears only once the invoice
  is sent, and the job reads Completed until then (orders list + detail) ·
  `request-service-backend/src/modules/order/service.js`.
- **Customer order header buttons** — kept on one row on wide screens ·
  `components/account/customer-order-detail-view.tsx`, `customer-change-order-detail-view.tsx`.
- **Technician: Mark complete with photo proof** — new `POST /api/technician/jobs/:id/completion`
  (photos required, notes optional, running timer clocked out). Goes to the office as
  `pending_pro_approval`; approving marks the job completed. Banner shows waiting / re-work /
  approved. Office approve and re-work notifications for technicians fixed ·
  backend `technician/service.js`, `technician/routes.js`, `crm/contractor-requests/service.js`;
  webapp `components/technician/tech-job-completion.tsx`, technician job detail view,
  `lib/api/technician-client.ts`, `lib/api/contractor-portal-client.ts`, `ApiRoutesFile.ts`.
- **Technician clock-in locked after completion** — locked while the office reviews, locked for
  good once approved, open again after a rejection (enforced in the API and the UI).
- **Technician check-in activity** — per job: first check-in, last check-out, sessions, total
  worked, and a session table; sits under Job information.
- **Technician jobs list opens on "All"** — completed jobs stay visible ·
  `components/technician/views/technician-jobs-view.tsx`.
- **Schedule job status badges** — Scheduled / In progress / Completed / Late / Cancelled / On
  hold on job cards (technician schedule) · `components/portal/event-calendar.tsx`,
  `lib/data/portal.ts`, `components/technician/views/technician-schedule-view.tsx`.
- **/for-pros-v1 new sections** — Technician portal, Contractor portal (matches the real portal,
  pro navy → later light), Pipeline (auto-moving card through the five real columns),
  Employees/Timesheets/Tracking; tabbed team section replaced; light, minimal restyle (no dark
  bands, grid lines or glow blobs) · `components/pro-v1/pro-field-portals.tsx`,
  `pro-pipeline-section.tsx`, `pro-office-sections.tsx`.
- **RS AI Assistant hidden on all /for-pros pages** — it is for customers only ·
  `components/layout/marketing-shell.tsx`.
- **/for-pros-v1 polish** — AI receptionist redesigned; pricing shows AI voice minutes, AI
  business number, crew logins, subcontractor portal from live plan data. "Multi-location" not
  added (not a product or plan feature) · `components/pro-v1/pro-pricing-v1.tsx`,
  `lib/constants/subscription-plans.ts`.
- **Pro Pipeline (Kanban)** — own page `/pro/dashboard/pipeline` (sidebar under Dashboard):
  Leads → Estimates → Scheduled jobs (Booked) → Jobs in progress → Invoices, drag & drop
  (`@hello-pangea/dnd`, dragged card portaled to body), booking dialog with date/time, PATCH APIs
  using the existing estimate-v2 / schedule / job / invoice services and notifications, socket.io
  sync, 10 cards per column with "See more", server-side search (customer, EST-/JOB- numbers,
  status), estimates match the Estimates tab · backend `modules/crm/pipeline/*`,
  `utils/pipelineRealtime.js`; webapp `store/pipelineSlice.ts`, `components/portal/pipeline/*`,
  `lib/api/pipeline-client.ts`, `components/portal/views/pipeline-view.tsx`.
