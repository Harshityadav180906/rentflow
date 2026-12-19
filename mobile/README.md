# RentFlow — Mobile App (Phase 3 · React Native + Expo)

Cross-platform Android & iOS mobile app for **RentFlow**, supporting both **Landlord Admin** and **Tenant** roles with Expo Push Notifications, UPI proof uploads, maintenance photo complaints, document vault uploads, and PDF receipt sharing.

## Quick Start

```bash
cd mobile
copy .env.example .env
# Set EXPO_PUBLIC_API_URL:
#   Android Emulator : http://10.0.2.2:5000
#   iOS Simulator    : http://localhost:5000
#   Physical Device  : http://<YOUR_LAN_IP>:5000

npm install
npx expo start
```

## Push Notifications Setup (Expo + FCM)
1. On login, the app requests notification permissions, creates the Android `default` channel, retrieves the device's `expoPushToken`, and registers it with the backend (`POST /api/auth/login` & `POST /api/auth/push-token`).
2. Physical devices are required for real push tokens (emulators gracefully degrade and still receive all in-app Notification Center alerts).
3. For EAS builds / production push delivery, set your `extra.eas.projectId` in `app.json`.
4. To enable direct FCM HTTP v1 delivery in addition to Expo Push API, supply Firebase Admin credentials in the backend `.env`.

## Included Views
- **Admin Tabs**: Dashboard (KPI cards + quick monthly bill generator), Properties & Units, Payment Proof Queue (Approve/Reject + screenshot preview + PDF share), Maintenance Tickets, More Tools (Utility Meter Entry, Notice Board broadcast, Smart Reminder trigger, Appearance).
- **Tenant Tabs**: Home (pending balance, current bill, UPI ID/QR, notices), My Bills (itemized breakdown, UPI screenshot upload via ImagePicker, PDF receipt download/share), Maintenance (raise ticket with up to 5 photos), Profile & Vault (Document Picker uploads for Rent Agreement/ID/Police Verification, push status, theme selector).
