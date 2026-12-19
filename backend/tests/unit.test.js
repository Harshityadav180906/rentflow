const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');

const { roundMoney, formatINR, formatPdfINR, calculateLateFee } = require('../src/utils/money');
const {
  getMonthKey,
  parseMonthKey,
  formatMonthLabel,
  buildDueDate,
  diffCalendarDays,
  getPreviousMonthKey,
} = require('../src/utils/dateUtils');
const { isValidExpoToken } = require('../src/services/pushService');
const createApp = require('../src/app');

test('money utils: rounding and INR formatting', () => {
  assert.equal(roundMoney(100.1 + 200.2), 300.3);
  assert.equal(roundMoney('invalid'), 0);
  assert.match(formatINR(12500), /12,500/);
  assert.equal(formatPdfINR(12500), 'Rs. 12,500.00');
});

test('late fee calculation: grace period, flat, and per_day', () => {
  const flatConfig = { enabled: true, type: 'flat', amount: 500, graceDays: 3 };
  assert.equal(calculateLateFee(0, flatConfig), 0);
  assert.equal(calculateLateFee(3, flatConfig), 0);
  assert.equal(calculateLateFee(4, flatConfig), 500);
  assert.equal(calculateLateFee(10, flatConfig), 500);

  const perDayConfig = { enabled: true, type: 'per_day', amount: 100, graceDays: 2 };
  assert.equal(calculateLateFee(2, perDayConfig), 0);
  assert.equal(calculateLateFee(5, perDayConfig), 300);

  const disabledConfig = { enabled: false, type: 'flat', amount: 500, graceDays: 0 };
  assert.equal(calculateLateFee(10, disabledConfig), 0);
});

test('date utils: month keys, due dates, and calendar day diff', () => {
  assert.equal(getMonthKey(2026, 3), '2026-03');
  assert.deepEqual(parseMonthKey('2026-12'), { year: 2026, month: 12 });
  assert.equal(parseMonthKey('2026-13'), null);
  assert.equal(formatMonthLabel('2026-12'), 'December 2026');
  assert.equal(getPreviousMonthKey('2026-01'), '2025-12');

  const due = buildDueDate(2026, 2, 31);
  assert.equal(due.getUTCDate(), 28); // Clamped for February

  const ref = new Date('2026-12-08T05:00:00Z'); // 10:30 AM IST on Dec 8
  const dueDec5 = new Date('2026-12-05T00:00:00Z');
  assert.equal(diffCalendarDays(dueDec5, ref, 'Asia/Kolkata'), 3);
  const dueDec11 = new Date('2026-12-11T00:00:00Z');
  assert.equal(diffCalendarDays(dueDec11, ref, 'Asia/Kolkata'), -3);
});

test('pushService: validates Expo push token formats', () => {
  assert.equal(isValidExpoToken('ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]'), true);
  assert.equal(isValidExpoToken('ExpoPushToken[abc123]'), true);
  assert.equal(isValidExpoToken('fcm-raw-token-abc123'), false);
  assert.equal(isValidExpoToken(''), false);
});

test('PDF receipt generator creates valid non-empty PDF file', async () => {
  const { generateRentReceiptPdf } = require('../src/services/pdfService');
  const AppSettings = require('../src/models/AppSettings');

  // Stub AppSettings.getSingleton for offline unit test
  const original = AppSettings.getSingleton;
  AppSettings.getSingleton = async () => ({
    propertyBrandName: 'RentFlow Residences',
    landlordName: 'Test Landlord',
    landlordPhone: '9876543210',
    landlordEmail: 'owner@rentflow.in',
    landlordAddress: 'Bengaluru, India',
    receiptTerms: 'Computer-generated receipt.',
  });

  try {
    const result = await generateRentReceiptPdf({
      bill: {
        billNumber: 'RF-202612-101',
        receiptNumber: 'RF-UNIT-TEST-001',
        billingMonth: '2026-12',
        dueDate: new Date('2026-12-05'),
        baseRent: 14500,
        electricity: { previousReading: 1200, currentReading: 1320, units: 120, ratePerUnit: 8, amount: 960 },
        water: { previousReading: 140, currentReading: 148, units: 8, ratePerUnit: 40, amount: 320 },
        otherCharges: [],
        lateFee: 0,
        discount: 0,
        totalAmount: 15780,
        paidAmount: 15780,
        balanceDue: 0,
        paidAt: new Date('2026-12-04'),
      },
      payment: {
        receiptNumber: 'RF-UNIT-TEST-001',
        method: 'UPI',
        utrNumber: 'UTR1234567890',
        amount: 15780,
        paymentDate: new Date('2026-12-04'),
        verifiedAt: new Date('2026-12-04'),
      },
      tenant: { user: { name: 'Ananya Verma', phone: '9812345678', email: 'ananya@example.com' } },
      room: { roomNumber: '101' },
      floor: { label: '1st Floor' },
      building: { name: 'Sunrise Heights', address: '42 Indiranagar, Bengaluru' },
    });

    assert.ok(fs.existsSync(result.filePath), 'PDF file should exist');
    const stats = fs.statSync(result.filePath);
    assert.ok(stats.size > 1000, 'PDF file should be non-empty');
    const header = fs.readFileSync(result.filePath).subarray(0, 5).toString();
    assert.equal(header, '%PDF-');

    // Cleanup test artifact
    fs.unlinkSync(result.filePath);
  } finally {
    AppSettings.getSingleton = original;
  }
});

test('Express app mounts health endpoint and protects private routes', async () => {
  const app = createApp();
  const server = app.listen(0);
  const port = server.address().port;

  try {
    const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.success, true);
    assert.equal(healthJson.service, 'RentFlow API');

    const protectedRes = await fetch(`http://127.0.0.1:${port}/api/bills`);
    assert.equal(protectedRes.status, 401);

    const iotRes = await fetch(`http://127.0.0.1:${port}/api/meters/auto-reading`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ meterId: 'ELEC-101', readingValue: 100 }),
    });
    assert.equal(iotRes.status, 401);

    const notFoundRes = await fetch(`http://127.0.0.1:${port}/api/non-existent`);
    assert.equal(notFoundRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
