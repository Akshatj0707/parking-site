> Exported from the project notes on 18 Dec 2026. Commit hashes below are the ones at that time.

# Free test site on Render (one-tap link)

A free copy of the site on Render, for trying it with **Razorpay test keys**. It is **not for real customers or real money**: it goes to sleep after 15 minutes without visitors (waking takes about a minute). Without a database it also forgets every booking and account whenever it sleeps, restarts or is updated, because Render's free size has no disk; the live demo has a free Neon database connected (`DATABASE_URL`, set up 12 Nov), so its bookings and accounts survive.

**Nothing is pretended.** Until Razorpay keys are added, booking is switched off and the site says "Online booking is temporarily unavailable". Once test keys are added, every payment goes through Razorpay's own window and shows in the Razorpay Dashboard under Test Mode. If live keys (`rzp_live_…`) are added here without a database, booking switches off by itself, so no one pays real money for a booking that could be lost.

## Live (updated 3 Dec 2026)
https://parking-site-demo.onrender.com (Render service `parking-site-demo`, srv-dbjvma67bikc738mqse0; Blueprint id `exs-dbjvltnlk1mc73ae08g0`; deploys from branch `free-demo` on every push). Latest code: `free-demo` 1a0717e ("Follow the account setting at the front door and fix the home page wording"); `main` is at 2a69953 (same code). After a deploy the strip at the top should NOT say "Demo mode". It says "Online booking is temporarily unavailable" (no keys) or "Razorpay test payments…" (test keys).

## What a visitor sees first (changed 3 Dec 2026)
Opening the site link (`/`) or `/book` while signed out goes straight to the **sign in / sign up page** (`/login?next=/book`). After signing in or signing up the customer carries on to **booking**. Someone already signed in skips the sign-in page: a customer lands on booking, the owner and government officials on the dashboard, a gate attendant on the scanner. The public home page (rates, how it works) is still open at `/home`; "Find my booking" (`/lookup`), the policy pages and the pass link stay public. The home page says an account is needed ("Do I need an account?" is answered yes). This all follows the setting `CUSTOMER_LOGIN_REQUIRED` (on by default): with `off`, the site address opens the home page, anyone can open booking, and the home page says no account is needed.

## The link
https://render.com/deploy?repo=https://github.com/Akshatj0707/parking-site/tree/free-demo (branch `free-demo`, public repository `Akshatj0707/parking-site`). One web service, `parking-site-demo`, free size, no disk, no boxes to fill in.

## Turning booking on (the owner does this, in Render only)
Service, **Environment**, add `RAZORPAY_KEY_ID` (`rzp_test_…`) and `RAZORPAY_KEY_SECRET`, then **Save and deploy**. Type them only into Render. Then pay with test card `4111 1111 1111 1111` and look under Razorpay Dashboard, Test Mode, Transactions, Payments. Optional webhook: add `RAZORPAY_WEBHOOK_SECRET`, create the webhook in Test Mode at `https://parking-site-demo.onrender.com/api/razorpay/webhook` with events `payment.captured` and `order.paid`.

## Turning emails on (optional, in Render only)
Add `EMAIL_API_KEY` (a Brevo or Resend key) and `EMAIL_FROM` (an address verified in that service) under **Environment**, then **Save and deploy**. `EMAIL_PROVIDER` is `brevo` (default) or `resend`. Then the site sends its five emails (customer cancelled, owner cancelled and refunded, password link, "your password was changed", "your parking ends soon") and the sign-in page shows "Forgot your password?". Without these settings nothing is emailed. The key is never kept on GitHub. (On the live demo email is still off as of 3 Dec 2026.)

## Admin
Sign in at `/login` with user `operator` and the password `OPERATOR_PASSWORD` (Render made it up: service, Environment). You then get /dashboard, /business, /bookings, /customers, /analytics. Without a database the Setup check's red "not on the Render disk" message is expected on this size; leave `DATA_DIR` alone.

## How the branches are kept
- `main`: `render.yaml` (paid, with a disk) and `render-free.yaml` (the free site). Guide: DEPLOY-RENDER.md, "A free demo first".
- `free-demo` is `main`'s code plus: `render.yaml` is the free file (Render's link only reads a file named `render.yaml`), the paid one is kept as `render-paid.yaml`, and the README starts with a free-demo note. A test checks that the two files match.
- To update: commit on `free-demo`, run `npm test` (595 tests, 589 pass, 6 skipped) and push; then bring the same commit to `main` (`git checkout main`, `git cherry-pick <commit>`), keeping main's paid `render.yaml`, run the tests again and push. GitHub Actions runs the tests on both branches.
- For real customers use `main` with `render.yaml` (about $7.25 a month plus the disk) and Razorpay live keys. Razorpay must activate the account (KYC) before live keys work.
