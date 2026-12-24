const express = require('express');
const router = express.Router();
const Community = require('../models/Community');
const { protect } = require('../middlewares/authMiddleware');
const { createNotification } = require('../utils/createNotification');

// GET /api/v1/communities - Get all communities
router.get('/', async (req, res, next) => {
  try {
    const communities = await Community.find({})
      .populate('members', 'name avatar')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: communities.length,
      communities,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/communities/:id - Get single community
router.get('/:id', async (req, res, next) => {
  try {
    const community = await Community.findById(req.params.id).populate(
      'members',
      'name avatar email'
    );

    if (!community) {
      return res.status(404).json({ success: false, message: 'Community not found' });
    }

    res.status(200).json({ success: true, community });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/communities - Create a new community
router.post('/', protect, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;

    if (!req.body.description || !req.body.description.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Description field is mandatory',
      });
    }

    const community = await Community.create({
      ...req.body,
      description: req.body.description.trim(),
      createdBy: userId, // fixes Community validation failed: createdBy is required
      creator: userId,
      members: [userId],
    });

    res.status(201).json({ success: true, community });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/communities/:id/join - Join/Leave community & notify creator
router.post('/:id/join', protect, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const community = await Community.findById(req.params.id);

    if (!community) {
      return res.status(404).json({ success: false, message: 'Community not found' });
    }

    const alreadyMember = community.members.some(
      (id) => String(id) === String(userId)
    );

    if (alreadyMember) {
      community.members = community.members.filter(
        (id) => String(id) !== String(userId)
      );
    } else {
      community.members.push(userId);

      // Notify community creator when a new member joins
      await createNotification({
        recipient: community.createdBy || community.creator || community.owner,
        sender: userId,
        type: 'community_join',
        message: `${req.user.name || 'Someone'} joined your community "${community.name}"`,
        link: `/communities/${community._id}`,
      });
    }

    await community.save();
    res.status(200).json({
      success: true,
      joined: !alreadyMember,
      memberCount: community.members.length,
      community,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/v1/communities/:id - Delete community (Creator or Admin)
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const userId = String(req.user.id || req.user._id);
    const community = await Community.findById(req.params.id);

    if (!community) {
      return res.status(404).json({ success: false, message: 'Community not found' });
    }

    const ownerId = String(
      community.createdBy || community.creator || community.owner || ''
    );
    const isAdmin = req.user.role === 'admin' || req.user.isAdmin === true;

    if (ownerId !== userId && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this community',
      });
    }

    await Community.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Community deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;