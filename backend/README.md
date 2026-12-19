# RentFlow — Backend API (Phase 1)

Production-ready Node.js, Express.js & MongoDB (Mongoose) REST API powering the **RentFlow** Web App and Expo Mobile App.

## Quick Start

```bash
cd backend
cp .env.example .env
# Edit .env with your MongoDB URI, strong JWT_SECRET, and optional Cloudinary / Firebase keys

npm install
npm run seed     # Creates demo Admin, Sunrise Heights building, rooms, tenants, readings & bills
npm run dev      # Starts API server with hot reload on http://localhost:5000
```

## Demo Credentials (after `npm run seed`)
- **Admin (Landlord):** `admin@rentflow.in` / `Admin@12345`
- **Tenant 1 (Room 101):** `ananya.verma@example.com` / `Tenant@12345`
- **Tenant 2 (Room 102):** `rohan.kulkarni@example.com` / `Tenant@12345`

## Key Environment Variables
| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret for signing JWT access tokens (min 24 chars in production) |
| `IOT_API_KEY` | API key for `POST /api/meters/auto-reading` (`x-iot-api-key` header) |
| `CLOUDINARY_*` | Optional cloud media storage; falls back to local `/uploads` when blank |
| `EXPO_ACCESS_TOKEN` | Optional Expo Push API access token |
| `FIREBASE_SERVICE_ACCOUNT_*` | Optional Firebase Admin SDK credentials for FCM push delivery |
| `CRON_BILLING_SCHEDULE` | Default `0 6 1 * *` (1st of month, 06:00 AM IST) |
| `CRON_NOTIFICATION_SCHEDULE` | Default `0 9 * * *` (daily, 09:00 AM IST) |

## API Endpoints Summary

### Auth (`/api/auth`)
- `POST /register-admin` — One-time admin bootstrap (when no admin exists)
- `POST /login` — JWT login + optional `expoPushToken` / `fcmToken` registration
- `GET /me` — Current user & tenant profile
- `PATCH /profile` — Update name, phone, avatar
- `PATCH /change-password` — Update password
- `POST /push-token` / `DELETE /push-token` — Register or remove push token
- `POST /logout` — Logout and optionally detach device token

### Dashboards (`/api/dashboard`)
- `GET /admin` — Collection KPIs, pending/overdue INR totals, occupancy rate, 6-month trend, recent activity
- `GET /tenant` — Assigned unit, current bill, pending total, notices, UPI payment info

### Properties (`/api/buildings`, `/api/rooms`)
- `GET/POST /api/buildings`, `GET/PATCH/DELETE /api/buildings/:id`
- `GET/POST /api/buildings/:buildingId/floors`, `PATCH/DELETE /api/buildings/:buildingId/floors/:floorId`
- `GET/POST /api/rooms`, `GET/PATCH/DELETE /api/rooms/:id`

### Tenants & Document Vault (`/api/tenants`)
- `GET /me` — Tenant self profile
- `GET/POST /` — List or create tenant + assign unit (Admin)
- `GET/PATCH/DELETE /:id` — Profile details, room transfer, move-out
- `POST /:id/documents/:docType` — Upload `rentAgreement`, `idProof`, or `policeVerification` (multipart `file`)
- `PATCH /:id/police-verification` — Update verification status (`Pending` / `Submitted` / `Verified` / `Rejected`)

### Utility Meters & IoT (`/api/meters`)
- `GET /` — List electricity & water readings
- `GET /latest/:roomId` — Latest reading & effective rate per unit
- `POST /` — Manual reading entry (Admin)
- `POST /auto-reading` — Extensible IoT webhook (`x-iot-api-key` or Admin JWT; single or `{ readings: [...] }`)
- `DELETE /:id` — Remove unbilled reading

### Billing & Receipts (`/api/bills`)
- `GET /` — List bills (scoped for tenants)
- `POST /` — Generate single bill (Admin)
- `POST /generate` — Batch generate monthly bills (Admin)
- `POST /run-reminders` — Manually trigger daily smart reminder & late fee check (Admin)
- `GET /:id` / `PATCH /:id` / `PATCH /:id/waive`
- `GET /:id/receipt` — Download generated INR PDF receipt

### Payments (`/api/payments`)
- `GET /` / `GET /:id`
- `POST /submit` — Tenant submits UTR + screenshot (`screenshot` file field)
- `POST /manual` — Admin records cash/UPI/bank payment (auto-approved + PDF receipt)
- `PATCH /:id/verify` — Approve payment & generate PDF receipt
- `PATCH /:id/reject` — Reject payment with reason
- `GET /:id/receipt` — Download payment PDF receipt

### Maintenance, Notices, Notifications & Settings
- `/api/tickets` — Create (up to 5 `photos`), list, update status (`Open` -> `In Progress` -> `Resolved`)
- `/api/notices` — List active notices, post & broadcast push to tenants
- `/api/notifications` — List history, unread count, mark read / read-all, `POST /test`
- `/api/settings` — Admin config & `POST /upi-qr`, plus `GET /payment-info` for tenants

## Testing
```bash
npm test
```
