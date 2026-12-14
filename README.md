# SkillSwap — Peer Skill Exchange & Time-Credit Platform

> **Teach one hour. Learn one hour. Keep every credit honest.**

- **Live Deployed Website**: [https://k-m-mishra.github.io/skillswap/](https://k-m-mishra.github.io/skillswap/)
- **GitHub Repository**: [https://github.com/K-M-Mishra/skillswap](https://github.com/K-M-Mishra/skillswap)
- **Download Source Code (ZIP)**: [skillswap-main.zip](https://github.com/K-M-Mishra/skillswap/archive/refs/heads/main.zip)

SkillSwap is a responsive peer-to-peer student skill exchange platform built with **React**, **Vite**, and browser **LocalStorage**. Students act as both learners and mentors using time credits instead of money—every new member starts with **10 credits**, spends credits when booking a session, and earns credits only after completing a teaching session.

---

## Direct Deploy from GitHub

Anyone can deploy a copy directly from this repository (`K-M-Mishra/skillswap`):

- **Deploy with Vercel**: [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/K-M-Mishra/skillswap)
  - Framework Preset: `Vite` · Build Command: `npm run build` · Output Directory: `dist`
- **Deploy with Netlify**: [![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/K-M-Mishra/skillswap)
  - Build Command: `npm run build` · Publish Directory: `dist`
- **Deploy to GitHub Pages**:
  ```bash
  npm ci
  npm run build
  npx gh-pages -d dist
  ```
  Then in **Settings → Pages**, select the `gh-pages` branch (`/ (root)`). Note: `vite.config.js` is configured with `base: './'` so assets resolve cleanly on both root domains and GitHub Pages subpaths.

---

## Core Modules & Features

- **Skill Marketplace**: 14 fictional peer skill offers across 6 categories (`Beginner`, `Intermediate`, `Advanced`; `30` or `60` minutes; `1–5` credits) with combined search (title or mentor), category filter, level filter, cost/rating sorting, filter reset, `Fully Booked` handling, self-booking guard, category-based `For you:` recommendations, and a live Mentor Leaderboard (`Top Mentors`).
- **Session Booking**: Multi-step booking dialog enforcing all five business rules:
  1. Insufficient credits check
  2. Unavailable / occupied / past slot check (one learner per slot)
  3. Maximum 3 active `Booked` sessions limit
  4. Duration-aware overlap detection (`startA < endB && startB < endA`)
  5. Own-offer blocking
- **Credit Wallet**: Displays live balance, Earned / Spent / Refunded totals, strict ledger reconciliation (`startingCredits + sum(transactions) === balance`), complete transaction history (`Booking`, `Refund`, `Earning`), and CSV export.
- **My Sessions**: Learner session management (`Booked`, `Completed`, `Cancelled`), `List` and `Schedule` (calendar-grouped) views, exact cancellation refund calculation (`100%` at `>= 2h` before start; `floor(cost / 2)` under `2h`) with immediate slot release, and one-time `1–5` star mentor ratings for completed sessions.
- **Mentor Desk**: Offer creation with strict field and future-slot validation, slot management (add/remove unbooked slots), and start-time-sorted incoming bookings with completion gated at or after `startTime`.
- **Demo Member Switching & Persistence**: Instant header member switcher across 6 demo members, dark/light theme toggle (dark default), LocalStorage persistence with malformed-data recovery, and confirmed **Reset Demo**.

---

## Local Setup

```bash
git clone https://github.com/K-M-Mishra/skillswap.git
cd skillswap
npm install
npm run dev
```

Run automated tests and production build:

```bash
npm test
npm run build
npm run preview
```

---

## Submission Notes

- **Student Name**: Krishna Mohan Mishra
- **Student Roll Number**: `2601070060`
- **Email**: `krishna.mishra.sot26@pwioi.com`
- **Live URL**: https://k-m-mishra.github.io/skillswap/
- **GitHub Repo**: https://github.com/K-M-Mishra/skillswap
- **AI Tools Used**: Antigravity AI coding assistant for architecture scaffolding, centralized credit/booking engine, responsive dark-mode UI redesign, automated test suite, and GitHub Pages deployment.
- **Known Issues**: None. Uses browser LocalStorage and fictional demo members as specified in the challenge, so data persists locally per browser without requiring sign-in.

## Final Self-Check Checklist

- [x] At least 12 skill offers with 7-day open slots and 10 starting credits per member
- [x] Combined Marketplace search, filters, sorting, Fully Booked, and self-booking guard
- [x] All 5 booking restrictions and unique `BK-...` IDs enforced
- [x] Strict wallet-to-ledger reconciliation with no mentor credits at booking time
- [x] Cancellation refund rules (`2h+` 100%, `<2h` `floor(cost / 2)`) and immediate slot release
- [x] One-time `1–5` rating after completion updating offer average immediately
- [x] Mentor offer creation validation and start-time-gated completion
- [x] LocalStorage persistence across refresh, malformed recovery, and Reset Demo
- [x] Student name, roll number (`2601070060`), and email displayed clearly on landing page and footer
- [x] Deployed publicly at https://k-m-mishra.github.io/skillswap/ and verified live without sign-in
