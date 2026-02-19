const express = require('express');
const PostDraft = require('../models/PostDraft');
const Project = require('../models/Project');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/posts
// @desc    Get all post drafts for current user
// @access  Private
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, projectId } = req.query;
    const query = { userId: req.user._id };
    if (status) query.status = status;
    if (projectId) query.projectId = projectId;

    const posts = await PostDraft.find(query)
      .populate('projectId', 'name tone audienceLevel')
      .sort({ scheduledDate: 1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await PostDraft.countDocuments(query);

    res.json({
      success: true,
      data: posts,
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch posts' });
  }
});

// @route   GET /api/posts/:id
// @desc    Get a single post draft
// @access  Private
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const post = await PostDraft.findOne({ _id: req.params.id, userId: req.user._id })
      .populate('projectId', 'name description tone audienceLevel');
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    res.json({ success: true, data: post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch post' });
  }
});

// @route   PUT /api/posts/:id
// @desc    Edit a post draft
// @access  Private
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const post = await PostDraft.findOne({ _id: req.params.id, userId: req.user._id });
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    const { contentText, scheduledDate } = req.body;

    if (contentText && contentText !== post.contentText) {
      // Save previous version to revision history
      post.revisionHistory.push({ content: post.contentText, editedBy: 'user' });
      post.contentText = contentText;
    }
    if (scheduledDate) post.scheduledDate = new Date(scheduledDate);

    await post.save();
    res.json({ success: true, message: 'Post updated successfully', data: post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update post' });
  }
});

// @route   PUT /api/posts/:id/approve
// @desc    Approve a post draft
// @access  Private
router.put('/:id/approve', authMiddleware, async (req, res) => {
  try {
    const post = await PostDraft.findOne({ _id: req.params.id, userId: req.user._id });
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    if (post.status === 'approved') {
      return res.status(400).json({ success: false, message: 'Post is already approved' });
    }

    post.status = 'approved';
    post.approvedAt = new Date();
    await post.save();
    res.json({ success: true, message: 'Post approved and ready to publish', data: post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to approve post' });
  }
});

// @route   PUT /api/posts/:id/reject
// @desc    Reject a post draft
// @access  Private
router.put('/:id/reject', authMiddleware, async (req, res) => {
  try {
    const post = await PostDraft.findOne({ _id: req.params.id, userId: req.user._id });
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    post.status = 'rejected';
    post.rejectedAt = new Date();
    post.rejectionReason = req.body.reason || '';
    await post.save();
    res.json({ success: true, message: 'Post rejected', data: post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to reject post' });
  }
});

// @route   PUT /api/posts/:id/publish
// @desc    Mark post as published
// @access  Private
router.put('/:id/publish', authMiddleware, async (req, res) => {
  try {
    const post = await PostDraft.findOne({ _id: req.params.id, userId: req.user._id });
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    if (post.status !== 'approved') {
      return res.status(400).json({ success: false, message: 'Only approved posts can be marked as published' });
    }
    post.status = 'published';
    await post.save();
    res.json({ success: true, message: 'Post marked as published', data: post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to publish post' });
  }
});

// @route   DELETE /api/posts/:id
// @desc    Delete a post draft
// @access  Private
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const post = await PostDraft.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    res.json({ success: true, message: 'Post deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete post' });
  }
});

// @route   GET /api/posts/project/:projectId
// @desc    Get all posts for a specific project
// @access  Private
router.get('/project/:projectId', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.projectId, userId: req.user._id });
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    const { status } = req.query;
    const query = { projectId: project._id };
    if (status) query.status = status;

    const posts = await PostDraft.find(query).sort({ sequenceNumber: 1 });
    res.json({ success: true, data: posts });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch project posts' });
  }
});

module.exports = router;
