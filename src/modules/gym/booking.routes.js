const router = require('express').Router();
const bookingController = require('./booking.controller');
const { authenticate } = require('../../middleware/auth.middleware');

router.use(authenticate);

// Booking CRUD
router.post('/', bookingController.createBooking);
router.get('/', bookingController.getBookings);
router.get('/check-availability', bookingController.checkAvailability);
router.get('/trainer/:trainerId/availability', bookingController.getTrainerAvailability);
router.get('/:id', bookingController.getBookingById);
router.put('/:id', bookingController.updateBooking);

// Booking actions
router.patch('/:id/cancel', bookingController.cancelBooking);
router.patch('/:id/complete', bookingController.completeBooking);
router.patch('/:id/no-show', bookingController.markNoShow);

module.exports = router;
