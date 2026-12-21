# Bookr — project notes for Claude

Bookr is a booking web app for general service providers (home services, beauty, tutoring, events, auto, cleaning, fitness, tech repairs, pet care) in Nigeria. It has a sister app, Nkiru, built from the same code; keep the two in step when fixing shared logic.

## Stack
- Plain HTML, CSS and JavaScript. No framework, no build step, no npm packages.
- Hosted on Netlify from GitHub. Publish directory is the repo root; functions live in `netlify/functions`.
- Paystack (test mode) for payments: inline popup in the browser, then `netlify/functions/verify-payment.js` verifies the reference server-side with `PAYSTACK_SECRET_KEY` (a Netlify environment variable, never in code).
- Test payments locally with `netlify dev`, not by opening index.html directly.

## Files
- `index.html`, `app.js`, `data.js`, `styles.css`: client side (browse, search, book, pay, quote requests, My Bookings, favourites).
- `provider-landing.html`, `landing.css`: marketing page for providers.
- `login.html`, `auth.js`: mock provider sign-up/log-in (UI only, not real security).
- `provider-dashboard.html`, `dashboard.js`, `dashboard-data.js`, `dashboard.css`: provider dashboard (overview, services, availability, bookings, billing, settings).
- `categories.js`: the single list of provider categories.
- `paystack-config.js`: public key only. `verify-helper.js`: calls the verify function.

## How data works (important)
- Everything is stored in the browser's localStorage under keys prefixed `bookr\_`. There is no backend database yet, so data does not move between devices.
- Signed-up providers: `bookr\_profile_<email>`. Seeded demo providers' bookings: `bookr\_seeded_bookings`. Client bookings: `bookr\_client_bookings`.
- Demo provider login is shown on login.html; demo dashboard data is in dashboard-data.js and is not saved.

## Product decisions already made
- Providers pay a flat ₦5,000/month subscription (no commission). Each verified payment adds 30 days; expired providers are hidden from clients.
- Services can be instant (pay and book a slot) or "Request only" (quote request; the provider sets the final price and confirms).
- The whole site stays a mockup until real vendors are on board; a real backend (accounts, database, server-side prices, one-time payment references) comes after.

## Conventions
- Escape any user-entered text with `esc()` before putting it into innerHTML.
- Bookings store real dates (`dateKey` YYYY-MM-DD, `hour24`) plus display labels; never store "Today"/"Tomorrow".
