const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const Post = require('../models/Post');
const { protect } = require('../middlewares/authMiddleware');
const { createNotification } = require('../utils/createNotification');

// Configure Multer for optional cover image uploads
// Matches app.js: app.use('/uploads', express.static(path.join(__dirname, '../uploads')))
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Helper: parse pagination query params safely
const getPagination = (req, defaultLimit = 12) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || defaultLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

// GET /api/v1/posts - Get all posts (with optional filters, search & pagination)
router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.community) filter.community = req.query.community;
    if (req.query.type) filter.type = req.query.type;
    if (req.query.category) filter.category = req.query.category;

    if (req.query.search && req.query.search.trim()) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ title: regex }, { content: regex }, { location: regex }];
    }

    const { page, limit, skip } = getPagination(req, 12);
    const total = await Post.countDocuments(filter);

    const posts = await Post.find(filter)
      .populate('author', 'name email avatar role')
      .populate('community', 'name city cityOrVillage')
      .populate('comments.user', 'name avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      success: true,
      count: posts.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasMore: skip + posts.length < total,
      posts,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/posts/businesses - MUST be placed ABOVE router.get('/:id', ...)
router.get('/businesses', async (req, res, next) => {
  try {
    const baseFilter = {
      $or: [
        { type: { $regex: /business/i } },
        { postType: { $regex: /business/i } },
        { category: { $regex: /business/i } },
        { postCategory: { $regex: /business/i } },
        { kind: { $regex: /business/i } },
        { isBusiness: true },
        { businessName: { $exists: true, $ne: '' } },
      ],
    };

    const filter =
      req.query.search && req.query.search.trim()
        ? {
            $and: [
              baseFilter,
              {
                $or: [
                  { title: new RegExp(req.query.search.trim(), 'i') },
                  { content: new RegExp(req.query.search.trim(), 'i') },
                  { businessAddress: new RegExp(req.query.search.trim(), 'i') },
                ],
              },
            ],
          }
        : baseFilter;

    const { page, limit, skip } = getPagination(req, 12);
    const total = await Post.countDocuments(filter);

    const businesses = await Post.find(filter)
      .populate('author', 'name email avatar role')
      .populate('community', 'name city cityOrVillage')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      success: true,
      count: businesses.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasMore: skip + businesses.length < total,
      businesses,
      posts: businesses,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/posts/:id - Get a single post
router.get('/:id', async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id)
      .populate('author', 'name email avatar role')
      .populate('community', 'name city cityOrVillage')
      .populate('comments.user', 'name avatar');

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    res.status(200).json({ success: true, post });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/posts - Create a new post (supports FormData with optional image)
router.post('/', protect, upload.single('image'), async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const body = req.body || {};

    const title = (body.title || '').trim();
    const content = (body.content || '').trim();
    const community = body.community || body.communityId;

    if (!title || !content || !community) {
      return res.status(400).json({
        success: false,
        message: 'title, content, and community are required',
      });
    }

    const uploadedPath = req.file
      ? `/uploads/${req.file.filename}`
      : body.imageUrl || body.image || '';

    const postData = {
      ...body,
      title,
      content,
      community,
      author: userId,
      imageUrl: uploadedPath,
      image: uploadedPath,
    };

    const post = await Post.create(postData);

    const populated = await Post.findById(post._id)
      .populate('author', 'name email avatar role')
      .populate('community', 'name city cityOrVillage');

    res.status(201).json({ success: true, post: populated });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/posts/:id - Update a post (Author or Admin)
router.patch('/:id', protect, upload.single('image'), async (req, res, next) => {
  try {
    const userId = String(req.user.id || req.user._id);
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const isOwner = String(post.author) === userId;
    const isAdmin = req.user.role === 'admin' || req.user.isAdmin === true;

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to edit this post' });
    }

    const { title, content, location, eventDate, image, imageUrl } = req.body;
    if (title !== undefined) post.title = title;
    if (content !== undefined) post.content = content;
    if (location !== undefined) post.location = location;
    if (eventDate !== undefined) post.eventDate = eventDate;

    if (req.file) {
      post.imageUrl = `/uploads/${req.file.filename}`;
    } else if (imageUrl !== undefined) {
      post.imageUrl = imageUrl;
    } else if (image !== undefined) {
      post.imageUrl = image;
    }

    await post.save();
    res.status(200).json({ success: true, post });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/v1/posts/:id - Delete a post (Author or Admin)
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const userId = String(req.user.id || req.user._id);
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const isOwner = String(post.author) === userId;
    const isAdmin = req.user.role === 'admin' || req.user.isAdmin === true;

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this post' });
    }

    await Post.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Post deleted successfully' });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/posts/:id/like - Toggle like & notify post author
router.patch('/:id/like', protect, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const alreadyLiked = post.likes.some((id) => String(id) === String(userId));

    if (alreadyLiked) {
      post.likes = post.likes.filter((id) => String(id) !== String(userId));
    } else {
      post.likes.push(userId);

      // Notify the post author only when liking (not unliking)
      await createNotification({
        recipient: post.author,
        sender: userId,
        type: 'like',
        message: `${req.user.name || 'Someone'} liked your post "${post.title || 'Community Post'}"`,
        link: post.community ? `/communities/${post.community}` : '/explore',
      });
    }

    await post.save();
    res.status(200).json({
      success: true,
      likesCount: post.likes.length,
      liked: !alreadyLiked,
      post,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/posts/:id/rsvp - Toggle Going / Interested RSVP & notify host
router.patch('/:id/rsvp', protect, async (req, res, next) => {
  try {
    const userId = String(req.user.id || req.user._id);
    const { status } = req.body; // 'going' | 'interested'

    if (!['going', 'interested'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be "going" or "interested"',
      });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (!post.rsvps) {
      post.rsvps = { going: [], interested: [] };
    }

    const isAlreadyInStatus = post.rsvps[status].some(
      (id) => String(id) === userId
    );

    // Remove user from both lists first so they can't be in both
    post.rsvps.going = post.rsvps.going.filter((id) => String(id) !== userId);
    post.rsvps.interested = post.rsvps.interested.filter(
      (id) => String(id) !== userId
    );

    let activeStatus = null;
    if (!isAlreadyInStatus) {
      post.rsvps[status].push(userId);
      activeStatus = status;

      await createNotification({
        recipient: post.author,
        sender: userId,
        type: 'rsvp',
        message: `${req.user.name || 'Someone'} marked "${
          status === 'going' ? 'Going' : 'Interested'
        }" on "${post.title || 'your event'}"`,
        link: '/events',
      });
    }

    await post.save();
    res.status(200).json({
      success: true,
      rsvpStatus: activeStatus,
      goingCount: post.rsvps.going.length,
      interestedCount: post.rsvps.interested.length,
      rsvps: post.rsvps,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/posts/:id/comments - Add comment & notify post author
router.post('/:id/comments', protect, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, message: 'Comment text is required' });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    post.comments.push({ user: userId, text: text.trim() });
    await post.save();

    // Notify the post author
    await createNotification({
      recipient: post.author,
      sender: userId,
      type: 'comment',
      message: `${req.user.name || 'Someone'} commented on "${post.title || 'Community Post'}"`,
      link: post.community ? `/communities/${post.community}` : '/explore',
    });

    const updated = await Post.findById(post._id).populate('comments.user', 'name avatar');
    res.status(201).json({ success: true, post: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;