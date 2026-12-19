# RentFlow — Complete Tenant & Rent Management System

A full-stack, production-ready property, tenant, billing, utility sub-meter, UPI payment, and smart notification platform built in 3 modular apps:

1. **`backend/`** — Node.js, Express.js, MongoDB (Mongoose), JWT Auth, `node-cron` billing & smart reminders, Expo/FCM Push Service, Cloudinary/local uploads, and `pdfkit` INR receipt generator.
2. **`web/`** — React.js (Vite, JavaScript) with **standard plain CSS** (no Tailwind), light/dark/system theme support, native `<dialog>` modals, Admin Dashboard & Tenant Portal.
3. **`mobile/`** — React Native (Expo, JavaScript, StyleSheet) for Android & iOS with role-based bottom tabs, Expo Push Notification registration, image/document uploads, and PDF receipt sharing.

## Quick Start Order

```bash
# 1. Backend API (http://localhost:5000)
cd backend
copy .env.example .env
npm install
npm run seed
npm run dev

# 2. Web App (http://localhost:5173)
cd ..\web
npm install
npm run dev

# 3. Expo Mobile App
cd ..\mobile
copy .env.example .env
npm install
npx expo start
```

## Demo Accounts (after `npm run seed`)
- **Admin (Landlord):** `admin@rentflow.in` / `Admin@12345`
- **Tenant 1 (Unit 101):** `ananya.verma@example.com` / `Tenant@12345`
- **Tenant 2 (Unit 102):** `rohan.kulkarni@example.com` / `Tenant@12345`
