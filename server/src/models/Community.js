const mongoose = require('mongoose');


const communitySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    cityOrVillage: { type: String, required: true, index: true },
    description: { type: String, required: true },
    rules: [{ type: String }],
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    moderators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    pendingRequests: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    moderators: [
  {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Community', communitySchema);