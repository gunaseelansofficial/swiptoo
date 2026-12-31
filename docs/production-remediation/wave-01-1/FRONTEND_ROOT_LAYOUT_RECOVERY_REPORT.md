# Frontend Root Layout Recovery Report (`NEW-001`)

**Date:** 2026-12-31  
**File Recovered:** `web/src/app/layout.tsx`

## 1. Root Cause
The local `web/src/app/layout.tsx` had been overwritten with a 5-line fragment (`AuthLayout`) lacking `<html>`, `<body>`, global CSS, fonts, `<AuthProvider>`, and `<StoreProvider>`, which caused `next build` to crash prerendering `/admin/analytics` with `Error: useAuth must be used inside AuthProvider`.

## 2. Recovery Action
- Recovered the canonical root layout verbatim from `https://github.com/varulraj14-coder/swipto.git` commit `f251643`.
- Includes `@fontsource-variable/*` fonts, `./globals.css`, metadata, `<html lang="en">`, `<body>`, `<AuthProvider>`, and `<StoreProvider>`.
- Verified by unit test in `web/tests/unit.test.mjs`, `web` `typecheck`, `lint`, and `build`.
