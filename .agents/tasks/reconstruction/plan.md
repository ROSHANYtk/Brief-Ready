# Implementation Plan — BriefReady2 reconstruction (67 empty files)

Base: git HEAD `eb9491e` ("Snapshot before reconstruction"). Everything is diffable; commit in the
batches below. Plain JavaScript/JSX only, no type annotations. Run `npm run lint` before each commit.

## Ground truth discovered during exploration

- 67 zeroed files confirmed (list in `empty-files.txt`). Additionally zero bytes but NOT in the list:
  **`jsconfig.json`** — the `@/` alias is broken until it is rewritten. It is an 8th "hidden" empty file.
- Surviving routes import `@/lib/risk` (7 importers) but the surviving file is `src/lib/risks.js`;
  and `@/lib/questionLibrary` (1 importer: `questions.jsx`) but the file is `src/lib/questionsLibrary.js`.
  Fix: `git mv src/lib/risks.js src/lib/risk.js` and `git mv src/lib/questionsLibrary.js src/lib/questionLibrary.js`
  (0 import edits needed; importers already use the singular names).
- Three route files were auto-recreated as "Hello" stubs by the base44 plugin: `src/routes/login.jsx`,
  `src/routes/mfa.jsx`, `src/routes/forget-password.jsx`. `forget-password.jsx` must be **renamed to
  `forgot-password.jsx`** (LoginPage links to `/forgot-password`; AGENTS.md's five-route table).
- **templatex decision**: `src/routes/_authed/templatex.jsx` is a scaffold stub. Evidence: `admin.jsx`
  renders a card linking to `/templates` ("Client templates"), `guide.jsx` links `/templates`, admin
  StatTile counts templates, and the surviving libs/components (`lib/templates.js`,
  `components/templates/TemplateCard.jsx`, empty `components/templates/TemplateEditor.jsx`) exist for it.
  Decision: `git mv templatex.jsx templates.jsx`, write the real admin-gated `/templates` page.
- `src/routes/__root.jsx` is also a plugin-recreated stub (no HeadContent/Scripts/Base44Scripts) → rewrite per AGENTS.md.
- `src/components/auth/ConsentPage.jsx` survives but no route serves it, `@mcp-ui/client` is in
  package.json, and AGENTS.md requires `src/routes/oauth/consent.jsx` for an app with an MCP server → create it.
- `_authed.jsx` (auth gate) is correct as written (plain `<Outlet />` — every child page renders its own
  `AppShell` chrome). Do not change it.
- The ui kit: only `button, command, dialog, input, input-otp, label, popover, toast, toggle, use-toast`
  are imported by surviving code (auth pages), but all 41 empty ui files must be rebuilt as standard
  shadcn/ui JS ports (Radix + cva + tailwind-merge, "new-york" style per `components.json`).
- `three` 0.171 is a dependency and `src/components/hero/rising-tile.css` (surviving, full) targets
  `.rising-tile`, `canvas.gl`, `.hero-top/.hero-bottom`, `.eyebrow`, `.specs`, `.hero-title`, `.cta` →
  `tileScene.js` is a three.js scene mounted on `canvas.gl`; `RisingTileHero.jsx` builds that DOM.
- `AuroraBackground.jsx` is imported by no surviving file → it belongs inside the empty `AppShell.jsx`.
  `toast` from `sonner` is called in 8 surviving files but nothing mounts a Toaster → `__root.jsx`
  must render Sonner's `<Toaster />` (dep `sonner` 2.x, dark theme).
- The Base44 SDK is fully present in `node_modules/@base44/sdk` (v0.8.65): `createClient`,
  `createClientFromRequest(request)` (reads `Base44-App-Id`, `Authorization`, `Base44-Api-Url`,
  `Base44-Functions-Version`, `Base44-State`, `X-Data-Env` headers), `base44.auth` (me, setToken,
  loginWithProvider, logout, register, verifyOtp, resendOtp, resetPasswordRequest, resetPassword,
  inviteUser, hasToken), `base44.entities.<Entity>` and `base44.mcp.*`. The User type has `role: string`
  (plus `_app_role`), `email`, `full_name` — `roles.js` keys admin off `role === "admin"` (also accept
  an `admin`/`is_admin` custom field; recorded as a design judgment).
- Env: no `.env` file; `@base44/vite-plugin` reads `VITE_BASE44_APP_ID` / `VITE_BASE44_APP_BASE_URL` /
  `VITE_BASE44_BACKEND_URL` and proxies `/api/apps` + `/api/app-logs` when `VITE_BASE44_APP_BASE_URL`
  is set (`base44 dev` provides these). `app-params.js` must tolerate all of them being absent.
- **Underdetermined contract (recorded)**: the platform MFA REST endpoints (session.verify,
  sendSignInCode, setupAuthenticator, sendPhoneCode, confirmPhone/Authenticator, status,
  sendProofCode, removeMethod, forgetDevices) are not documented in the SDK or the public docs. They
  are reconstructed as a thin client over `/api/apps/{appId}/auth/mfa/*` following the one endpoint
  that IS pinned by the intact `authMfa.js` (`mfa/handoff`). The /mfa page must load (200) — full MFA
  round-trips are unverifiable offline and are accepted as best-inference.

## Contract sources per file

| File (empty → write) | Contract source |
| --- | --- |
| `src/server.js` | AGENTS.md spec + `src/start.js` (imports `startInstance`); TanStack Start worker: `export default { fetch: (request, env, ctx) => startInstance.fetch(request, env, ctx) }` — verify against `@tanstack/react-start`'s `createStart` return shape in node_modules before committing |
| `src/lib/error-capture.server.js` | consumed by intact `src/lib/error-capture.js`: exports `recordFunctionError(error, serverFnMeta)`, `recordRequestError(request, error)`, `recordErrorResponse(request, result)`; Base44-managed version-marker comment; posts to platform `/api/app-logs/...`, never throws |
| `src/lib/auth-middleware.js` | `src/start.js` (imports `authMiddleware`, `base44RequestMiddleware`), `server-fns.js` (imports `requireUser`, uses `context.getBase44()`, `.asServiceRole.integrations.Core.InvokeLLM`), SDK `createClientFromRequest` (read in node_modules) |
| `src/lib/app-params.js` | `base44Client.js` (destructures `{appId, token, functionsVersion, appBaseUrl}`), `authMfa.js` (`getAppParams().appId`), `RegisterPage.jsx` (`{appId}`), vite plugin env names |
| `src/lib/AuthContext.jsx` | `AuthGate.jsx` (imports `authQuery`, uses `ensureQueryData`, expects `{user, error}` with `error.type === "user_not_registered"`), `SiteHeader/guide/UserNotRegistered` (`useAuth()`: user, logout), AGENTS.md (isAuthenticated, isLoadingAuth, authError, refresh, navigateToLogin) |
| `src/lib/authReturnTo.js` | `parts.jsx` (`returnToSearch(returnTo)` → search object), 5 pages + MfaParts (`safeReturnTo()` → string; accepts `?returnTo=` and platform `?from_url=`, same-origin only, default `/`) |
| `src/lib/authMfaFlow.js` | `parts.jsx` GoogleButton, `MfaFlow.jsx`, `MfaPage.jsx`, `MfaManage/MfaMethodSetup` (session methods listed above), `authMfa.js` (intact, same endpoint style) |
| `src/lib/roles.js` | `SiteHeader` (`isAdmin(user)`), `admin/clients/risk-reports/settings/guide` (`beforeLoad: requireAdmin` — reads authQuery via queryClient, redirects non-admins to `/dashboard`), SDK User.role |
| `src/jsconfig.json` | `components.json` aliases (`@/components`, `@/lib`, …) → `{ compilerOptions: { baseUrl: ".", paths: { "@/*": ["./src/*"] } } }` |
| `src/routes/__root.jsx` | AGENTS.md: `<html>`, HeadContent, `<body data-react-root>` + `<Base44Scripts />` (from `base44:document`) immediately before `<Scripts />`, AuthProvider, Sonner `<Toaster />`, head with Inter Tight + JetBrains Mono font links, title/description |
| `src/routes/login.jsx`, `mfa.jsx`, `forgot-password.jsx` (rename) | AGENTS.md five-route table; `register.jsx`/`reset-password.jsx` are the intact pattern to copy (ssr:false, head, component) |
| `src/routes/oauth/consent.jsx` | AGENTS.md MCP-consent section (ssr:false, ConsentPage), login route shape |
| `src/routes/_authed/templates.jsx` (rename from templatex) | `admin.jsx` card + `guide.jsx` link (route `/templates`), `lib/templates.js` (emptyTemplate/listTemplates/saveTemplate/removeTemplate), `TemplateCard`/`TemplateEditor` props, `clients.jsx` page as the structural pattern (admin-gated, AppShell, grid, editor above list) |
| 41 ui files + `use-mobile`/`use-size` hooks | standard shadcn/ui "new-york" JS ports; surviving `card/command/dropdown-menu/popover/switch/tabs/toast/toaster/toggle/toggle-group/tooltip` are the exact style reference; `use-responsive-image.jsx` shows `useSize(ref) → {width, height}` |
| `src/components/shell/AppShell.jsx` | used by 7 pages: default export, props `{eyebrow, title, description, actions, children}`; renders AuroraBackground, sticky SiteHeader-style top bar? — no: pages render it as full page wrapper, so it renders `<AuroraBackground />`, a header block with eyebrow/title/description/actions, a sticky secondary nav (Dashboard, Questions, Guide, + Admin for admins, mirroring SiteHeader's nav sets and `useAuth`), `<main class="mx-auto max-w-6xl px-5 py-8">{children}</main>`, and Sonner toast support (Toaster mounted in __root) |
| `dashboard/StatTile.jsx` | `admin.jsx`: `{label, value, hint, color?}` |
| `dashboard/DashboardStats.jsx` | `dashboard.jsx`: `{stats}` — the `summarize()` shape (total, avg, counts, levels, questions, missing, confirmed, signs) — tiles + level bars |
| `guide/GuideSteps.jsx` | `guide.jsx`: no props; 3-4 numbered steps (paste → verify → approve → send questions), glass card, matches HowItWorks tone |
| `hero/RisingTileHero.jsx` + `hero/tileScene.js` | `rising-tile.css` (DOM classes above), `three` dep: `tileScene.js` exports `createTileScene(canvas)` returning `{dispose}` — a subtle rising grid of glowing tiles (three.js PlaneGeometry instancing or similar, primary-orange accents, respects reduced motion); hero copy: eyebrow "BriefReady", tagline, status line, 3 specs (Verified quotes / Rules-based risk / Editable brief), big two-line title "Vague briefs," / "verified scope.", CTA linking `#intake` |
| `questions/QuestionCard.jsx` | `questions.jsx`: `{item}` where item = `{category, text, why}` — card with text, why, copy button |
| `reports/RiskOverview.jsx` | `risk-reports.jsx`: `{stats}` — headline avg score, distribution numbers, top warning signs |
| `reports/WarningSigns.jsx` | `{signs}` — list of `{label, count, points}` sorted by count with bars |
| `settings/AccentPicker.jsx` / `ExportFormatPicker.jsx` | `settings.jsx`: `{value, onChange}`; options from `lib/prefs.js` ACCENTS / EXPORT_FORMATS |
| `clients/ClientEditor.jsx` | `clients.jsx`: `{initial, onSave, onCancel}`; fields per `emptyClient()` (name, company, email, preferred_contact via CONTACT_METHODS, preferences) |
| `templates/TemplateEditor.jsx` | new templates page: `{initial, onSave, onCancel}`; fields per `emptyTemplate()` (name, project_type via ProjectTypePicker, note, prompts as editable list) |
| `workspace/BriefSection.jsx` | `BriefEditor.jsx`: default export `{title, children}` — glass section with mono uppercase label |
| `workspace/FindingsView.jsx` | `briefs.$briefId.index.jsx`: `{brief, updateBrief, briefId}` — summary card, RequirementCard grid (selected/onSelect/onUpdate wired to updateBrief requirements), EvidenceMessage (source message pane), RiskRadar (`computeRisk`), and "Generate brief" flow calling `generateProjectBrief` from server-fns then `updateBrief({brief, deliverables, questions, status:"review"})` |
| `workspace/StatusPill.jsx` | `RequirementCard.jsx`: `{status}` — confirmed/unclear/missing pill matching guide's tone classes (success/warn/danger) |

## Batches (each commits; see FEAT files for step detail)

1. **FEAT-001 Foundation** — jsconfig, `git mv` risk/questionLibrary, server.js, error-capture.server.js, auth-middleware.js, app-params.js, AuthContext.jsx, authReturnTo.js, authMfaFlow.js, roles.js, __root.jsx, login/mfa/forgot-password routes, oauth/consent route. Verify: `npm run dev` boots (worker fetch export fixed), `/login`, `/register`, `/forgot-password`, `/reset-password`, `/mfa` return 200, `/` redirects to `/login` when signed out.
2. **FEAT-002 UI kit + hooks** — all 41 `src/components/ui/*` empties and `src/hooks/use-mobile.jsx`, `use-size.jsx` as shadcn JS ports matching the 11 intact ui files' style. Verify: dev still clean, `/login` renders inputs/OTP visibly, no import-resolution errors in dev output.
3. **FEAT-003 App components + templates page** — AppShell, StatTile, DashboardStats, GuideSteps, RisingTileHero, tileScene, QuestionCard, RiskOverview, WarningSigns, AccentPicker, ExportFormatPicker, ClientEditor, TemplateEditor, BriefSection, FindingsView, StatusPill, `git mv templatex.jsx templates.jsx` + real page. Verify: every _authed route renders (signed out → /login redirect), `npm run lint` clean, `git diff --stat` vs eb9491e shows only intended files.
4. **Convergence** — full route sweep (GET each URL), diff audit, design-judgment report (MFA endpoints, roles shape, AppShell nav, hero scene as the recorded unknowables).
