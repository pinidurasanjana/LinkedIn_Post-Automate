const express = require('express');
const { body, validationResult } = require('express-validator');
const Project = require('../models/Project');
const PostDraft = require('../models/PostDraft');
const authMiddleware = require('../middleware/auth');
const schedulerService = require('../services/schedulerService');

const router = express.Router();

// @route   GET /api/projects
// @desc    Get all projects for current user
// @access  Private
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 10, active } = req.query;
    const query = { userId: req.user._id };
    if (active !== undefined) query.isActive = active === 'true';

    const projects = await Project.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Project.countDocuments(query);

    res.json({
      success: true,
      data: projects,
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch projects' });
  }
});

// @route   GET /api/projects/:id
// @desc    Get a single project
// @access  Private
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, userId: req.user._id });
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    const postsCount = await PostDraft.countDocuments({ projectId: project._id });
    res.json({ success: true, data: { ...project.toObject(), postsCount } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch project' });
  }
});

// @route   POST /api/projects
// @desc    Create a new project
// @access  Private
router.post(
  '/',
  authMiddleware,
  [
    body('name').trim().notEmpty().withMessage('Project name is required').isLength({ max: 100 }),
    body('description').trim().notEmpty().withMessage('Description is required').isLength({ max: 2000 }),
    body('tone').optional().isIn(['professional', 'inspirational', 'educational', 'casual', 'corporate', 'technical']),
    body('audienceLevel').optional().isIn(['novice', 'intermediate', 'expert']),
    body('postingIntervalDays').optional().isInt({ min: 1, max: 30 }),
    body('postLength').optional().isIn(['short', 'medium', 'long']),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { name, description, milestones, tone, audienceLevel, postingIntervalDays, postLength, includeImages, imageType, tags } = req.body;

      const project = new Project({
        userId: req.user._id,
        name,
        description,
        milestones: milestones || [],
        tone: tone || req.user.preferences.defaultTone,
        audienceLevel: audienceLevel || req.user.preferences.defaultAudienceLevel,
        postingIntervalDays: postingIntervalDays || req.user.preferences.defaultPostingIntervalDays,
        postLength: postLength || 'medium',
        includeImages: includeImages || false,
        imageType: imageType || 'none',
        tags: tags || [],
        nextScheduledDate: new Date(),
      });

      await project.save();

      // Schedule the first post generation
      schedulerService.scheduleProject(project);

      res.status(201).json({ success: true, message: 'Project created successfully', data: project });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Failed to create project' });
    }
  }
);

// @route   PUT /api/projects/:id
// @desc    Update a project
// @access  Private
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, userId: req.user._id });
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    const allowedFields = ['name', 'description', 'milestones', 'tone', 'audienceLevel', 'postingIntervalDays', 'postLength', 'includeImages', 'imageType', 'isActive', 'tags'];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) project[field] = req.body[field];
    });

    await project.save();

    // Reschedule if interval changed
    if (req.body.postingIntervalDays) {
      schedulerService.rescheduleProject(project);
    }

    res.json({ success: true, message: 'Project updated successfully', data: project });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update project' });
  }
});

// @route   DELETE /api/projects/:id
// @desc    Delete a project (soft delete)
// @access  Private
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, userId: req.user._id });
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    project.isActive = false;
    await project.save();
    schedulerService.cancelProject(project._id.toString());

    res.json({ success: true, message: 'Project deactivated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete project' });
  }
});

// @route   GET /api/projects/:id/stats
// @desc    Get project statistics
// @access  Private
router.get('/:id/stats', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, userId: req.user._id });
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    const stats = await PostDraft.aggregate([
      { $match: { projectId: project._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const statsMap = stats.reduce((acc, s) => { acc[s._id] = s.count; return acc; }, {});
    res.json({
      success: true,
      data: {
        total: project.totalPostsGenerated,
        pending: statsMap.pending || 0,
        approved: statsMap.approved || 0,
        rejected: statsMap.rejected || 0,
        published: statsMap.published || 0,
        nextScheduledDate: project.nextScheduledDate,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch project stats' });
  }
});

module.exports = router;
