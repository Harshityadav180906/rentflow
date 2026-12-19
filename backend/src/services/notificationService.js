const Notification = require('../models/Notification');
const User = require('../models/User');
const TenantProfile = require('../models/TenantProfile');
const pushService = require('./pushService');
const { formatINR } = require('../utils/money');
const { formatMonthLabel, formatDisplayDate } = require('../utils/dateUtils');

/**
 * Persists an in-app notification and dispatches mobile push notification.
 */
const createAndSend = async ({ userId, user: userDoc = null, title, body, type = 'system', data = {} }) => {
  const user = userDoc || (await User.findById(userId).select('expoPushToken fcmToken pushTokens isActive'));
  if (!user || !user.isActive) return null;

  const notification = await Notification.create({
    user: user._id,
    title,
    body,
    type,
    data,
    pushStatus: 'pending',
  });

  try {
    const pushResult = await pushService.sendToUser(user, {
      title,
      body,
      data: { ...data, type, notificationId: notification._id.toString() },
    });

    notification.pushStatus = pushResult.pushStatus;
    notification.pushChannel = pushResult.pushChannel;
    notification.pushError = pushResult.pushError || '';
    await notification.save();
  } catch (err) {
    notification.pushStatus = 'failed';
    notification.pushError = err.message;
    await notification.save();
  }

  return notification;
};

const notifyAdmins = async ({ title, body, type = 'system', data = {} }) => {
  const admins = await User.find({ role: 'admin', isActive: true }).select(
    'expoPushToken fcmToken pushTokens isActive'
  );
  const results = await Promise.all(
    admins.map((admin) =>
      createAndSend({
        user: admin,
        title,
        body,
        type,
        data,
      })
    )
  );
  return results.filter(Boolean);
};

// --- Smart Trigger Helpers ---

const notifyBillGenerated = async (bill, roomNumber = '') => {
  const monthLabel = formatMonthLabel(bill.billingMonth);
  const dueStr = formatDisplayDate(bill.dueDate);
  const unitSuffix = roomNumber ? ` (${roomNumber})` : '';

  return createAndSend({
    userId: bill.user,
    type: 'bill_generated',
    title: `New Bill Generated – ${monthLabel}`,
    body: `Your rent & utility bill${unitSuffix} of ${formatINR(bill.totalAmount)} is ready. Due by ${dueStr}.`,
    data: {
      billId: bill._id.toString(),
      billNumber: bill.billNumber,
      billingMonth: bill.billingMonth,
      totalAmount: bill.totalAmount,
    },
  });
};

const notifyRentDueReminder = async (bill, daysBefore) => {
  const monthLabel = formatMonthLabel(bill.billingMonth);
  const dueStr = formatDisplayDate(bill.dueDate);

  if (daysBefore === 3) {
    return createAndSend({
      userId: bill.user,
      type: 'rent_due_3d',
      title: `Rent Due in 3 Days – ${monthLabel}`,
      body: `Friendly reminder: ${formatINR(bill.balanceDue)} is due on ${dueStr}. Please pay via UPI and upload proof.`,
      data: { billId: bill._id.toString(), billNumber: bill.billNumber },
    });
  }

  return createAndSend({
    userId: bill.user,
    type: 'rent_due_today',
    title: `Rent Due Today – ${monthLabel}`,
    body: `Your rent bill (${bill.billNumber}) of ${formatINR(bill.balanceDue)} is due today (${dueStr}).`,
    data: { billId: bill._id.toString(), billNumber: bill.billNumber },
  });
};

const notifyOverdueAlert = async (bill, daysOverdue, lateFeeAmount = 0) => {
  const monthLabel = formatMonthLabel(bill.billingMonth);
  const type = daysOverdue >= 5 ? 'rent_overdue_5d' : 'rent_overdue_1d';
  const lateFeeMsg =
    lateFeeAmount > 0 ? ` Late fee of ${formatINR(lateFeeAmount)} applies.` : '';

  return createAndSend({
    userId: bill.user,
    type,
    title:
      daysOverdue >= 5
        ? `Urgent: Rent Overdue by ${daysOverdue} Days`
        : `Overdue Notice: Rent Pending – ${monthLabel}`,
    body: `Your bill ${bill.billNumber} of ${formatINR(bill.balanceDue)} is overdue by ${daysOverdue} day(s).${lateFeeMsg} Please settle immediately.`,
    data: {
      billId: bill._id.toString(),
      billNumber: bill.billNumber,
      daysOverdue,
      lateFee: lateFeeAmount,
    },
  });
};

const notifyPaymentSubmitted = async (payment, tenantName, roomNumber) => {
  return notifyAdmins({
    type: 'payment_submitted',
    title: 'New Payment Proof Submitted',
    body: `${tenantName} (${roomNumber}) uploaded proof for ${formatINR(payment.amount)} via ${payment.method}. UTR: ${payment.utrNumber || 'N/A'}.`,
    data: {
      paymentId: payment._id.toString(),
      billId: payment.bill.toString(),
      amount: payment.amount,
    },
  });
};

const notifyPaymentStatus = async (payment, status, reason = '') => {
  const isApproved = status === 'Approved';
  return createAndSend({
    userId: payment.user,
    type: isApproved ? 'payment_approved' : 'payment_rejected',
    title: isApproved ? 'Payment Approved – Receipt Ready' : 'Payment Proof Rejected',
    body: isApproved
      ? `Your payment of ${formatINR(payment.amount)} has been verified and approved. Receipt ${payment.receiptNumber || ''} is ready to download.`
      : `Your payment proof of ${formatINR(payment.amount)} was rejected.${reason ? ` Reason: ${reason}` : ' Please re-submit valid proof.'}`,
    data: {
      paymentId: payment._id.toString(),
      billId: payment.bill.toString(),
      receiptNumber: payment.receiptNumber || '',
      status,
    },
  });
};

const notifyTicketCreated = async (ticket, tenantName, roomNumber) => {
  return notifyAdmins({
    type: 'ticket_created',
    title: `New ${ticket.category} Ticket (${ticket.priority})`,
    body: `${tenantName} (${roomNumber}): ${ticket.title}`,
    data: {
      ticketId: ticket._id.toString(),
      ticketNumber: ticket.ticketNumber,
      category: ticket.category,
    },
  });
};

const notifyTicketUpdated = async (ticket, newStatus, note = '') => {
  return createAndSend({
    userId: ticket.user,
    type: 'ticket_updated',
    title: `Maintenance Ticket ${newStatus}`,
    body: `Your ticket ${ticket.ticketNumber} ("${ticket.title}") is now ${newStatus}.${note ? ` Note: ${note}` : ''}`,
    data: {
      ticketId: ticket._id.toString(),
      ticketNumber: ticket.ticketNumber,
      status: newStatus,
    },
  });
};

const broadcastNotice = async (notice) => {
  const filter = { status: { $in: ['Active', 'NoticePeriod'] } };
  if (notice.building) filter.building = notice.building;

  const profiles = await TenantProfile.find(filter).populate(
    'user',
    'expoPushToken fcmToken pushTokens isActive'
  );

  const uniqueUsers = new Map();
  for (const profile of profiles) {
    if (profile.user && profile.user.isActive) {
      uniqueUsers.set(profile.user._id.toString(), profile.user);
    }
  }

  const snippet = notice.body.length > 140 ? `${notice.body.slice(0, 137)}...` : notice.body;

  const results = await Promise.all(
    [...uniqueUsers.values()].map((user) =>
      createAndSend({
        user,
        type: 'notice_broadcast',
        title: `Notice: ${notice.title}`,
        body: snippet,
        data: {
          noticeId: notice._id.toString(),
          category: notice.category,
          priority: notice.priority,
        },
      })
    )
  );

  return {
    recipientsCount: results.filter(Boolean).length,
  };
};

module.exports = {
  createAndSend,
  notifyAdmins,
  notifyBillGenerated,
  notifyRentDueReminder,
  notifyOverdueAlert,
  notifyPaymentSubmitted,
  notifyPaymentStatus,
  notifyTicketCreated,
  notifyTicketUpdated,
  broadcastNotice,
};
