# Swiv Docs Parity Audit & Progress Log

Audit comparing live Mintlify site (`https://docs.swiv.xyz/`) with local engine (`http://localhost:3888/`).

## Target Pages (11 Total)

1. `/` — Overview / Introduction
2. `/trading` — Trading
3. `/mechanics` — Prediction & Reward Mechanics
4. `/btc-hourly` — BTC Hourly Markets
5. `/referrals` — Referrals
6. `/privacy` — Privacy
7. `/faq` — FAQ
8. `/technical` — Technical Overview
9. `/risks` — Risks & Disclaimer
10. `/legal/terms` — Terms of Service
11. `/legal/privacy-policy` — Privacy Policy

## Testing Matrix Per Page

- **Desktop (1920x1080)**: Top fold, middle, scrolled to bottom (Light + Dark)
- **Tablet (820x1180)**: Top fold, scrolled, drawer state (Light + Dark)
- **Mobile (390x844)**: Top fold, scrolled, mobile sidebar drawer opened (Light + Dark)

## Audit Status

| Page | Desktop Audited | Tablet Audited | Mobile Audited | Differences Found | Status |
|---|---|---|---|---|---|
| `/` | Passed (Dark + Light) | Passed | Passed (Drawer verified) | Card icons SSR Lucide mapping, uppercase nav-anchor override removal, mobile 3-dots removal | **PASSED** |
| `/trading` | Passed (Dark + Light) | Passed | Passed (Drawer verified) | None — Steps, Cards, Note, Pagination all match 100% | **PASSED** |
| `/mechanics` | Passed (Dark + Light) | Passed | Passed (Drawer verified) | LaTeX math support (remark-math + rehype-katex), CardGroup export, Info callout from @mintlify/components | **PASSED** |
| `/btc-hourly` | Pending | Pending | Pending | None logged | Pending |
| `/referrals` | Pending | Pending | Pending | None logged | Pending |
| `/privacy` | Pending | Pending | Pending | None logged | Pending |
| `/faq` | Pending | Pending | Pending | None logged | Pending |
| `/technical` | Pending | Pending | Pending | None logged | Pending |
| `/risks` | Pending | Pending | Pending | None logged | Pending |
| `/legal/terms` | Pending | Pending | Pending | None logged | Pending |
| `/legal/privacy-policy` | Pending | Pending | Pending | None logged | Pending |

## Confirmed Differences & Fix Log

### Page 1: `/` (Introduction / Overview)
1. **Card Icons SSR Hydration Mismatch**:
   - *Problem*: In `mdx-components.tsx`, `isLucide` checked `document.documentElement` which is undefined during SSR, causing SSR to fall back to FontAwesome, 404ing Lucide icons and triggering a React hydration mismatch (`1 Issue` badge).
   - *Fix*: Passed site `iconLibrary` from `mdx-loader.tsx` into `Card` so both SSR and client immediately resolve `https://d3gk2c5xim1je2.cloudfront.net/lucide/v1.16.0/${icon}.svg`. Hydration error eliminated.
2. **Left Sidebar Upper-case Text**:
   - *Problem*: `components/sidebar.tsx` had `<div id="sidebar">` wrapper, triggering an extraneous `#sidebar .nav-anchor span { text-transform: uppercase }` rule in `swiv-docs/style.css` which was never matched on live Mintlify (live site has no `#sidebar` element).
   - *Fix*: Removed `id="sidebar"` from wrapper div in `components/sidebar.tsx`.
3. **Mobile Header 3-Dots Button**:
   - *Problem*: Local was rendering an unnecessary 3-dots menu button on mobile/tablet even when `navbar.links` was empty.
   - *Fix*: Conditionally render `mobile-navbar-toggle` only when `site.navbarLinks && site.navbarLinks.length > 0`.
