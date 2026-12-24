const router = require('express').Router();
const { protect } = require('../middlewares/authMiddleware');
const { getEvents, createEvent, rsvpEvent } = require('../controllers/eventController');

router.get('/community/:communityId', getEvents);
router.post('/', protect, createEvent);
router.post('/:id/rsvp', protect, rsvpEvent);

module.exports = router;