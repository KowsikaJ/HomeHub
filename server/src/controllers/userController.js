const User = require('../models/User');
const Community = require('../models/Community');
const Post = require('../models/Post');
const cloudinary = require('../config/cloudinary'); // adjust path if needed

// @route   GET /api/v1/users
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find({})
      .select('-password')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || 'Failed to fetch users',
    });
  }
};

// @desc    Update a user's role (Admin only)
// @route   PATCH /api/v1/users/:id/role
exports.updateUserRole = async (req, res) => {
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

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || 'Failed to update user role',
    });
  }
};

// @desc    Delete a user (Admin only)
// @route   DELETE /api/v1/users/:id
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || 'Failed to delete user',
    });
  }
};

// GET /api/v1/users/me - Profile + joined communities + user's posts + savedPosts
exports.getMyProfile = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;

    const [user, communities, posts] = await Promise.all([
      User.findById(userId)
        .select('-password')
        .populate({
          path: 'savedPosts',
          populate: [
            { path: 'author', select: 'name avatar' },
            { path: 'community', select: 'name cityOrVillage city' },
          ],
        }),
      Community.find({ members: userId }).sort({ name: 1 }),
      Post.find({ author: userId })
        .populate('community', 'name cityOrVillage city')
        .sort({ createdAt: -1 }),
    ]);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ user, communities, posts });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/v1/users/me - Update name / hometown
exports.updateMyProfile = async (req, res) => {
  try {
    const { name, cityOrVillage, state } = req.body;
    const user = await User.findById(req.user.id || req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (name) user.name = name.trim();
    if (cityOrVillage !== undefined || state !== undefined) {
      user.hometown = {
        ...user.hometown,
        ...(cityOrVillage !== undefined ? { cityOrVillage: cityOrVillage.trim() } : {}),
        ...(state !== undefined ? { state: state.trim() } : {}),
      };
    }

    await user.save();
    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/v1/users/avatar - Upload user avatar to Cloudinary
exports.uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select an image file' });
    }

    let avatarUrl = req.file.path;

    if (!avatarUrl && req.file.buffer) {
      const result = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: 'hometown-hub/avatars',
            transformation: [{ width: 300, height: 300, crop: 'fill' }],
          },
          (error, uploaded) => (error ? reject(error) : resolve(uploaded))
        );
        stream.end(req.file.buffer);
      });
      avatarUrl = result.secure_url;
    }

    if (!avatarUrl) {
      return res.status(500).json({ message: 'Failed to get image URL from upload' });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id || req.user._id,
      { $set: { avatar: avatarUrl } },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    console.log('Saved avatar:', user.avatar);
    res.json({ user, avatar: user.avatar });
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/users/saved/:postId - Bookmark / unbookmark a post
exports.toggleSavePost = async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const { postId } = req.params;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const saved = user.savedPosts.some((id) => id.toString() === postId);
    user.savedPosts = saved
      ? user.savedPosts.filter((id) => id.toString() !== postId)
      : [...user.savedPosts, postId];

    await user.save();
    res.json({ savedPosts: user.savedPosts, isSaved: !saved });
  } catch (err) {
    next(err);
  }
};