> Exported from the project notes on 18 Dec 2026. Commit hashes below are the ones at that time.

# Payments, roles, customer self-service and the owner console (updated 3 Dec 2026)

Live site: https://parking-site-demo.onrender.com (free Render size: it sleeps after 15 minutes without visitors; bookings and accounts are kept in a free Neon database, so they survive the sleep and restarts).
Code: https://github.com/Akshatj0707/parking-site, branches `free-demo` (1a0717e, what the demo deploys) and `main` (2a69953). Both pass the GitHub Actions run (Node 20 and 22). The full detail is in `README.md` (the copy in this project is the current one).

## Entry flow (new, 3 Dec 2026)
Opening the site link (`/`) or `/book` while signed out goes first to the sign in / sign up page (`/login?next=/book`); after signing in or up the customer continues to booking. Already signed in: a customer goes to booking, the owner and officials to `/dashboard`, a gate attendant to `/scan`. The public home page (rates, how it works) is at `/home`. "Find my booking" (`/lookup`), the policy pages and pass links stay public. Staff who sign in through this front door land on their own page, not on booking. It follows `CUSTOMER_LOGIN_REQUIRED` (on by default): with `off` the site address shows the home page and anyone can open booking. The home page wording follows the setting too (account needed, or "No account and no app").

## Payments
A booking is confirmed only after Razorpay has really taken the payment and the signature is verified (the old `DEMO_PAYMENTS` switch is gone). With no valid keys, booking cannot start. Put the keys only in Render, Environment: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, optionally `RAZORPAY_WEBHOOK_SECRET` (webhook `/api/razorpay/webhook`, events `payment.captured`, `order.paid`). Live keys on the free size work only when `DATABASE_URL` points at a database.

## Roles (RBAC): four roles, one permission table (`src/roles.js`)
| Role | Signs in with | Can do |
| --- | --- | --- |
| ADMIN (parking owner) | /login, user `operator` (or `OPERATOR_USER`), password = `OPERATOR_PASSWORD` | everything: all data, CSV download, cancel and refund, Razorpay status, Setup check, sample data, create and remove official and attendant logins |
| GOVERNMENT OFFICIAL | /login with their own email; the owner creates it on /officials | all the data, read only. No refunds, Setup check, sample data or logins |
| GATE ATTENDANT | /login with their own email; the owner creates it on /officials; lands on the scanner | only the gate: scan in and out, mark an extra charge as collected another way, move a booking that has not arrived to another free bay. No money figures, no customer list; cannot refund or waive a charge |
| CUSTOMER | /signup (they make their own account) | book a bay, see their own bookings at /account, cancel a booking that has not started, add hours while parked, get a password link by email |

Every staff route checks the permission (401 signed out, 403 without the right).

## What a customer can do alone
- **Cancel** (My bookings): free up to `CANCEL_FREE_HOURS` (2) before the start, with a `CANCEL_GRACE_MINUTES` (10) grace after paying; later than that `CANCEL_LATE_REFUND_PERCENT` (50) percent comes back. The bay is freed and the refund goes through Razorpay.
- **Add hours while parked** from the pass page: up to `EXTEND_MAX_HOURS` (4) at a time and `EXTEND_MAX_TOTAL_HOURS` (8) in all, only if the bay is free.
- **Forgot password**: a link by email, valid `RESET_LINK_MINUTES` (30) and once; after the reset every other device is signed out. Customers only (staff passwords are changed by the owner).
- **Invoice** and the installable app (pass works with no signal).

## Emails (five; only when `EMAIL_API_KEY` and `EMAIL_FROM` are set in Render)
1. A customer cancelled their booking.
2. The owner cancelled and refunded a booking.
3. The password link.
4. **"Your password was changed"** (28 Nov): sent right after a reset, with the time, a button to ask for a new link if it was not them, and never the password. Sent in the background: if the mail service is down, the reset still works.
5. "Your parking ends soon" (`END_REMINDER_MINUTES`, 15) to a customer whose vehicle is inside, with a link to add time.
Without email settings nothing is emailed and the sign-in page has no "Forgot your password?" link. (Email is still off on the live demo.)

## Empty and blocked bays
No-show release after `NO_SHOW_RELEASE_MINUTES` (30, money kept). A vehicle that stays past its time while another booking waits for the bay shows a warning (`BAY_WARNING_MINUTES`, 30); the owner or an attendant moves the waiting booking.

## Staff pages
/dashboard (today at the lot, bay map, needs attention, cancel and refund), /business (money, repeat customers, best days), /bookings (search, filters, CSV, cancel and refund), /customers, /analytics (money per day, busiest hours, the next 7 days forecast), /officials (owner only: official and attendant logins), /scan (gate).

## Chat assistant
Answers come from the site itself (prices, free bays, how to book, refunds, contact). It cannot book, cancel or refund. `CHAT_ENABLED=off` hides it.

## Checks
595 automated tests (589 pass, 6 more run against a real Postgres when `TEST_DATABASE_URL` is set), a load test (`npm run loadtest`, see `LOAD-TEST.md`), concurrency tests, and a usability-survey scorer (`npm run sus`). `test/front-door.test.js` covers the entry flow (9 tests, both settings of `CUSTOMER_LOGIN_REQUIRED`).
