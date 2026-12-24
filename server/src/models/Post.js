const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

const postSchema = new mongoose.Schema(
  {
    community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    category: {
      type: String,
      enum: ['General', 'Event', 'News', 'Question', 'Local Business', 'Alert'],
      default: 'General',
    },

    eventDetails: {
  date: { type: String, default: '' },
  location: { type: String, default: '' },
  going: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  interested: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
},
businessDetails: {
  phone: { type: String, default: '' },
  address: { type: String, default: '' },
  hours: { type: String, default: '' },
},
rsvps: {
  going: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  interested: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
},
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    comments: [commentSchema],
    imageUrl: { type: String, default: '' },
    isPinned: { type: Boolean, default: false},
    avatar: { type: String, default: '',},
    isPinned: { type: Boolean,default: false,},
    pollOptions: [
  {
    text: { type: String, required: true },
    votes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  
],
  },
  { timestamps: true }
  
);

module.exports = mongoose.model('Post', postSchema);