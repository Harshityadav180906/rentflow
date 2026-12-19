export const formatINR = (amount, { decimals = false } = {}) => {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(dateStr));
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateStr));
};

export const formatMonthLabel = (monthKey) => {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || '—';
  const [y, m] = monthKey.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(
    new Date(y, m - 1, 1)
  );
};

export const getCurrentMonthKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const getInitials = (name = '') => {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'RF'
  );
};

export const getStatusTone = (status = '') => {
  const map = {
    Paid: 'success',
    Approved: 'success',
    Occupied: 'success',
    Active: 'success',
    Verified: 'success',
    Resolved: 'success',
    Vacant: 'accent',
    'In Progress': 'info',
    Submitted: 'info',
    PendingVerification: 'warning',
    Pending: 'warning',
    PartiallyPaid: 'warning',
    Maintenance: 'warning',
    NoticePeriod: 'warning',
    Unpaid: 'neutral',
    Overdue: 'danger',
    Rejected: 'danger',
    Open: 'danger',
    Urgent: 'danger',
    High: 'warning',
    Important: 'warning',
    Medium: 'info',
    Low: 'neutral',
    Normal: 'neutral',
    MovedOut: 'neutral',
    Waived: 'neutral',
  };
  return map[status] || 'neutral';
};
