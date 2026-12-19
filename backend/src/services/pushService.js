const fs = require('fs');
const path = require('path');
const env = require('../config/env');

let firebaseApp = null;
let firebaseInitialized = false;

const initFirebaseIfConfigured = () => {
  if (firebaseInitialized) return firebaseApp;
  firebaseInitialized = true;

  try {
    let serviceAccount = null;

    if (env.firebase.serviceAccountJson) {
      serviceAccount = JSON.parse(env.firebase.serviceAccountJson);
    } else if (env.firebase.serviceAccountPath) {
      const resolved = path.resolve(process.cwd(), env.firebase.serviceAccountPath);
      if (fs.existsSync(resolved)) {
        serviceAccount = JSON.parse(fs.readFileSync(resolved, 'utf8'));
      }
    }

    if (!serviceAccount) {
      return null;
    }

    // Lazy require so environments without FCM credentials stay lightweight
    const admin = require('firebase-admin');
    firebaseApp = admin.apps.length
      ? admin.app()
      : admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });
    console.log('[Push] Firebase Admin FCM initialized.');
    return firebaseApp;
  } catch (err) {
    console.warn('[Push] Firebase Admin init skipped:', err.message);
    return null;
  }
};

const isValidExpoToken = (token) => {
  return (
    typeof token === 'string' &&
    (token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken['))
  );
};

const chunkArray = (items, size) => {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
};

/**
 * Send push notifications through the Expo Push API.
 */
const sendExpoPush = async (tokens, { title, body, data = {} }) => {
  const validTokens = [...new Set(tokens.filter(isValidExpoToken))];
  if (!validTokens.length) {
    return { sent: 0, failed: 0, skipped: true, errors: [] };
  }

  const messages = validTokens.map((to) => ({
    to,
    sound: 'default',
    title,
    body,
    data,
    priority: 'high',
    channelId: 'default',
  }));

  const headers = {
    Accept: 'application/json',
    'Accept-encoding': 'gzip, deflate',
    'Content-Type': 'application/json',
  };
  if (env.expoAccessToken) {
    headers.Authorization = `Bearer ${env.expoAccessToken}`;
  }

  let sent = 0;
  let failed = 0;
  const errors = [];

  for (const batch of chunkArray(messages, 100)) {
    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers,
        body: JSON.stringify(batch),
      });

      const result = await response.json();
      if (!response.ok) {
        failed += batch.length;
        errors.push(`Expo HTTP ${response.status}: ${JSON.stringify(result)}`);
        continue;
      }

      const tickets = Array.isArray(result?.data) ? result.data : [];
      for (const ticket of tickets) {
        if (ticket.status === 'ok') sent += 1;
        else {
          failed += 1;
          errors.push(ticket.message || ticket.details?.error || 'Expo push error');
        }
      }
    } catch (err) {
      failed += batch.length;
      errors.push(err.message);
    }
  }

  return { sent, failed, skipped: false, errors };
};

/**
 * Send push notifications through Firebase Cloud Messaging (optional).
 */
const sendFcmPush = async (tokens, { title, body, data = {} }) => {
  const uniqueTokens = [...new Set(tokens.filter((t) => typeof t === 'string' && t.trim().length > 10))];
  if (!uniqueTokens.length) {
    return { sent: 0, failed: 0, skipped: true, errors: [] };
  }

  const app = initFirebaseIfConfigured();
  if (!app) {
    return { sent: 0, failed: 0, skipped: true, errors: ['FCM not configured'] };
  }

  try {
    const admin = require('firebase-admin');
    const stringData = Object.entries(data || {}).reduce((acc, [key, value]) => {
      acc[key] = typeof value === 'string' ? value : JSON.stringify(value);
      return acc;
    }, {});

    let sent = 0;
    let failed = 0;
    const errors = [];

    for (const batch of chunkArray(uniqueTokens, 500)) {
      const resp = await admin.messaging(app).sendEachForMulticast({
        tokens: batch,
        notification: { title, body },
        data: stringData,
        android: { priority: 'high', notification: { channelId: 'default' } },
        apns: { payload: { aps: { sound: 'default' } } },
      });
      sent += resp.successCount;
      failed += resp.failureCount;
      resp.responses.forEach((r) => {
        if (!r.success && r.error) errors.push(r.error.message);
      });
    }

    return { sent, failed, skipped: false, errors };
  } catch (err) {
    return { sent: 0, failed: uniqueTokens.length, skipped: false, errors: [err.message] };
  }
};

/**
 * Collects unique Expo and FCM tokens from a User document.
 */
const extractUserTokens = (user) => {
  const expoTokens = new Set();
  const fcmTokens = new Set();

  if (user?.expoPushToken) expoTokens.add(user.expoPushToken);
  if (user?.fcmToken) fcmTokens.add(user.fcmToken);

  if (Array.isArray(user?.pushTokens)) {
    for (const entry of user.pushTokens) {
      if (entry.type === 'expo' && entry.token) expoTokens.add(entry.token);
      if (entry.type === 'fcm' && entry.token) fcmTokens.add(entry.token);
    }
  }

  return {
    expoTokens: [...expoTokens],
    fcmTokens: [...fcmTokens],
  };
};

const sendToUser = async (user, payload) => {
  const { expoTokens, fcmTokens } = extractUserTokens(user);
  if (!expoTokens.length && !fcmTokens.length) {
    return { pushStatus: 'skipped', pushChannel: 'none', pushError: 'No device tokens registered' };
  }

  const results = [];
  let channel = 'none';

  if (expoTokens.length && fcmTokens.length) channel = 'both';
  else if (expoTokens.length) channel = 'expo';
  else if (fcmTokens.length) channel = 'fcm';

  let totalSent = 0;
  let totalFailed = 0;
  const errors = [];

  if (expoTokens.length) {
    const res = await sendExpoPush(expoTokens, payload);
    totalSent += res.sent;
    totalFailed += res.failed;
    errors.push(...res.errors);
    results.push(res);
  }

  if (fcmTokens.length) {
    const res = await sendFcmPush(fcmTokens, payload);
    if (!res.skipped) {
      totalSent += res.sent;
      totalFailed += res.failed;
      errors.push(...res.errors);
    }
    results.push(res);
  }

  let pushStatus = 'skipped';
  if (totalSent > 0) pushStatus = 'sent';
  else if (totalFailed > 0) pushStatus = 'failed';

  return {
    pushStatus,
    pushChannel: channel,
    pushError: errors.slice(0, 3).join('; '),
  };
};

module.exports = {
  initFirebaseIfConfigured,
  isValidExpoToken,
  sendExpoPush,
  sendFcmPush,
  extractUserTokens,
  sendToUser,
};
