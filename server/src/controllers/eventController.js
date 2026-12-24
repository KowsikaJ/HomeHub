const Event = require('../models/Event');

exports.getEvents = async (req, res) => {
  try {
    const events = await Event.find({ community: req.params.communityId })
      .populate('createdBy', 'name')
      .sort({ eventDate: 1 });
    res.json(events);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createEvent = async (req, res) => {
  try {
    const event = await Event.create({
      ...req.body,
      createdBy: req.user.id,
      attendees: [req.user.id]
    });
    res.status(201).json(event);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.rsvpEvent = async (req, res) => {
  try {
    // Atomic update prevents race conditions during concurrent RSVPs
    const event = await Event.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { attendees: req.user.id } },
      { new: true }
    );
    if (!event) return res.status(404).json({ message: 'Event not found' });
    res.json({ attendeeCount: event.attendees.length });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};