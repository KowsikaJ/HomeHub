const Report = require('../models/Report');
const Post = require('../models/Post');

// POST /api/v1/reports - Submit a report for a post or comment
exports.createReport = async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const { targetType, postId, commentId, reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: 'Please provide a reason for reporting.' });
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    const report = await Report.create({
      reporter: userId,
      targetType: targetType === 'comment' ? 'comment' : 'post',
      post: post._id,
      commentId: targetType === 'comment' ? commentId : null,
      community: post.community,
      reason: reason.trim(),
    });

    res.status(201).json({ message: 'Report submitted for review.', report });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/reports - Get moderation queue (Admin/Moderator)
exports.getReports = async (req, res, next) => {
  try {
    const statusFilter = req.query.status || 'pending';
    const query = statusFilter === 'all' ? {} : { status: statusFilter };

    const reports = await Report.find(query)
      .populate('reporter', 'name email avatar')
      .populate('community', 'name cityOrVillage')
      .populate({
        path: 'post',
        select: 'title content author comments',
        populate: { path: 'author', select: 'name avatar' },
      })
      .sort({ createdAt: -1 });

    res.json({ reports });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/reports/:id/resolve - Dismiss report OR remove flagged content
exports.resolveReport = async (req, res, next) => {
  try {
    const adminId = req.user.id || req.user._id;
    const { action } = req.body; // 'dismiss' | 'remove'

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    if (action === 'remove') {
      if (report.targetType === 'post') {
        await Post.findByIdAndDelete(report.post);
      } else if (report.targetType === 'comment' && report.commentId) {
        await Post.findByIdAndUpdate(report.post, {
          $pull: { comments: { _id: report.commentId } },
        });
      }
      report.status = 'removed';
    } else {
      report.status = 'dismissed';
    }

    report.reviewedBy = adminId;
    await report.save();

    res.json({ message: `Report ${report.status}.`, report });
  } catch (err) {
    next(err);
  }
};