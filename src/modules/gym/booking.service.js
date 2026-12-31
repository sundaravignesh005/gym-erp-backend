const Booking = require('./booking.model');
const ApiError = require('../../utils/ApiError');

/**
 * Check if time slot is available for trainer
 */
async function checkAvailability(trainerId, date, startTime, endTime, excludeBookingId = null) {
  const query = {
    trainer: trainerId,
    date: new Date(date),
    status: { $nin: ['CANCELLED', 'NO_SHOW'] },
    $or: [
      { startTime: { $lt: endTime }, endTime: { $gt: startTime } },
    ],
  };

  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  const existingBooking = await Booking.findOne(query);
  return !existingBooking;
}

/**
 * Create booking with conflict detection
 */
async function createBooking(data) {
  // 1. CHECK: Member already has booking today?
  const memberBookingToday = await Booking.findOne({
    member: data.member,
    date: new Date(data.date),
    status: { $nin: ['CANCELLED', 'NO_SHOW'] },
  });

  if (memberBookingToday) {
    throw new ApiError(400, 'Member already has a booking today. Only 1 session per day allowed.');
  }

  // 2. CHECK: Trainer availability (5 members max per time slot)
  const overlappingBookings = await Booking.countDocuments({
    trainer: data.trainer,
    date: new Date(data.date),
    status: { $nin: ['CANCELLED', 'NO_SHOW'] },
    $or: [
      { startTime: { $lt: data.endTime }, endTime: { $gt: data.startTime } },
    ],
  });

  if (overlappingBookings >= 5) {
    throw new ApiError(400, 'Trainer slot full. Maximum 5 members per time slot. Please choose different time.');
  }

  // 3. CREATE booking
  const booking = new Booking(data);
  await booking.save();
  
  return booking.populate('member trainer ptPackage');
}

/**
 * Get bookings with filters and pagination
 */
async function getBookings(filters = {}, options = {}) {
  const {
    page = 1,
    limit = 20,
    sortBy = 'date',
    sortOrder = 'desc',
    member,
    trainer,
    status,
    type,
    fromDate,
    toDate,
  } = options;

  const query = { ...filters };

  if (member) query.member = member;
  if (trainer) query.trainer = trainer;
  if (status) query.status = status;
  if (type) query.type = type;

  if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = new Date(fromDate);
    if (toDate) query.date.$lte = new Date(toDate);
  }

  const skip = (page - 1) * limit;
  const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const bookings = await Booking.find(query)
    .populate('member', 'firstName lastName memberCode email phone')
    .populate('trainer', 'firstName lastName trainerCode email phone')
    .populate('ptPackage', 'packageCode packageName')
    .sort(sort)
    .skip(skip)
    .limit(parseInt(limit));

  const total = await Booking.countDocuments(query);

  return {
    bookings,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Get booking by ID
 */
async function getBookingById(bookingId) {
  const booking = await Booking.findById(bookingId)
    .populate('member', 'firstName lastName memberCode email phone')
    .populate('trainer', 'firstName lastName trainerCode email phone')
    .populate('ptPackage', 'packageCode packageName remainingSessions');

  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }

  return booking;
}

/**
 * Update booking
 */
async function updateBooking(bookingId, updateData) {
  const booking = await Booking.findById(bookingId);

  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }

  // If rescheduling, check availability
  if (
    updateData.date ||
    updateData.startTime ||
    updateData.endTime ||
    updateData.trainer
  ) {
    const checkDate = updateData.date || booking.date;
    const checkStartTime = updateData.startTime || booking.startTime;
    const checkEndTime = updateData.endTime || booking.endTime;
    const checkTrainer = updateData.trainer || booking.trainer;

    const isAvailable = await checkAvailability(
      checkTrainer,
      checkDate,
      checkStartTime,
      checkEndTime,
      bookingId
    );

    if (!isAvailable) {
      throw new ApiError(400, 'Time slot not available for rescheduling');
    }

    // Increment reschedule count
    booking.rescheduleCount += 1;
  }

  Object.assign(booking, updateData);
  await booking.save();

  return booking.populate('member trainer ptPackage');
}

/**
 * Cancel booking
 */
async function cancelBooking(bookingId, reason, cancelledBy) {
  const booking = await Booking.findById(bookingId);

  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }

  if (booking.status === 'CANCELLED') {
    throw new ApiError(400, 'Booking is already cancelled');
  }

  if (booking.status === 'COMPLETED') {
    throw new ApiError(400, 'Cannot cancel a completed booking');
  }

  booking.status = 'CANCELLED';
  booking.cancellationReason = reason;
  booking.cancelledBy = cancelledBy;

  await booking.save();

  return booking.populate('member trainer ptPackage');
}

/**
 * Complete booking
 */
async function completeBooking(bookingId, notes) {
  const booking = await Booking.findById(bookingId);

  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }

  if (booking.status === 'CANCELLED') {
    throw new ApiError(400, 'Cannot complete a cancelled booking');
  }

  booking.status = 'COMPLETED';
  if (notes) booking.notes = notes;

  await booking.save();

  return booking.populate('member trainer ptPackage');
}

/**
 * Mark booking as no-show
 */
async function markNoShow(bookingId, notes) {
  const booking = await Booking.findById(bookingId);

  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }

  booking.status = 'NO_SHOW';
  if (notes) booking.notes = notes;

  await booking.save();

  return booking.populate('member trainer ptPackage');
}

/**
 * Get trainer availability for a specific date
 */
async function getTrainerAvailability(trainerId, date) {
  const bookings = await Booking.find({
    trainer: trainerId,
    date: new Date(date),
    status: { $nin: ['CANCELLED', 'NO_SHOW'] },
  })
    .select('startTime endTime type status')
    .sort({ startTime: 1 });

  return bookings;
}

module.exports = {
  createBooking,
  getBookings,
  getBookingById,
  updateBooking,
  cancelBooking,
  completeBooking,
  markNoShow,
  checkAvailability,
  getTrainerAvailability,
};
