const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Building = require('../models/Building');
const Floor = require('../models/Floor');
const Room = require('../models/Room');
const TenantProfile = require('../models/TenantProfile');
const Notice = require('../models/Notice');
const MaintenanceTicket = require('../models/MaintenanceTicket');
const AppSettings = require('../models/AppSettings');
const meterService = require('../services/meterService');
const billingService = require('../services/billingService');
const { getDatePartsInTz, getMonthKey } = require('../utils/dateUtils');

const seed = async () => {
  await connectDB();
  console.log('[Seed] Seeding RentFlow database...');

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@rentflow.in').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';

  // 1. Admin User
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: process.env.SEED_ADMIN_NAME || 'Rajesh Sharma',
      email: adminEmail,
      phone: process.env.SEED_ADMIN_PHONE || '9876543210',
      password: adminPassword,
      role: 'admin',
    });
    console.log(`[Seed] Created Admin: ${admin.email}`);
  } else {
    console.log(`[Seed] Admin already exists: ${admin.email}`);
  }

  // 2. App Settings
  const settings = await AppSettings.getSingleton();
  if (!settings.landlordEmail) {
    settings.propertyBrandName = 'RentFlow Residences';
    settings.landlordName = admin.name;
    settings.landlordEmail = admin.email;
    settings.landlordPhone = admin.phone;
    settings.landlordAddress = '42 Indiranagar 100 Feet Rd, Bengaluru, Karnataka 560038';
    settings.upiId = 'rentflow@icici';
    settings.upiPayeeName = 'RentFlow Properties';
    await settings.save();
    console.log('[Seed] Initialized AppSettings.');
  }

  // 3. Building, Floors, and Rooms
  let building = await Building.findOne({ code: 'SRH' });
  if (!building) {
    building = await Building.create({
      name: 'Sunrise Heights',
      code: 'SRH',
      address: '42 Indiranagar 100 Feet Rd',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
      totalFloors: 2,
      electricityRatePerUnit: 8,
      waterRatePerUnit: 40,
      defaultDueDay: 5,
      amenities: ['Power Backup', 'CCTV', 'High-Speed Wi-Fi', 'Two-Wheeler Parking', 'RO Water'],
    });
    console.log(`[Seed] Created Building: ${building.name}`);
  }

  const ensureFloor = async (floorNumber, label) => {
    let floor = await Floor.findOne({ building: building._id, floorNumber });
    if (!floor) {
      floor = await Floor.create({ building: building._id, floorNumber, label });
    }
    return floor;
  };

  const floor1 = await ensureFloor(1, '1st Floor');
  const floor2 = await ensureFloor(2, '2nd Floor');

  const ensureRoom = async (data) => {
    let room = await Room.findOne({ building: building._id, roomNumber: data.roomNumber });
    if (!room) {
      room = await Room.create({ building: building._id, ...data });
    }
    return room;
  };

  const room101 = await ensureRoom({
    floor: floor1._id,
    roomNumber: '101',
    type: '1BHK',
    areaSqFt: 580,
    baseRent: 14500,
    securityDeposit: 40000,
    status: 'Vacant',
    electricityMeterId: 'ELEC-SRH-101',
    waterMeterId: 'WTR-SRH-101',
    lastElectricityReading: 1200,
    lastWaterReading: 140,
  });

  const room102 = await ensureRoom({
    floor: floor1._id,
    roomNumber: '102',
    type: '2BHK',
    areaSqFt: 920,
    baseRent: 22000,
    securityDeposit: 60000,
    status: 'Vacant',
    electricityMeterId: 'ELEC-SRH-102',
    waterMeterId: 'WTR-SRH-102',
    lastElectricityReading: 2450,
    lastWaterReading: 210,
  });

  await ensureRoom({
    floor: floor2._id,
    roomNumber: '201',
    type: '1RK',
    areaSqFt: 380,
    baseRent: 9500,
    securityDeposit: 25000,
    status: 'Vacant',
    electricityMeterId: 'ELEC-SRH-201',
    waterMeterId: 'WTR-SRH-201',
    lastElectricityReading: 820,
    lastWaterReading: 95,
  });

  await ensureRoom({
    floor: floor2._id,
    roomNumber: '202',
    type: '1BHK',
    areaSqFt: 600,
    baseRent: 15000,
    securityDeposit: 45000,
    status: 'Maintenance',
    electricityMeterId: 'ELEC-SRH-202',
    waterMeterId: 'WTR-SRH-202',
    lastElectricityReading: 500,
    lastWaterReading: 60,
    notes: 'Bathroom tiling repaint in progress.',
  });

  // 4. Sample Tenant
  const tenantEmail = 'ananya.verma@example.com';
  let tenantUser = await User.findOne({ email: tenantEmail });
  let tenantProfile = tenantUser
    ? await TenantProfile.findOne({ user: tenantUser._id })
    : null;

  if (!tenantUser) {
    tenantUser = await User.create({
      name: 'Ananya Verma',
      email: tenantEmail,
      phone: '9812345678',
      password: 'Tenant@12345',
      role: 'tenant',
    });
  }

  if (!tenantProfile) {
    tenantProfile = await TenantProfile.create({
      user: tenantUser._id,
      building: building._id,
      floor: floor1._id,
      room: room101._id,
      moveInDate: new Date('2026-06-01'),
      rentAmount: room101.baseRent,
      securityDeposit: room101.securityDeposit,
      dueDay: 5,
      emergencyContact: {
        name: 'Suresh Verma',
        relation: 'Father',
        phone: '9811122233',
      },
      idType: 'Aadhaar',
      idNumber: 'XXXX-XXXX-4521',
      documents: {
        policeVerification: { status: 'Verified', verifiedAt: new Date('2026-06-15') },
      },
      status: 'Active',
    });

    room101.status = 'Occupied';
    room101.currentTenant = tenantProfile._id;
    await room101.save();

    console.log(`[Seed] Created Tenant: ${tenantUser.email} -> Room ${room101.roomNumber}`);
  }

  // Second Tenant in 102
  const tenant2Email = 'rohan.kulkarni@example.com';
  let tenant2User = await User.findOne({ email: tenant2Email });
  let tenant2Profile = tenant2User
    ? await TenantProfile.findOne({ user: tenant2User._id })
    : null;

  if (!tenant2User) {
    tenant2User = await User.create({
      name: 'Rohan Kulkarni',
      email: tenant2Email,
      phone: '9898765432',
      password: 'Tenant@12345',
      role: 'tenant',
    });
  }

  if (!tenant2Profile) {
    tenant2Profile = await TenantProfile.create({
      user: tenant2User._id,
      building: building._id,
      floor: floor1._id,
      room: room102._id,
      moveInDate: new Date('2026-08-01'),
      rentAmount: room102.baseRent,
      securityDeposit: room102.securityDeposit,
      dueDay: 5,
      emergencyContact: {
        name: 'Meera Kulkarni',
        relation: 'Mother',
        phone: '9822233344',
      },
      idType: 'PAN',
      idNumber: 'ABCDE1234F',
      documents: {
        policeVerification: { status: 'Pending' },
      },
      status: 'Active',
    });

    room102.status = 'Occupied';
    room102.currentTenant = tenant2Profile._id;
    await room102.save();

    console.log(`[Seed] Created Tenant: ${tenant2User.email} -> Room ${room102.roomNumber}`);
  }

  // 5. Current Month Meter Readings & Bills
  const tzNow = getDatePartsInTz(new Date(), env.timezone);
  const currentMonth = getMonthKey(tzNow.year, tzNow.month);

  if (room101.lastElectricityReading <= 1200) {
    await meterService.recordReading({
      roomId: room101._id,
      utilityType: 'electricity',
      previousReading: 1200,
      currentReading: 1320,
      billingMonth: currentMonth,
      source: 'manual',
      recordedBy: admin._id,
      notes: 'Seeded reading',
    });
    await meterService.recordReading({
      roomId: room101._id,
      utilityType: 'water',
      previousReading: 140,
      currentReading: 148,
      billingMonth: currentMonth,
      source: 'manual',
      recordedBy: admin._id,
    });
  }

  if (room102.lastElectricityReading <= 2450) {
    await meterService.recordReading({
      roomId: room102._id,
      utilityType: 'electricity',
      previousReading: 2450,
      currentReading: 2635,
      billingMonth: currentMonth,
      source: 'iot',
      deviceId: 'ELEC-SRH-102',
      notes: 'Smart meter seed reading',
    });
  }

  await billingService.generateMonthlyBillsForAll({
    billingMonth: currentMonth,
    generatedBy: 'manual',
    sendNotification: false,
  });

  // 6. Sample Notice
  const noticeExists = await Notice.exists({ title: /Water Tank Cleaning/i });
  if (!noticeExists) {
    await Notice.create({
      title: 'Scheduled Water Tank Cleaning',
      body: 'Overhead water tanks in Sunrise Heights will be cleaned this Sunday between 10:00 AM and 1:00 PM. Please store sufficient water in advance.',
      category: 'Maintenance',
      priority: 'Important',
      building: building._id,
      isPinned: true,
      createdBy: admin._id,
    });
  }

  // 7. Sample Maintenance Ticket
  const ticketExists = await MaintenanceTicket.exists({ ticketNumber: 'TKT-SEED-001' });
  if (!ticketExists) {
    await MaintenanceTicket.create({
      ticketNumber: 'TKT-SEED-001',
      tenant: tenantProfile._id,
      user: tenantUser._id,
      building: building._id,
      floor: floor1._id,
      room: room101._id,
      category: 'Plumbing',
      priority: 'Medium',
      title: 'Kitchen sink faucet dripping slowly',
      description: 'The kitchen sink tap drips continuously even when turned tightly closed.',
      status: 'Open',
      statusHistory: [
        { status: 'Open', note: 'Ticket raised by tenant', updatedBy: tenantUser._id },
      ],
    });
  }

  console.log('--------------------------------------------------');
  console.log('[Seed] Done! Demo credentials:');
  console.log(`  Admin  : ${adminEmail} / ${adminPassword}`);
  console.log(`  Tenant : ${tenantEmail} / Tenant@12345`);
  console.log(`  Tenant : ${tenant2Email} / Tenant@12345`);
  console.log('--------------------------------------------------');

  await disconnectDB();
};

seed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
