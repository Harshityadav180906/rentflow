const User = require('../models/User');
const TenantProfile = require('../models/TenantProfile');
const Room = require('../models/Room');
const Bill = require('../models/Bill');
const Payment = require('../models/Payment');
const MaintenanceTicket = require('../models/MaintenanceTicket');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { uploadFile, deleteFile } = require('../services/storageService');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

const populateTenant = (query) =>
  query
    .populate('user', 'name email phone avatarUrl isActive lastLoginAt')
    .populate('building', 'name code address city state pincode electricityRatePerUnit waterRatePerUnit defaultDueDay')
    .populate('floor', 'floorNumber label')
    .populate('room', 'roomNumber type baseRent securityDeposit status electricityMeterId waterMeterId lastElectricityReading lastWaterReading');

// GET /api/tenants/me (Tenant self profile)
const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await populateTenant(TenantProfile.findOne({ user: req.user._id }));
  if (!profile) throw ApiError.notFound('Tenant profile not found.');

  res.json({ success: true, data: profile });
});

// GET /api/tenants (Admin)
const listTenants = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 25);
  const filter = {};
  if (req.query.building) filter.building = req.query.building;
  if (req.query.floor) filter.floor = req.query.floor;
  if (req.query.status) filter.status = req.query.status;

  if (req.query.search) {
    const q = req.query.search.trim();
    const matchedUsers = await User.find({
      role: 'tenant',
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
      ],
    }).select('_id');
    const matchedRooms = await Room.find({
      roomNumber: { $regex: q, $options: 'i' },
    }).select('_id');

    filter.$or = [
      { user: { $in: matchedUsers.map((u) => u._id) } },
      { room: { $in: matchedRooms.map((r) => r._id) } },
    ];
  }

  const [tenants, total] = await Promise.all([
    populateTenant(
      TenantProfile.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
    ),
    TenantProfile.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: tenants,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

// GET /api/tenants/:id
const getTenantById = asyncHandler(async (req, res) => {
  const profile = await populateTenant(TenantProfile.findById(req.params.id));
  if (!profile) throw ApiError.notFound('Tenant not found.');

  // Ensure tenant can only view their own profile
  if (req.user.role === 'tenant' && profile.user._id.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden();
  }

  const [bills, payments, tickets] = await Promise.all([
    Bill.find({ tenant: profile._id }).sort({ billingMonth: -1 }).limit(12),
    Payment.find({ tenant: profile._id }).sort({ createdAt: -1 }).limit(12),
    MaintenanceTicket.find({ tenant: profile._id }).sort({ createdAt: -1 }).limit(10),
  ]);

  res.json({
    success: true,
    data: {
      profile,
      bills,
      payments,
      tickets,
    },
  });
});

// POST /api/tenants (Admin creates tenant account + assigns room)
const createTenant = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    phone,
    password,
    roomId,
    moveInDate,
    rentAmount,
    securityDeposit,
    dueDay,
    electricityRateOverride,
    waterRateOverride,
    emergencyContact,
    idType,
    idNumber,
    notes,
  } = req.body;

  const existingUser = await User.exists({ email: email.toLowerCase().trim() });
  if (existingUser) {
    throw ApiError.conflict('A user with this email already exists.');
  }

  const room = await Room.findById(roomId).populate('building');
  if (!room) throw ApiError.notFound('Selected room not found.');
  if (room.status === 'Occupied' || room.currentTenant) {
    throw ApiError.conflict(`Room ${room.roomNumber} is already occupied.`);
  }

  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    phone: phone ? phone.trim() : '',
    password,
    role: 'tenant',
    isActive: true,
  });

  let profile;
  try {
    profile = await TenantProfile.create({
      user: user._id,
      building: room.building._id,
      floor: room.floor,
      room: room._id,
      moveInDate: moveInDate ? new Date(moveInDate) : new Date(),
      rentAmount: rentAmount !== undefined ? Number(rentAmount) : room.baseRent,
      securityDeposit: securityDeposit !== undefined ? Number(securityDeposit) : room.securityDeposit,
      dueDay: dueDay || room.building?.defaultDueDay || 5,
      electricityRateOverride:
        electricityRateOverride !== undefined && electricityRateOverride !== ''
          ? Number(electricityRateOverride)
          : null,
      waterRateOverride:
        waterRateOverride !== undefined && waterRateOverride !== ''
          ? Number(waterRateOverride)
          : null,
      emergencyContact: emergencyContact || {},
      idType: idType || 'Aadhaar',
      idNumber: idNumber || '',
      notes: notes || '',
      status: 'Active',
    });

    room.status = 'Occupied';
    room.currentTenant = profile._id;
    await room.save();
  } catch (err) {
    // Roll back user creation if profile/room update fails
    await User.findByIdAndDelete(user._id);
    if (profile?._id) await TenantProfile.findByIdAndDelete(profile._id);
    throw err;
  }

  const populated = await populateTenant(TenantProfile.findById(profile._id));

  res.status(201).json({
    success: true,
    message: `Tenant account created and assigned to Room ${room.roomNumber}.`,
    data: populated,
  });
});

// PATCH /api/tenants/:id (Admin)
const updateTenant = asyncHandler(async (req, res) => {
  const profile = await TenantProfile.findById(req.params.id);
  if (!profile) throw ApiError.notFound('Tenant profile not found.');

  const user = await User.findById(profile.user);
  if (!user) throw ApiError.notFound('Linked user account not found.');

  const {
    name,
    phone,
    isActive,
    roomId,
    moveInDate,
    moveOutDate,
    rentAmount,
    securityDeposit,
    dueDay,
    electricityRateOverride,
    waterRateOverride,
    emergencyContact,
    idType,
    idNumber,
    status,
    notes,
  } = req.body;

  if (name !== undefined) user.name = String(name).trim();
  if (phone !== undefined) user.phone = String(phone).trim();
  if (isActive !== undefined) user.isActive = Boolean(isActive);
  await user.save();

  // Room transfer handling
  if (roomId && roomId !== profile.room.toString()) {
    const newRoom = await Room.findById(roomId);
    if (!newRoom) throw ApiError.notFound('Target room not found.');
    if (newRoom.status === 'Occupied' && newRoom.currentTenant?.toString() !== profile._id.toString()) {
      throw ApiError.conflict(`Target room ${newRoom.roomNumber} is already occupied.`);
    }

    const oldRoom = await Room.findById(profile.room);
    if (oldRoom && oldRoom.currentTenant?.toString() === profile._id.toString()) {
      oldRoom.status = 'Vacant';
      oldRoom.currentTenant = null;
      await oldRoom.save();
    }

    newRoom.status = 'Occupied';
    newRoom.currentTenant = profile._id;
    await newRoom.save();

    profile.building = newRoom.building;
    profile.floor = newRoom.floor;
    profile.room = newRoom._id;
  }

  if (moveInDate !== undefined) profile.moveInDate = new Date(moveInDate);
  if (moveOutDate !== undefined) profile.moveOutDate = moveOutDate ? new Date(moveOutDate) : null;
  if (rentAmount !== undefined) profile.rentAmount = Number(rentAmount);
  if (securityDeposit !== undefined) profile.securityDeposit = Number(securityDeposit);
  if (dueDay !== undefined) profile.dueDay = Number(dueDay);
  if (electricityRateOverride !== undefined) {
    profile.electricityRateOverride =
      electricityRateOverride === '' || electricityRateOverride === null
        ? null
        : Number(electricityRateOverride);
  }
  if (waterRateOverride !== undefined) {
    profile.waterRateOverride =
      waterRateOverride === '' || waterRateOverride === null
        ? null
        : Number(waterRateOverride);
  }
  if (emergencyContact !== undefined) {
    profile.emergencyContact = {
      name: emergencyContact.name ?? profile.emergencyContact?.name ?? '',
      relation: emergencyContact.relation ?? profile.emergencyContact?.relation ?? '',
      phone: emergencyContact.phone ?? profile.emergencyContact?.phone ?? '',
    };
  }
  if (idType !== undefined) profile.idType = idType;
  if (idNumber !== undefined) profile.idNumber = idNumber;
  if (notes !== undefined) profile.notes = notes;

  if (status !== undefined) {
    profile.status = status;
    if (status === 'MovedOut') {
      if (!profile.moveOutDate) profile.moveOutDate = new Date();
      const room = await Room.findById(profile.room);
      if (room && room.currentTenant?.toString() === profile._id.toString()) {
        room.status = 'Vacant';
        room.currentTenant = null;
        await room.save();
      }
    }
  }

  await profile.save();
  const populated = await populateTenant(TenantProfile.findById(profile._id));

  res.json({
    success: true,
    message: 'Tenant profile updated successfully.',
    data: populated,
  });
});

// POST /api/tenants/:id/documents/:docType (rentAgreement | idProof | policeVerification)
const uploadDocument = asyncHandler(async (req, res) => {
  const { id, docType } = req.params;
  const allowedDocs = ['rentAgreement', 'idProof', 'policeVerification'];
  if (!allowedDocs.includes(docType)) {
    throw ApiError.badRequest(`Invalid document type. Allowed: ${allowedDocs.join(', ')}`);
  }

  const profile = await TenantProfile.findById(id);
  if (!profile) throw ApiError.notFound('Tenant profile not found.');

  const isOwner = profile.user.toString() === req.user._id.toString();
  if (req.user.role !== 'admin' && !isOwner) {
    throw ApiError.forbidden();
  }

  if (!req.file) {
    throw ApiError.badRequest('Please attach a document file (PDF or image).');
  }

  const uploaded = await uploadFile(req.file, `documents/${docType}`);
  const prevPublicId = profile.documents?.[docType]?.publicId;
  const prevMime = profile.documents?.[docType]?.mimeType;

  if (docType === 'policeVerification') {
    profile.documents.policeVerification = {
      ...profile.documents.policeVerification.toObject?.(),
      status: req.user.role === 'admin' && req.body.status ? req.body.status : 'Submitted',
      url: uploaded.url,
      publicId: uploaded.publicId,
      fileName: uploaded.fileName,
      mimeType: uploaded.mimeType,
      uploadedAt: new Date(),
      remarks: req.body.remarks ?? profile.documents.policeVerification?.remarks ?? '',
    };
  } else {
    profile.documents[docType] = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      fileName: uploaded.fileName,
      mimeType: uploaded.mimeType,
      uploadedAt: new Date(),
    };
  }

  await profile.save();

  if (prevPublicId) {
    deleteFile(prevPublicId, prevMime).catch(() => {});
  }

  res.json({
    success: true,
    message: `${docType} uploaded successfully.`,
    data: profile.documents,
  });
});

// PATCH /api/tenants/:id/police-verification (Admin)
const updatePoliceVerification = asyncHandler(async (req, res) => {
  const { status, remarks } = req.body;
  const profile = await TenantProfile.findById(req.params.id);
  if (!profile) throw ApiError.notFound('Tenant profile not found.');

  profile.documents.policeVerification.status = status;
  if (remarks !== undefined) profile.documents.policeVerification.remarks = remarks;
  profile.documents.policeVerification.verifiedAt = status === 'Verified' ? new Date() : null;
  await profile.save();

  res.json({
    success: true,
    message: `Police verification status updated to ${status}.`,
    data: profile.documents.policeVerification,
  });
});

// DELETE /api/tenants/:id (Admin move-out / deactivate)
const deactivateTenant = asyncHandler(async (req, res) => {
  const profile = await TenantProfile.findById(req.params.id);
  if (!profile) throw ApiError.notFound('Tenant profile not found.');

  profile.status = 'MovedOut';
  profile.moveOutDate = profile.moveOutDate || new Date();
  await profile.save();

  const room = await Room.findById(profile.room);
  if (room && room.currentTenant?.toString() === profile._id.toString()) {
    room.status = 'Vacant';
    room.currentTenant = null;
    await room.save();
  }

  if (req.query.disableLogin !== 'false') {
    await User.findByIdAndUpdate(profile.user, { isActive: false });
  }

  res.json({
    success: true,
    message: 'Tenant moved out and room marked Vacant.',
  });
});

module.exports = {
  getMyProfile,
  listTenants,
  getTenantById,
  createTenant,
  updateTenant,
  uploadDocument,
  updatePoliceVerification,
  deactivateTenant,
};
