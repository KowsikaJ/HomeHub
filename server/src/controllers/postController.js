const Post = require('../models/Post');
const Community = require('../models/Community');
const User = require('../models/User');
const Notification = require('../models/Notification');

// Helper: check if user is global admin, community creator, or community moderator
const canModerateCommunity = async (communityId, user) => {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const userId = (user.id || user._id).toString();
  const community = await Community.findById(communityId).select('createdBy creator moderators');
  if (!community) return false;
  const creatorId = (community.createdBy || community.creator || '').toString();
  const isMod = (community.moderators || []).some((m) => m.toString() === userId);
  return creatorId === userId || isMod;
};

// GET /api/v1/posts?communityId=...&postId=... or /api/v1/posts/community/:communityId
exports.getCommunityPosts = async (req, res, next) => {
  try {
    const communityId = req.params.communityId || req.query.communityId;
    const {
      postId,
      search = '',
      category = 'All',
      sort = 'newest',
      page = 1,
      limit = 10,
    } = req.query;

    const filter = {
      status: { $ne: 'rejected' }, // Hide rejected posts/events
    };

    if (communityId) {
      filter.community = communityId;
    }

    if (postId) {
      filter._id = postId;
    }

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (search.trim()) {
      filter.$or = [
        { title: { $regex: search.trim(), $options: 'i' } },
        { content: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    let sortQuery = { isPinned: -1, createdAt: -1 };
    if (sort === 'most_liked' || sort === 'liked') {
      sortQuery = { isPinned: -1, likesCount: -1, createdAt: -1 };
    } else if (sort === 'most_commented' || sort === 'commented') {
      sortQuery = { isPinned: -1, commentsCount: -1, createdAt: -1 };
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.max(parseInt(limit, 10) || 10, 1);
    const skip = (pageNum - 1) * limitNum;

    const [posts, total] = await Promise.all([
      Post.find(filter)
        .populate('author', 'name avatar role')
        .populate('comments.user', 'name avatar role')
        .sort(sortQuery)
        .skip(skip)
        .limit(limitNum),
      Post.countDocuments(filter),
    ]);

    res.json({
      posts,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      hasMore: skip + posts.length < total,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/posts/events - All approved Event posts across approved communities
exports.getAllEvents = async (req, res, next) => {
  try {
    const approvedCommunities = await Community.find({
      status: { $nin: ['rejected', 'pending'] },
    }).select('_id');
    const commIds = approvedCommunities.map((c) => c._id);

    const events = await Post.find({
      community: { $in: commIds },
      category: 'Event',
      status: { $ne: 'rejected' },
    })
      .populate('community', 'name cityOrVillage city state')
      .populate('author', 'name avatar')
      .sort({ createdAt: -1 });

    res.json({ events });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/posts/businesses - All approved Local Business posts across approved communities
exports.getAllBusinesses = async (req, res, next) => {
  try {
    const { search = '' } = req.query;
    const approvedCommunities = await Community.find({
      status: { $nin: ['rejected', 'pending'] },
    }).select('_id');
    const commIds = approvedCommunities.map((c) => c._id);

    const filter = {
      community: { $in: commIds },
      category: 'Local Business',
      status: { $ne: 'rejected' },
    };

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { title: regex },
        { content: regex },
        { businessName: regex },
        { businessAddress: regex },
      ];
    }

    const businesses = await Post.find(filter)
      .populate('community', 'name cityOrVillage city state')
      .populate('author', 'name avatar')
      .sort({ createdAt: -1 });

    res.json({ businesses });
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/posts
exports.createPost = async (req, res, next) => {
  try {
    const {
      communityId,
      title,
      content,
      category = 'General',
      eventDate,
      eventLocation,
      businessName,
      businessContact,
      businessPhone,
      businessAddress,
      businessHours,
    } = req.body;

    const community = await Community.findById(communityId);
    if (!community) {
      return res.status(404).json({ message: 'Community not found' });
    }

    let parsedPollOptions = [];
    if (category === 'Poll' && req.body.pollOptions) {
      const raw =
        typeof req.body.pollOptions === 'string'
          ? JSON.parse(req.body.pollOptions)
          : req.body.pollOptions;
      parsedPollOptions = (Array.isArray(raw) ? raw : [])
        .map((opt) => String(opt).trim())
        .filter(Boolean)
        .slice(0, 4)
        .map((text) => ({ text, votes: [] }));
    }

    // Save local Multer disk upload path into schema field `imageUrl`
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : '';

    const post = await Post.create({
      community: communityId,
      author: req.user.id || req.user._id,
      title,
      content,
      category,
      imageUrl,
      eventDetails:
        category === 'Event'
          ? {
              date: eventDate || '',
              location: eventLocation || '',
              going: [],
              interested: [],
            }
          : undefined,
      businessDetails:
        category === 'Local Business'
          ? {
              phone: businessPhone || businessContact || '',
              address: businessAddress || '',
              hours: businessHours || '',
            }
          : undefined,
      eventDate: category === 'Event' ? eventDate : undefined,
      eventLocation: category === 'Event' ? eventLocation : undefined,
      businessName: category === 'Local Business' ? businessName : undefined,
      businessContact: category === 'Local Business' ? businessContact : undefined,
      businessPhone: category === 'Local Business' ? businessPhone : undefined,
      businessAddress: category === 'Local Business' ? businessAddress : undefined,
      businessHours: category === 'Local Business' ? businessHours : undefined,
      pollOptions: parsedPollOptions,
    });

    await post.populate('author', 'name avatar role');
    res.status(201).json(post);
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/posts/:id/vote - Cast or change a vote on a Poll post
exports.votePoll = async (req, res, next) => {
  try {
    const userId = (req.user.id || req.user._id).toString();
    const { optionIndex } = req.body;

    const post = await Post.findById(req.params.id);
    if (!post || post.category !== 'Poll') {
      return res.status(404).json({ message: 'Poll not found' });
    }

    if (
      typeof optionIndex !== 'number' ||
      optionIndex < 0 ||
      optionIndex >= post.pollOptions.length
    ) {
      return res.status(400).json({ message: 'Invalid poll option' });
    }

    // Remove user's previous vote from all options (one vote per member)
    post.pollOptions.forEach((opt) => {
      opt.votes = opt.votes.filter((id) => id.toString() !== userId);
    });

    // Add vote to selected option
    post.pollOptions[optionIndex].votes.push(userId);
    await post.save();

    res.json({ pollOptions: post.pollOptions });
  } catch (err) {
    next(err);
  }
};

// PUT /api/v1/posts/:id
exports.updatePost = async (req, res, next) => {
  try {
    const userId = (req.user.id || req.user._id).toString();
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    if (post.author.toString() !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to edit this post' });
    }

    const {
      title,
      content,
      category,
      eventDate,
      eventLocation,
      businessName,
      businessContact,
      businessPhone,
      businessAddress,
      businessHours,
    } = req.body;

    if (title !== undefined) post.title = title;
    if (content !== undefined) post.content = content;
    if (category !== undefined) post.category = category;
    if (req.file) post.imageUrl = `/uploads/${req.file.filename}`;
    if (eventDate !== undefined) post.eventDate = eventDate;
    if (eventLocation !== undefined) post.eventLocation = eventLocation;
    if (businessName !== undefined) post.businessName = businessName;
    if (businessContact !== undefined) post.businessContact = businessContact;
    if (businessPhone !== undefined) post.businessPhone = businessPhone;
    if (businessAddress !== undefined) post.businessAddress = businessAddress;
    if (businessHours !== undefined) post.businessHours = businessHours;

    await post.save();
    await post.populate('author', 'name avatar role');
    res.json(post);
  } catch (err) {
    next(err);
  }
};

// DELETE /api/v1/posts/:id
exports.deletePost = async (req, res, next) => {
  try {
    const userId = (req.user.id || req.user._id).toString();
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const isMod = await canModerateCommunity(post.community, req.user);
    if (post.author.toString() !== userId && !isMod) {
      return res.status(403).json({ message: 'Not authorized to delete this post' });
    }

    await post.deleteOne();
    res.json({ message: 'Post deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/posts/:id/pin (admin, creator, or moderator)
exports.togglePinPost = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const isMod = await canModerateCommunity(post.community, req.user);
    if (!isMod) {
      return res.status(403).json({
        message: 'Only admins, creators, or moderators can pin or unpin posts',
      });
    }

    post.isPinned = !post.isPinned;
    await post.save();

    res.json({ _id: post._id, isPinned: post.isPinned });
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/posts/:id/like
exports.toggleLike = async (req, res, next) => {
  try {
    const userId = (req.user.id || req.user._id).toString();
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const idx = post.likes.findIndex((id) => id.toString() === userId);
    if (idx === -1) {
      post.likes.push(userId);
      if (post.author.toString() !== userId && Notification) {
        await Notification.create({
          recipient: post.author,
          sender: userId,
          type: 'like',
          post: post._id,
        }).catch(() => {});
      }
    } else {
      post.likes.splice(idx, 1);
    }

    post.likesCount = post.likes.length;
    await post.save();

    res.json({ likes: post.likes, likesCount: post.likesCount });
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/posts/:id/comments
exports.addComment = async (req, res, next) => {
  try {
    const userId = (req.user.id || req.user._id).toString();
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ message: 'Comment text is required' });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    post.comments.push({ user: userId, text: text.trim() });
    post.commentsCount = post.comments.length;
    await post.save();

    if (post.author.toString() !== userId && Notification) {
      await Notification.create({
        recipient: post.author,
        sender: userId,
        type: 'comment',
        post: post._id,
      }).catch(() => {});
    }

    await post.populate('comments.user', 'name avatar role');
    res.status(201).json({ comments: post.comments, commentsCount: post.commentsCount });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/v1/posts/:id/comments/:commentId
exports.deleteComment = async (req, res, next) => {
  try {
    const userId = (req.user.id || req.user._id).toString();
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const comment = post.comments.id(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ message: 'Comment not found' });
    }

    const isMod = await canModerateCommunity(post.community, req.user);
    if (comment.user.toString() !== userId && !isMod) {
      return res.status(403).json({ message: 'Not authorized to delete this comment' });
    }

    comment.deleteOne();
    post.commentsCount = post.comments.length;
    await post.save();

    res.json({ message: 'Comment deleted', comments: post.comments });
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/posts/:id/rsvp
exports.toggleRsvp = async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const userIdStr = String(userId);
    const { status } = req.body; // 'going' | 'interested'

    if (!['going', 'interested'].includes(status)) {
      return res.status(400).json({ message: 'Invalid RSVP status' });
    }

    const post = await Post.findById(req.params.id).select('eventDetails');
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const going = (post.eventDetails?.going || []).map(String);
    const interested = (post.eventDetails?.interested || []).map(String);

    let update = {};
    if (status === 'going') {
      update = going.includes(userIdStr)
        ? { $pull: { 'eventDetails.going': userId } }
        : {
            $addToSet: { 'eventDetails.going': userId },
            $pull: { 'eventDetails.interested': userId },
          };
    } else {
      update = interested.includes(userIdStr)
        ? { $pull: { 'eventDetails.interested': userId } }
        : {
            $addToSet: { 'eventDetails.interested': userId },
            $pull: { 'eventDetails.going': userId },
          };
    }

    const updatedPost = await Post.findByIdAndUpdate(
      req.params.id,
      update,
      { new: true }
    );

    const nextGoing = updatedPost.eventDetails?.going || [];
    const nextInterested = updatedPost.eventDetails?.interested || [];

    res.json({
      _id: updatedPost._id,
      eventDetails: updatedPost.eventDetails,
      rsvps: {
        going: nextGoing,
        interested: nextInterested,
      },
      goingCount: nextGoing.length,
      interestedCount: nextInterested.length,
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/posts/:id/bookmark
exports.toggleBookmark = async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const postId = req.params.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const idx = user.savedPosts.findIndex((id) => id.toString() === postId);
    if (idx === -1) {
      user.savedPosts.push(postId);
    } else {
      user.savedPosts.splice(idx, 1);
    }

    await user.save();
    res.json({ savedPosts: user.savedPosts, isSaved: idx === -1 });
  } catch (err) {
    next(err);
  }
};