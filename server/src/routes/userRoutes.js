const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middlewares/authMiddleware');

const isAdmin = (req, res, next) => {
  if (req.user && (req.user.role === 'admin' || req.user.isAdmin === true)) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Admin access required',
  });
};

// GET /api/v1/users/me
router.get('/me', protect, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const user = await User.findById(userId).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/users/me
router.patch('/me', protect, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const { name, bio, city, avatar } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (bio !== undefined) updates.bio = bio;
    if (city !== undefined) updates.city = city;
    if (avatar !== undefined) updates.avatar = avatar;

    const user = await User.findByIdAndUpdate(userId, updates, {
      new: true,
    }).select('-password');

    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/users - Get all users (Admin only)
router.get('/', protect, isAdmin, async (req, res, next) => {
  try {
    const users = await User.find({})
      .select('-password')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: users.length, users });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/users/:id/role - Update a user's role (Admin only)
router.patch('/:id/role', protect, isAdmin, async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Must be "user" or "admin".',
      });
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true, runValidators: true }
    ).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.status(200).json({ success: true, user });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/v1/users/:id - Delete a user (Admin only)
router.delete('/:id', protect, isAdmin, async (req, res, next) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.status(200).json({ success: true, message: 'User deleted successfully' });
  } catch (err) {
    next(err);
  }
});

//const User = require('../models/User');
const Post = require('../models/Post');

// GET /api/v1/users/me/bookmarks - Get current user's bookmarked posts
router.get('/me/bookmarks', protect, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const user = await User.findById(userId).populate({
      path: 'bookmarks',
      populate: [
        { path: 'author', select: 'name avatar' },
        { path: 'community', select: 'name city cityOrVillage' },
      ],
    });

    res.status(200).json({
      success: true,
      bookmarks: user?.bookmarks || [],
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/users/me/bookmarks/:postId - Toggle bookmark on a post
router.patch('/me/bookmarks/:postId', protect, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const { postId } = req.params;

    const postExists = await Post.exists({ _id: postId });
    if (!postExists) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const user = await User.findById(userId);
    if (!Array.isArray(user.bookmarks)) user.bookmarks = [];

    const alreadySaved = user.bookmarks.some(
      (id) => String(id) === String(postId)
    );

    if (alreadySaved) {
      user.bookmarks = user.bookmarks.filter(
        (id) => String(id) !== String(postId)
      );
    } else {
      user.bookmarks.push(postId);
    }

    await user.save();
    res.status(200).json({
      success: true,
      bookmarked: !alreadySaved,
      bookmarks: user.bookmarks,
    });
  } catch (err) {
    next(err);
  }
});

const bcrypt = require('bcryptjs');

// PATCH /api/v1/users/me/password - Change logged-in user's password
router.patch('/me/password', protect, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long',
      });
    }

    const user = await User.findById(userId).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect',
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully',
    });
  } catch (err) {
    next(err);
  }
});
module.exports = router;