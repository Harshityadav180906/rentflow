# RentFlow — Web Application (Phase 2)

Modern React.js (Vite, JavaScript) web application styled entirely with **standard plain CSS** (zero Tailwind), featuring light/dark/system theme support, native `<dialog>` modals, an Admin Landlord Dashboard, and a mobile-first Tenant Portal.

## Quick Start

```bash
cd web
cp .env.example .env    # Optional; blank uses Vite proxy to http://localhost:5000
npm install
npm run dev             # Starts on http://localhost:5173
```

## Build for Production

```bash
npm run build
npm run preview
```

## Included Portals
- **Admin Dashboard (`/admin`)**: KPI cards (Total Collected, Pending Rent, Occupancy Rate, Open Tickets), 6-month revenue bar chart, Buildings/Floors/Rooms CRUD, Tenant onboarding & Document Vault, Electricity/Water sub-meters (+ IoT webhook guide), Monthly Billing generator & reminder trigger, Payment proof verification (Approve/Reject/Screenshot preview + manual Cash record), Maintenance ticket board, Building Notice Board broadcasts, UPI QR & Late Fee Settings.
- **Tenant Portal (`/tenant`)**: Mobile-first home banner, pending balance & current bill summary, UPI QR copy/pay & screenshot proof submission, payment history & PDF receipt downloads, maintenance ticket raising with photo uploads, document vault uploads, Notification Center, and password management.
