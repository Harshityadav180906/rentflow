const Building = require('../models/Building');
const Room = require('../models/Room');
const TenantProfile = require('../models/TenantProfile');
const Bill = require('../models/Bill');
const Payment = require('../models/Payment');
const MaintenanceTicket = require('../models/MaintenanceTicket');
const Notice = require('../models/Notice');
const Notification = require('../models/Notification');
const AppSettings = require('../models/AppSettings');
const asyncHandler = require('../utils/asyncHandler');
const { roundMoney } = require('../utils/money');
const {
  getDatePartsInTz,
  getMonthKey,
  getPreviousMonthKey,
  formatShortMonthLabel,
} = require('../utils/dateUtils');
const env = require('../config/env');

// GET /api/dashboard/admin
const getAdminDashboard = asyncHandler(async (_req, res) => {
  const tzNow = getDatePartsInTz(new Date(), env.timezone);
  const currentMonth = getMonthKey(tzNow.year, tzNow.month);

  // Build last 6 month keys
  const last6Months = [];
  let cursor = currentMonth;
  for (let i = 0; i < 6; i += 1) {
    last6Months.unshift(cursor);
    cursor = getPreviousMonthKey(cursor);
  }

  const [
    totalBuildings,
    roomStatsRaw,
    activeTenants,
    thisMonthPaymentsAgg,
    allTimePaymentsAgg,
    pendingBillsAgg,
    overdueBillsAgg,
    pendingPaymentsCount,
    openTicketsCount,
    inProgressTicketsCount,
    unreadNotifications,
    monthlyTrendRaw,
    recentPayments,
    recentTickets,
    recentBills,
  ] = await Promise.all([
    Building.countDocuments({ isActive: true }),
    Room.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    TenantProfile.countDocuments({ status: { $in: ['Active', 'NoticePeriod'] } }),
    Payment.aggregate([
      {
        $match: {
          status: 'Approved',
          paymentDate: {
            $gte: new Date(Date.UTC(tzNow.year, tzNow.month - 1, 1)),
            $lt: new Date(Date.UTC(tzNow.year, tzNow.month, 1)),
          },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: { status: 'Approved' } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Bill.aggregate([
      {
        $match: {
          status: { $in: ['Unpaid', 'PendingVerification', 'PartiallyPaid', 'Overdue'] },
          balanceDue: { $gt: 0 },
        },
      },
      { $group: { _id: null, total: { $sum: '$balanceDue' }, count: { $sum: 1 } } },
    ]),
    Bill.aggregate([
      { $match: { status: 'Overdue', balanceDue: { $gt: 0 } } },
      { $group: { _id: null, total: { $sum: '$balanceDue' }, count: { $sum: 1 } } },
    ]),
    Payment.countDocuments({ status: 'Pending' }),
    MaintenanceTicket.countDocuments({ status: 'Open' }),
    MaintenanceTicket.countDocuments({ status: 'In Progress' }),
    Notification.countDocuments({ user: _req.user._id, isRead: false }),
    Bill.aggregate([
      { $match: { billingMonth: { $in: last6Months } } },
      {
        $group: {
          _id: '$billingMonth',
          billed: { $sum: '$totalAmount' },
          collected: { $sum: '$paidAmount' },
          pending: { $sum: '$balanceDue' },
        },
      },
    ]),
    Payment.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('user', 'name email phone')
      .populate('room', 'roomNumber')
      .populate('building', 'name code')
      .populate('bill', 'billNumber billingMonth'),
    MaintenanceTicket.find({ status: { $in: ['Open', 'In Progress'] } })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('user', 'name phone')
      .populate('room', 'roomNumber')
      .populate('building', 'name code'),
    Bill.find({ billingMonth: currentMonth })
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('user', 'name email phone')
      .populate('room', 'roomNumber')
      .populate('building', 'name code'),
  ]);

  const roomCounts = { Occupied: 0, Vacant: 0, Maintenance: 0 };
  for (const row of roomStatsRaw) {
    if (row._id in roomCounts) roomCounts[row._id] = row.count;
  }
  const totalRooms = roomCounts.Occupied + roomCounts.Vacant + roomCounts.Maintenance;
  const occupancyRate = totalRooms > 0 ? roundMoney((roomCounts.Occupied / totalRooms) * 100) : 0;

  const trendMap = new Map(monthlyTrendRaw.map((row) => [row._id, row]));
  const monthlyRevenue = last6Months.map((monthKey) => {
    const row = trendMap.get(monthKey);
    return {
      month: monthKey,
      label: formatShortMonthLabel(monthKey),
      billed: roundMoney(row?.billed || 0),
      collected: roundMoney(row?.collected || 0),
      pending: roundMoney(row?.pending || 0),
    };
  });

  res.json({
    success: true,
    data: {
      currentMonth,
      summary: {
        totalCollectedThisMonth: roundMoney(thisMonthPaymentsAgg[0]?.total || 0),
        totalCollectedAllTime: roundMoney(allTimePaymentsAgg[0]?.total || 0),
        pendingRent: roundMoney(pendingBillsAgg[0]?.total || 0),
        pendingBillsCount: pendingBillsAgg[0]?.count || 0,
        overdueRent: roundMoney(overdueBillsAgg[0]?.total || 0),
        overdueBillsCount: overdueBillsAgg[0]?.count || 0,
        occupancyRate,
        totalBuildings,
        totalRooms,
        occupiedRooms: roomCounts.Occupied,
        vacantRooms: roomCounts.Vacant,
        maintenanceRooms: roomCounts.Maintenance,
        activeTenants,
        pendingPaymentApprovals: pendingPaymentsCount,
        openTickets: openTicketsCount,
        inProgressTickets: inProgressTicketsCount,
        totalUnresolvedTickets: openTicketsCount + inProgressTicketsCount,
        unreadNotifications,
      },
      monthlyRevenue,
      recentPayments,
      recentTickets,
      recentBills,
    },
  });
});

// GET /api/dashboard/tenant
const getTenantDashboard = asyncHandler(async (req, res) => {
  const profile = await TenantProfile.findOne({ user: req.user._id })
    .populate('building', 'name code address city state pincode electricityRatePerUnit waterRatePerUnit')
    .populate('floor', 'floorNumber label')
    .populate('room', 'roomNumber type baseRent securityDeposit electricityMeterId waterMeterId lastElectricityReading lastWaterReading');

  if (!profile) {
    return res.json({
      success: true,
      data: {
        profile: null,
        summary: {
          totalPending: 0,
          unpaidBillsCount: 0,
          openTickets: 0,
          unreadNotifications: 0,
          nextDueDate: null,
        },
        currentBill: null,
        recentBills: [],
        recentPayments: [],
        recentNotices: [],
        paymentInfo: null,
      },
    });
  }

  const now = new Date();
  const [
    unpaidBills,
    recentBills,
    recentPayments,
    openTicketsCount,
    unreadNotifications,
    recentNotices,
    settings,
  ] = await Promise.all([
    Bill.find({
      tenant: profile._id,
      status: { $in: ['Unpaid', 'PendingVerification', 'PartiallyPaid', 'Overdue'] },
      balanceDue: { $gt: 0 },
    }).sort({ dueDate: 1 }),
    Bill.find({ tenant: profile._id }).sort({ billingMonth: -1 }).limit(6),
    Payment.find({ tenant: profile._id })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('bill', 'billNumber billingMonth'),
    MaintenanceTicket.countDocuments({
      tenant: profile._id,
      status: { $in: ['Open', 'In Progress'] },
    }),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
    Notice.find({
      isActive: true,
      $or: [{ building: null }, { building: profile.building._id }],
      $and: [{ $or: [{ expiresAt: null }, { expiresAt: { $gte: now } }] }],
    })
      .sort({ isPinned: -1, createdAt: -1 })
      .limit(5),
    AppSettings.getSingleton(),
  ]);

  const totalPending = roundMoney(unpaidBills.reduce((sum, b) => sum + (b.balanceDue || 0), 0));
  const currentBill = unpaidBills[0] || recentBills[0] || null;

  return res.json({
    success: true,
    data: {
      profile,
      summary: {
        totalPending,
        unpaidBillsCount: unpaidBills.length,
        openTickets: openTicketsCount,
        unreadNotifications,
        nextDueDate: unpaidBills[0]?.dueDate || null,
        monthlyRent: profile.rentAmount,
      },
      currentBill,
      recentBills,
      recentPayments,
      recentNotices,
      paymentInfo: {
        propertyBrandName: settings.propertyBrandName,
        upiId: settings.upiId,
        upiPayeeName: settings.upiPayeeName,
        upiQrCodeUrl: settings.upiQrCode?.url || '',
        landlordPhone: settings.landlordPhone,
      },
    },
  });
});

module.exports = {
  getAdminDashboard,
  getTenantDashboard,
};
