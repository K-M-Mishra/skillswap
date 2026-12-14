# SkillSwap — Peer Skill Exchange & Time-Credit Platform

> **Teach one hour. Learn one hour. Keep every credit honest.**

SkillSwap is a peer-to-peer student skill exchange platform built with **React**, **Vite**, and browser **LocalStorage**. Students act as both learners and mentors using time credits instead of money—every new member starts with **10 credits**, spends credits when booking a session, and earns credits only after completing a teaching session.

## Core Modules & Features

- **Skill Marketplace**: 14 fictional peer skill offers across 6 categories (`Beginner`, `Intermediate`, `Advanced`; `30` or `60` minutes; `1–5` credits) with combined search (title or mentor), category filter, level filter, cost/rating sorting, filter reset, `Fully Booked` handling, self-booking guard, category-based recommendations, and a live Mentor Leaderboard.
- **Session Booking**: Multi-step booking dialog enforcing all five business rules:
  1. Insufficient credits check
  2. Unavailable / occupied / past slot check (one learner per slot)
  3. Maximum 3 active `Booked` sessions limit
  4. Duration-aware overlap detection (`startA < endB && startB < endA`)
  5. Own-offer blocking
- **Credit Wallet**: Displays live balance, Earned / Spent / Refunded totals, strict ledger reconciliation (`startingCredits + sum(transactions) === balance`), complete transaction history (`Booking`, `Refund`, `Earning`), and CSV export.
- **My Sessions**: Learner session management (`Booked`, `Completed`, `Cancelled`), `List` and `Schedule` views, exact cancellation refund calculation (`100%` at `>= 2h` before start; `floor(cost / 2)` under `2h`) with immediate slot release, and one-time `1–5` star mentor ratings for completed sessions.
- **Mentor Desk**: Offer creation with strict field and future-slot validation, slot management (add/remove unbooked slots), and start-time-sorted incoming bookings with completion gated at or after `startTime`.
- **Demo Member Switching & Persistence**: Instant header member switcher across 6 demo members, light/dark theme toggle, LocalStorage persistence with malformed-data recovery, and confirmed **Reset Demo**.

## Local Setup

```bash
npm install
npm run dev
```

Run automated tests and production build:

```bash
npm test
npm run build
npm run preview
```

## Deployment Instructions (Static Hosting)

1. Set the student's roll number in `src/config/submission.js` (`studentRollNumber`).
2. Run `npm test && npm run build`.
3. Deploy the `dist/` directory (or connect the GitHub repository) to **Vercel**, **Netlify**, or **GitHub Pages** with zero authentication required.
4. Verify the live URL in a private/incognito browser window across desktop and mobile viewports.

## Submission Notes

- **Student Name**: Krishna Mohan Mishra
- **Student Roll Number**: `2601070060`
- **Email**: `krishna.mishra.sot26@pwioi.com`
- **AI Tools Used**: Antigravity AI coding assistant for architecture scaffolding, business-rule engine implementation, UI/UX redesign, and automated verification.
- **Known Issues / Remaining Steps**:
  - Public hosting deployment (Vercel, Netlify, or GitHub Pages) and incognito live-URL verification remain to be executed by connecting a hosting account.

## Final Self-Check Checklist

- [x] At least 12 skill offers with 7-day open slots and 10 starting credits per member
- [x] Combined Marketplace search, filters, sorting, Fully Booked, and self-booking guard
- [x] All 5 booking restrictions and unique `BK-...` IDs enforced
- [x] Strict wallet-to-ledger reconciliation with no mentor credits at booking time
- [x] Cancellation refund rules (`2h+` 100%, `<2h` `floor(cost / 2)`) and immediate slot release
- [x] One-time `1–5` rating after completion updating offer average immediately
- [x] Mentor offer creation validation and start-time-gated completion
- [x] LocalStorage persistence across refresh, malformed recovery, and Reset Demo
- [x] Actual student roll number (`2601070060`) inserted into `src/config/submission.js` and displayed on landing page
- [ ] Deployed publicly and verified in incognito browser
