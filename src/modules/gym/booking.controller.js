const bookingService = require('./booking.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');

/**
 * @route   POST /api/v1/gym/bookings
 * @desc    Create booking
 * @access  Private
 */
const createBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.createBooking(req.body);
  success(res, {
    data: booking,
    message: 'Booking created successfully',
    statusCode: 201,
  });
});

/**
 * @route   GET /api/v1/gym/bookings
 * @desc    Get all bookings with filters
 * @access  Private
 */
const getBookings = asyncHandler(async (req, res) => {
  const result = await bookingService.getBookings({}, req.query);
  success(res, {
    data: result.bookings,
    message: 'Bookings retrieved successfully',
    meta: result.pagination,
  });
});

/**
 * @route   GET /api/v1/gym/bookings/:id
 * @desc    Get booking by ID
 * @access  Private
 */
const getBookingById = asyncHandler(async (req, res) => {
  const booking = await bookingService.getBookingById(req.params.id);
  success(res, {
    data: booking,
    message: 'Booking retrieved successfully',
  });
});

/**
 * @route   PUT /api/v1/gym/bookings/:id
 * @desc    Update booking
 * @access  Private
 */
const updateBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.updateBooking(req.params.id, req.body);
  success(res, {
    data: booking,
    message: 'Booking updated successfully',
  });
});

/**
 * @route   PATCH /api/v1/gym/bookings/:id/cancel
 * @desc    Cancel booking
 * @access  Private
 */
const cancelBooking = asyncHandler(async (req, res) => {
  const { reason, cancelledBy } = req.body;
  const booking = await bookingService.cancelBooking(
    req.params.id,
    reason,
    cancelledBy
  );
  success(res, {
    data: booking,
    message: 'Booking cancelled successfully',
  });
});

/**
 * @route   PATCH /api/v1/gym/bookings/:id/complete
 * @desc    Complete booking
 * @access  Private (Trainer/Admin)
 */
const completeBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.completeBooking(
    req.params.id,
    req.body.notes
  );
  success(res, {
    data: booking,
    message: 'Booking completed successfully',
  });
});

/**
 * @route   PATCH /api/v1/gym/bookings/:id/no-show
 * @desc    Mark booking as no-show
 * @access  Private (Trainer/Admin)
 */
const markNoShow = asyncHandler(async (req, res) => {
  const booking = await bookingService.markNoShow(
    req.params.id,
    req.body.notes
  );
  success(res, {
    data: booking,
    message: 'Booking marked as no-show',
  });
});

/**
 * @route   GET /api/v1/gym/bookings/check-availability
 * @desc    Check trainer availability
 * @access  Private
 */
const checkAvailability = asyncHandler(async (req, res) => {
  const { trainerId, date, startTime, endTime } = req.query;
  const isAvailable = await bookingService.checkAvailability(
    trainerId,
    date,
    startTime,
    endTime
  );
  success(res, {
    data: { available: isAvailable },
    message: isAvailable
      ? 'Time slot is available'
      : 'Time slot is not available',
  });
});

/**
 * @route   GET /api/v1/gym/bookings/trainer/:trainerId/availability
 * @desc    Get trainer availability for a date
 * @access  Private
 */
const getTrainerAvailability = asyncHandler(async (req, res) => {
  const { trainerId } = req.params;
  const { date } = req.query;
  const bookings = await bookingService.getTrainerAvailability(trainerId, date);
  success(res, {
    data: bookings,
    message: 'Trainer availability retrieved successfully',
  });
});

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
