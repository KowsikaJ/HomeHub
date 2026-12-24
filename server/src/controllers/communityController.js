const Community = require('../models/Community');
const User = require('../models/User');
const Post = require('../models/Post');
const Report = require('../models/Report');

const DEFAULT_RULES = [
  'Be respectful and courteous to all neighbors and members.',
  'No spam, scams, or unrelated self-promotion.',
  'Keep posts relevant to this community and local area.',
  'Do not share false information or rumors.',
  'Use the proper category (Event, News, Local Business, etc.) when posting.',
];

exports.getCommunities = async (req, res) => {
  try {
    const { city } = req.query;
    const filter = {
      status: { $nin: ['rejected', 'pending'] }, // Hide rejected & pending communities
    };

    if (city && city.trim() !== '') {
      const regex = new RegExp(city.trim(), 'i');
      filter.$or = [
        { cityOrVillage: regex },
        { city: regex },
        { name: regex },
      ];
    }

    const communities = await Community.find(filter).sort({ createdAt: -1 });
    res.json(communities);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createCommunity = async (req, res) => {
  try {
    const { name, cityOrVillage, description, rules } = req.body;

    const cleanedRules = Array.isArray(rules)
      ? rules.map((r) => String(r).trim()).filter(Boolean)
      : [];

    const community = await Community.create({
      name,
      cityOrVillage,
      description,
      rules: cleanedRules.length > 0 ? cleanedRules : DEFAULT_RULES,
      createdBy: req.user.id,
      moderators: [req.user.id],
      members: [req.user.id],
      status: req.user.role === 'admin' ? 'approved' : 'pending',
    });

    res.status(201).json(community);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.joinCommunity = async (req, res) => {
  try {
    const community = await Community.findById(req.params.id);
    if (!community) return res.status(404).json({ message: 'Community not found' });

    if (community.members.includes(req.user.id)) {
      return res.status(400).json({ message: 'Already a member' });
    }
    community.members.push(req.user.id);
    await community.save();
    res.json({
      message: 'Joined community successfully',
      memberCount: community.members.length,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getCommunityById = async (req, res) => {
  try {
    const community = await Community.findById(req.params.id);
    if (!community) {
      return res.status(404).json({ message: 'Community not found' });
    }
    res.json(community);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/v1/communities/:id/members
exports.getCommunityMembers = async (req, res, next) => {
  try {
    const community = await Community.findById(req.params.id)
      .populate('members', 'name email avatar role')
      .lean();

    if (!community) {
      return res.status(404).json({ message: 'Community not found' });
    }

    const creatorId = (community.createdBy || community.creator || '').toString();
    const moderators = (community.moderators || []).map((id) => id.toString());

    const formatted = (community.members || []).map((m) => {
      const id = m._id.toString();
      let role = 'member';
      if (id === creatorId) role = 'creator';
      else if (moderators.includes(id)) role = 'moderator';
      return { ...m, role };
    });

    res.json({ members: formatted, creatorId });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/communities/admin/analytics (Admin only)
exports.getAdminAnalytics = async (req, res, next) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const [
      totalUsers,
      activeCommunities,
      pendingApprovals,
      pendingReports,
      postsThisWeek,
    ] = await Promise.all([
      User.countDocuments(),
      Community.countDocuments({ status: { $nin: ['rejected', 'pending'] } }),
      Community.countDocuments({ status: 'pending' }),
      Report.countDocuments({ status: 'pending' }).catch(() => 0),
      Post.countDocuments({ createdAt: { $gte: oneWeekAgo } }),
    ]);

    res.json({
      totalUsers,
      activeCommunities,
      pendingApprovals,
      pendingReports,
      postsThisWeek,
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/communities/:id/members/:memberId/role - Promote / Demote moderator
exports.toggleModeratorRole = async (req, res, next) => {
  try {
    const userId = (req.user.id || req.user._id).toString();
    const { id, memberId } = req.params;

    const community = await Community.findById(id);
    if (!community) {
      return res.status(404).json({ message: 'Community not found.' });
    }

    const creatorId = (community.creator || community.createdBy || '').toString();
    if (creatorId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Only the community creator or admin can manage moderators.',
      });
    }

    if (memberId === creatorId) {
      return res.status(400).json({ message: 'Cannot change the creator role.' });
    }

    const isMod = (community.moderators || []).some((m) => m.toString() === memberId);
    community.moderators = isMod
      ? community.moderators.filter((m) => m.toString() !== memberId)
      : [...(community.moderators || []), memberId];

    await community.save();
    res.json({
      message: isMod
        ? 'Member demoted from moderator.'
        : 'Member promoted to moderator.',
      isModerator: !isMod,
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/v1/communities/:id/members/:memberId (Creator, Moderator, or Admin)
exports.removeMember = async (req, res, next) => {
  try {
    const userId = (req.user.id || req.user._id).toString();
    const { id, memberId } = req.params;

    const community = await Community.findById(id);
    if (!community) {
      return res.status(404).json({ message: 'Community not found' });
    }

    const creatorId = (community.createdBy || community.creator || '').toString();
    const isMod = (community.moderators || []).some((m) => m.toString() === userId);
    const isAdmin = req.user.role === 'admin';

    if (creatorId !== userId && !isMod && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to remove members.' });
    }

    if (memberId === creatorId) {
      return res.status(400).json({ message: 'Cannot remove the community creator.' });
    }

    community.members = (community.members || []).filter(
      (m) => m.toString() !== memberId
    );
    community.moderators = (community.moderators || []).filter(
      (m) => m.toString() !== memberId
    );

    await community.save();
    res.json({ message: 'Member removed.', members: community.members });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/communities/:id/rules (Creator or Admin)
exports.updateCommunityRules = async (req, res, next) => {
  try {
    const userId = (req.user.id || req.user._id).toString();
    const { rules } = req.body;

    const community = await Community.findById(req.params.id);
    if (!community) {
      return res.status(404).json({ message: 'Community not found' });
    }

    const creatorId = (community.createdBy || community.creator || '').toString();
    if (creatorId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Only the creator or an admin can edit rules.',
      });
    }

    community.rules = Array.isArray(rules)
      ? rules.map((r) => String(r).trim()).filter(Boolean)
      : [];

    await community.save();
    res.json({ rules: community.rules, message: 'Community rules updated.' });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/communities/admin/pending (Admin only)
exports.getPendingCommunities = async (req, res, next) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const communities = await Community.find({ status: 'pending' })
      .populate('createdBy', 'name email avatar')
      .sort({ createdAt: -1 });

    res.json({ communities });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/communities/:id/status (Admin only)
// body: { status: 'approved' | 'rejected' }
exports.updateCommunityStatus = async (req, res, next) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be approved or rejected' });
    }

    const community = await Community.findById(req.params.id);
    if (!community) {
      return res.status(404).json({ message: 'Community not found' });
    }

    community.status = status;
    await community.save();

    res.json({ _id: community._id, status: community.status, community });
  } catch (err) {
    next(err);
  }
};

exports.toggleMembership = async (req, res) => {
  try {
    const community = await Community.findById(req.params.id);
    if (!community) {
      return res.status(404).json({ message: 'Community not found' });
    }

    const userId = req.user.id;
    const isMember = community.members.some((id) => id.toString() === userId);

    if (isMember) {
      community.members = community.members.filter((id) => id.toString() !== userId);
    } else {
      community.members.push(userId);
    }

    await community.save();
    res.json({
      members: community.members,
      isMember: !isMember,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};