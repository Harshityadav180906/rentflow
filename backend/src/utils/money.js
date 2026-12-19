const roundMoney = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

const formatINR = (amount, { showDecimals = false } = {}) => {
  const num = roundMoney(amount);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
};

/**
 * PDF-safe INR string using "Rs." when standard Helvetica font is used
 * (Helvetica does not include the Unicode ₹ glyph in PDFKit built-in fonts).
 */
const formatPdfINR = (amount) => {
  const num = roundMoney(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
  return `Rs. ${formatted}`;
};

const calculateLateFee = (daysOverdue, config = {}) => {
  const {
    enabled = false,
    type = 'flat',
    amount = 0,
    graceDays = 0,
  } = config;

  if (!enabled || !amount || daysOverdue <= graceDays) {
    return 0;
  }

  if (type === 'per_day') {
    const chargeableDays = daysOverdue - graceDays;
    return roundMoney(chargeableDays * amount);
  }

  return roundMoney(amount);
};

module.exports = {
  roundMoney,
  formatINR,
  formatPdfINR,
  calculateLateFee,
};
