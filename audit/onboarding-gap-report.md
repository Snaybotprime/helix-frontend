# Onboarding Flow Gap Report

## 1. App.jsx — Login Flow

### Finding A1
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:75-79`
- What currently exists: `handleLogin(partyHint)` calls `damlApi.login(partyHint)` and immediately calls `setUser(party)`.
- What the target flow requires: Query `UserPreferences` for the logged-in party before setting app user state.
- Gap description: Login path sets user state before a preferences existence check, so first-time users are not gated pre-dashboard at login boundary.
- Confidence: Confirmed
- Severity: High

### Finding A2
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:15`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:75-79`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:124-141`
- What currently exists: Onboarding decision comes from `useRoleDetection()` state (`needsOnboarding`) after login and after user state is already eligible for dashboard route.
- What the target flow requires: Decide onboarding requirement inside login sequencing before dashboard eligibility is granted.
- Gap description: Onboarding gate is post-login and hook-driven instead of pre-user-state, which weakens strict target sequencing.
- Confidence: Confirmed
- Severity: High

### Finding A3
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:58-73`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:135-137`
- What currently exists: `vaultParamsContract` is loaded asynchronously in a `useEffect` that runs after `user` is set; `OnboardingModal` receives `vaultParamsCid={vaultParamsContract?.contractId ?? null}`.
- What the target flow requires: Onboarding submit path should have required `vaultParamsCid` available when modal is presented.
- Gap description: Modal can appear with `vaultParamsCid = null`, creating a blocking timing window.
- Confidence: Confirmed
- Severity: High

### Finding A4
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:124-141`
- What currently exists: Dashboard path is blocked only once `needsOnboarding` is true; before that, `!isInitialized || !user` and onboarding branch checks can transiently allow dashboard route.
- What the target flow requires: Dashboard must not render for first-time users until onboarding has completed.
- Gap description: There is a race window where dashboard can render before onboarding determination settles.
- Confidence: Confirmed
- Severity: High

### Finding A5 (No Gap)
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:132-141`
- What currently exists: `OnboardingModal` is conditionally rendered when `needsOnboarding` is true, and `onComplete` calls `confirmRole(role)`.
- What the target flow requires: Conditional onboarding modal render and completion callback wiring.
- Gap description: No gap found for conditional render wiring itself.
- Confidence: Confirmed
- Severity: Low

## 2. useRoleDetection.js — Hook Behaviour

### Finding H1 (No Gap)
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/hooks/useRoleDetection.js:74`
- What currently exists: `needsOnboarding` initializes to `false`.
- What the target flow requires: `needsOnboarding` should initialize to `false` and be raised only after preference check.
- Gap description: No gap found.
- Confidence: Confirmed
- Severity: Low

### Finding H2 (No Gap)
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/hooks/useRoleDetection.js:93-114`
- What currently exists: `syncPreferences()` queries `queryUserPreferences(currentParty.identifier)`; when missing, sets `needsOnboarding(true)` and returns early without auto-creation.
- What the target flow requires: No auto-create path; onboarding must drive creation.
- Gap description: No gap found.
- Confidence: Confirmed
- Severity: Low

### Finding H3
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/hooks/useRoleDetection.js:122-136`
- What currently exists: Sync is triggered by hook mount and 30s polling interval.
- What the target flow requires: Login-time sequencing should immediately resolve onboarding status before dashboard eligibility.
- Gap description: Hook sync timing is not explicitly keyed to login transition in app-level flow, which contributes to dashboard-first race.
- Confidence: Confirmed
- Severity: High

### Finding H4
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/hooks/useRoleDetection.js:138-141`
- What currently exists: `confirmRole(role)` sets `needsOnboarding(false)` and calls `syncPreferences()`, but does not use the `role` argument directly.
- What the target flow requires: On completion, selected role should deterministically drive post-onboarding state transition.
- Gap description: Callback ignores provided role value and relies on asynchronous re-sync to converge state.
- Confidence: Confirmed
- Severity: Medium

### Finding H5 (No Gap)
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/hooks/useRoleDetection.js:169`
- What currently exists: Hook return value includes `needsOnboarding` and `confirmRole`.
- What the target flow requires: These controls must be available to App.
- Gap description: No gap found.
- Confidence: Confirmed
- Severity: Low

## 3. OnboardingModal.jsx — Component Readiness

### Finding O1 (No Gap)
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/components/Onboarding/OnboardingModal.jsx:51`
- What currently exists: Calls `damlApi.exerciseCreateUserPreferences(vaultParamsCid, party, selectedRole, [])`.
- What the target flow requires: Exact call signature and empty panel list.
- Gap description: No gap found in call shape.
- Confidence: Confirmed
- Severity: Low

### Finding O2 (No Gap)
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/components/Onboarding/OnboardingModal.jsx:52`
- What currently exists: Calls `onComplete(selectedRole)` on success.
- What the target flow requires: Success callback with selected role.
- Gap description: No gap found.
- Confidence: Confirmed
- Severity: Low

### Finding O3
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/components/Onboarding/OnboardingModal.jsx:47-49`
- What currently exists: Throws explicit error when `vaultParamsCid` is missing.
- What the target flow requires: Flow should be operational when modal is shown.
- Gap description: Graceful error handling exists, but user can still be blocked by upstream async `vaultParamsCid` timing.
- Confidence: Confirmed
- Severity: Medium

### Finding O4 (No Gap)
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/components/Onboarding/OnboardingModal.jsx:43-45`
- What currently exists: Throws explicit error when current party is missing.
- What the target flow requires: Missing party should fail safely.
- Gap description: No gap found.
- Confidence: Confirmed
- Severity: Low

### Finding O5 (No Gap)
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/components/Onboarding/OnboardingModal.jsx:1-105`
- What currently exists: Component only uses local state and `damlApi`; no dependency on `useRoleDetection`.
- What the target flow requires: Self-contained component.
- Gap description: No gap found.
- Confidence: Confirmed
- Severity: Low

### Finding O6
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/components/Onboarding/OnboardingModal.jsx:16-18`; cross-evidence `/Users/zachvas/Canton/helix-mongolian-winter/daml/UserPreferences.daml:4`
- What currently exists: UI offers role value `'both'`; backend `allowedRoles` is `['borrower', 'lender', 'liquidator']`.
- What the target flow requires: Institutional/Both role selection must succeed end-to-end.
- Gap description: `'both'` path can fail contract validation, blocking onboarding for that role.
- Confidence: Confirmed
- Severity: Critical

## 4. damlApi.js — Service Layer

### Finding S1 (No Gap)
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/services/damlApi.js:312-315`
- What currently exists: `queryUserPreferences(partyId)` exists and filters by explicit `partyId`.
- What the target flow requires: Query function must accept party identifier input.
- Gap description: No gap found.
- Confidence: Confirmed
- Severity: Low

### Finding S2 (No Gap)
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/services/damlApi.js:356-362`
- What currently exists: `exerciseCreateUserPreferences(vaultParamsCid, party, role, panels)` exists and maps to `CreateUserPreferences` with `{ owner: party, role, panels }`.
- What the target flow requires: Exact wrapper availability and signature.
- Gap description: No gap found.
- Confidence: Confirmed
- Severity: Low

### Finding S3 (No Gap)
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/services/damlApi.js:83-105`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/services/damlApi.js:253`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/services/damlApi.js:257-278`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/services/damlApi.js:312-315`
- What currently exists: `damlApi.login` sets internal auth context; `query` uses internal token; `queryUserPreferences` accepts explicit party input.
- What the target flow requires: Preferences query must be callable in `handleLogin` before React user state is set.
- Gap description: No gap found in service capability for pre-`setUser` query sequencing.
- Confidence: Confirmed
- Severity: Low

## 5. Sequencing & Timing Risks

### Finding T1
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:75-79`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:124-141`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/hooks/useRoleDetection.js:122-136`
- What currently exists: User state is set immediately on login; onboarding status is discovered asynchronously by hook sync.
- What the target flow requires: Onboarding requirement determined before dashboard eligibility.
- Gap description: Common-case race where first-time users may briefly reach dashboard before onboarding gate engages.
- Confidence: Confirmed
- Severity: High

### Finding T2
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:58-73`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:135-137`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/components/Onboarding/OnboardingModal.jsx:47-49`
- What currently exists: `vaultParamsCid` for onboarding depends on async preload after user set.
- What the target flow requires: Onboarding should be actionable when presented.
- Gap description: Modal can render before required contract ID exists, producing retry/error UX.
- Confidence: Confirmed
- Severity: High

### Finding T3
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx:15`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/components/Dashboard/DashboardShell.jsx:33`, `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/components/Dashboard/LoanPanel.jsx:105`
- What currently exists: `useRoleDetection()` is instantiated independently in App, DashboardShell, and LoanPanel.
- What the target flow requires: Deterministic onboarding/role state convergence for dashboard configuration.
- Gap description: Independent polling/sync instances create non-atomic role/onboarding state updates across tree.
- Confidence: Confirmed
- Severity: Medium

### Finding T4
- File and line range: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/components/Onboarding/OnboardingModal.jsx:16-18`; cross-evidence `/Users/zachvas/Canton/helix-mongolian-winter/daml/UserPreferences.daml:4`
- What currently exists: Frontend includes institutional `'both'` option; backend role allowlist excludes it.
- What the target flow requires: Institutional onboarding path must complete successfully.
- Gap description: Cross-layer mismatch can hard-fail onboarding for institutional role selection.
- Confidence: Confirmed
- Severity: Critical

## 6. Recommended Fix Sequence

1. File: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx`  
   Change objective: Add login sequencing gate so `UserPreferences` is queried immediately after `damlApi.login` and before app `user` state is committed for dashboard eligibility.  
   Owner: Cursor  
   Estimated risk: High

2. File: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx`  
   Change objective: Move onboarding gating responsibility to app-level state that explicitly distinguishes authenticated-but-onboarding-pending from dashboard-ready.  
   Owner: Cursor  
   Estimated risk: High

3. File: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/App.jsx`  
   Change objective: Align onboarding render timing with `vaultParamsContract` readiness so onboarding submit path is available when modal appears.  
   Owner: Cursor  
   Estimated risk: Medium

4. File: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/hooks/useRoleDetection.js`  
   Change objective: Align sync trigger semantics with auth transition (not polling-only first convergence) for role/onboarding state.  
   Owner: Cursor  
   Estimated risk: Medium

5. File: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/hooks/useRoleDetection.js`  
   Change objective: Align `confirmRole` transition semantics with selected role handoff expectations.  
   Owner: Cursor  
   Estimated risk: Medium

6. Files: `/Users/zachvas/Canton/helix-mongolian-winter/frontend/src/components/Onboarding/OnboardingModal.jsx` and backend role validation source  
   Change objective: Resolve institutional role compatibility (`'both'` frontend path vs backend role validation constraints) so end-to-end onboarding succeeds.  
   Owner: Cursor  
   Estimated risk: High

---

## Verification Coverage
- `handleLogin(partyHint)` appears in Sections 1 and 5.
- `useRoleDetection()` with `needsOnboarding` and `confirmRole` appears in Sections 1, 2, and 5.
- `damlApi.queryUserPreferences(partyId)` appears in Sections 2 and 4.
- `damlApi.exerciseCreateUserPreferences(vaultParamsCid, party, role, panels)` appears in Sections 3 and 4.
- `damlApi.getCurrentParty()` appears in Section 3.
- All scoped files include at least one finding or explicit no-gap statement.
