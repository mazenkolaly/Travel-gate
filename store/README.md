# Travelgate E-Business Store

The online store of **Travelgate** (B2G: business to government). Airport authorities find a product,
read its details, sign in, add it to the cart, check out with a **test** payment, and follow the order.
Travelgate staff manage the same order, products, stock and customers in the admin dashboard,
and read the sales analytics.

The store is the whole Travelgate website: home, machines in 3D, software, order & pay, shop, accounts and the staff dashboard.

Online: https://travelgate-store.vercel.app · Staff dashboard: https://travelgate-store.vercel.app/admin

## 1. Run it

You need **Node.js 22.13 or newer** (https://nodejs.org).

Double-click **`start-store.bat`**. The first time it installs the packages (needs internet once).
The browser opens at http://localhost:3100.

| Page | Address |
|---|---|
| Home | http://localhost:3100/ |
| Shop (search, filter, sort) | http://localhost:3100/shop |
| Product detail | http://localhost:3100/product/station-b |
| Cart | http://localhost:3100/cart |
| My account (register, sign in, profile, orders) | http://localhost:3100/account |
| Privacy Policy · Refund & Cancellation Policy | http://localhost:3100/privacy · http://localhost:3100/refund |
| Staff admin dashboard | http://localhost:3100/admin |
| Campaign landing page | http://localhost:3100/offer/pilot?utm_campaign=pilot-launch |

To start again from a clean database: **`reset-demo-data.bat`**.

## 2. Test accounts and test payment (test data only)

| Who | E-mail | Password |
|---|---|---|
| Staff (admin) | `admin@travelgate.test` | `Admin#2026test` |
| Customer – Cairo Airport | `buyer@cairo-airport.test` | `Buyer#2026test` |
| Customer – Luxor Airport | `buyer@luxor-airport.test` | `Luxor#2026test` |

Test cards on the payment page (any future expiry, any 3-digit CVC):

| Card | Result |
|---|---|
| `4242 4242 4242 4242` | Visa – approved |
| `5555 5555 5555 4444` | Mastercard – approved |
| `4000 0000 0000 0002` | Declined |

The card gateway is a **sandbox** built into the store (no real money, card numbers are never stored – only the last 4 digits).
The page `/payment` explains the three payment methods.

## 3. What is inside

| Guide item | Where |
|---|---|
| Homepage, catalog, product detail, phone + desktop | `/`, `/shop`, `/product/<slug>` – 11 products in 4 categories, search, category / stock / price filters, 5 sort orders |
| Customer accounts | `/account` – register (password rules), sign in, profile, change password, sign out, 8-hour secure session |
| Cart and checkout | `/cart` (add, change quantity, remove, total + VAT update, kept between pages and after sign-in), `/checkout` (3 payment methods), `/pay/<no>` (test card), `/order/<no>` (confirmation, status, payment, invoice, delivery) |
| Database | `data/store.db` (SQLite) – see section 4 |
| Admin dashboard | `/admin` – orders (find, open linked records, move to the next status), products (create, edit, stock, hide, delete), customers + CRM history, operations, audit log |
| AI | Product page and cart show recommendations (market-basket analysis + rules), plus the chatbot |
| Analytics | `/admin` → Analytics – revenue, orders, conversion rate, average order value, visitors, customers, carts left without an order, repeat customers, funnel, revenue by category, top products, campaign results, low stock, and a written insight with an action |
| Security | bcrypt password hashes, lock after 5 wrong passwords, HttpOnly session cookie, CSRF token, input validation on the server, staff-only admin (customer gets 403 and an audit entry), order ownership check, security headers + Content-Security-Policy, test credentials, test payment |
| Integration | Every order opens a **CRM** case; payment confirmation issues an **ERP** invoice and opens an **SCM** delivery; stock is reserved at checkout and returned if cancelled |

Sample data: 44 orders, their visits and their CRM / ERP / SCM records are generated for the demo and are **labelled “sample”**
everywhere. Untick “Include sample data” in Analytics to see only real orders.

## 4. Database tables

`category` · `product` · `customer` · `session` · `cart_item` · `orders` · `order_item` · `payment` · `order_status_history` ·
`crm_case` (CRM) · `invoice` (ERP) · `stock_movement` + `shipment` (SCM) · `event` (analytics) · `audit_log`.

An order is linked to its customer (`orders.customer_id`), its items (`order_item.order_id`), and its payments (`payment.order_id`).

## 5. Tests

```
npm test
```
Runs 53 checks: catalog, AI recommendations, cart, accounts, checkout, payment, ownership, admin block, lockout, staff order update, product CRUD, analytics, CRM/ERP/SCM.

Product texts (names, descriptions, specs, prices, delivery times) live in ONE file: `public/js/catalog.js`. The store database (on reset) and the Travelgate Assistant both read it – edit the file, then run `reset-demo-data.bat`.

Usability walkthrough (store must be running): `python tools/usability-walkthrough.py` – runs the 5 usability tasks on a desktop and a phone screen and saves results and screenshots in `tools/usability-results/`. Afterwards run `reset-demo-data.bat`.
