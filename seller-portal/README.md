# KenaBazaar Seller Portal

A separate site for sellers (React 19 + Vite + Tailwind 4). Shoppers use the main store (`frontend/`);
sellers register, get reviewed and manage their shop here. Both talk to the same Django API.

| App | Folder | Dev URL | Audience |
|---|---|---|---|
| Shopping site | `frontend/` | http://localhost:5173 | customers |
| Seller portal | `seller-portal/` | http://localhost:5174 | sellers |

## Run it

```bash
cp .env.example .env        # API URL + where the store runs
npm install
npm run dev                 # http://localhost:5174
npm test                    # 73 tests
npm run build
```

### Backend settings (Django `.env`): list BOTH sites

```
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174
CSRF_TRUSTED_ORIGINS=http://localhost:5173,http://localhost:5174
```

The refresh token is an HttpOnly cookie and `/auth/refresh/` + `/auth/logout/` are CSRF-protected, so these
are required, otherwise sign-in works but a page reload signs you out.

## Seller journey

1. `/register` creates the account **and** submits the shop application (status `pending`).
2. An admin reviews it in Django admin (Sellers → Approve selected sellers) and the seller is emailed.
3. Approved sellers get the dashboard, products, inventory, orders and profile screens.
4. Pending sellers see "under review"; suspended sellers see the suspended screen; a 403 from any seller
   endpoint re-checks the role, so a suspension takes effect on the next request.

Shoppers never see unapproved or suspended shops: the public API only returns products of approved shops.

## One browser, one account

Both sites use the same API and therefore the same refresh cookie. Signing in as a seller here replaces a
shopper session in the same browser (and vice versa). Use a private window to test both at once.

## How auth works

- Login returns an **access token** (kept in memory only) and sets an **HttpOnly refresh cookie**.
- On page load the app calls `/auth/refresh/` (with a CSRF token) to restore the session.
- On a 401 the client refreshes **once** and retries; concurrent requests share one refresh
  (the backend rotates and blacklists refresh tokens, so two parallel refreshes would log you out).
- The role comes from `/auth/me/` (`seller: null | {status}`); guards only choose a screen,
  every `/api/seller/*` endpoint enforces it again on the server.

## Layout

```
src/api/        axios client, session, endpoint functions
src/store/      Redux: session status + UI only
src/features/   zod schemas, TanStack Query hooks, feature components
src/pages/      route components (pages/seller/* are lazy-loaded)
src/routes/     guards: RequireAuth, RedirectIfAuth, SellerGate
src/components/ui/  shared design-system components
```

## Production note

In production the API and the sites are on different domains, so the refresh cookie is `SameSite=None; Secure`
(a third-party cookie, which some browsers restrict). The robust fix is to serve the API under the same site
as each app, e.g. a Vercel rewrite from `/api/*` to the Render URL, and set `VITE_API_BASE_URL=/api`.
