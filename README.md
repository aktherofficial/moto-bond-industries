# Motobond Industries: Inventory Management System (MERN)

Company website + Employee portal + Admin portal for tracking adhesive-tape rolls. Both portals open directly without login, as the brief requires.

## Run it
Needs Node 18+ and MongoDB (local or Atlas).
```bash
# 1. API
cd server && npm install && cp .env.example .env   # edit MONGO_URI if needed
npm run seed        # 200 products, 8 vendors, ~600 rolls, history
npm start           # http://localhost:5000

# 2. Web app (new terminal)
cd client && npm install && npm run dev            # http://localhost:5173
```
URLs: `/` website, `/employee` employee portal, `/admin` admin portal.

## Inventory rules (server/server.js)
- Every roll gets a unique ID (`R-000001`...) from an atomic counter.
- Each roll stores `initialLength` and `remainingLength`. Cut 35 m from a 100 m roll and the same roll keeps 65 m.
- Cuts are atomic: the update only matches if `remainingLength >= cut`, so over-cutting is rejected even with two users at once.
- Receipts, cuts, adjustments and damage write-offs are all saved in the `txns` collection with before/after lengths.
- Damaged and empty rolls are excluded from every available-stock figure.
- A product can have rolls from many vendors; vendor purchase history comes from receipt records.
- Low stock = available metres below the product's minimum stock (metres).

## Structure
`server/` Express + Mongoose (models.js, server.js, seed.js) · `client/` React + Vite (pages/Landing, Portal, views)

## Deploy and SEO checklist
- Host the API (Render/Railway) and set `MONGO_URI`; deploy the client to Vercel/Netlify with a rewrite of all paths to `/index.html` and an `/api` proxy to the API.
- Replace `G-XXXXXXXXXX` (Google Analytics) and the Search Console token in `client/index.html`.
- Replace `www.motobondindustries.example` in `index.html`, `public/sitemap.xml` and `public/robots.txt` with the real domain. Add `public/og-image.png` (1200×630).
- Contact details on the website are placeholders.
