const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    hometown: {
      cityOrVillage: { type: String, required: true },
      state: { type: String, default: '' }
    },
    bookmarks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Post' }],
    role: { type: String, enum: ['user', 'moderator', 'admin'], default: 'user' },
    bio: { type: String, default: '' },
    avatar: { type: String, default: '',},
  savedPosts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Post' }],

  },
  
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);