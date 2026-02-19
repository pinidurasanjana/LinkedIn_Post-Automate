const express = require('express');
const { body, validationResult } = require('express-validator');
const Project = require('../models/Project');
const PostDraft = require('../models/PostDraft');
const authMiddleware = require('../middleware/auth');
const { generateLimiter } = require('../middleware/rateLimiter');
const openaiService = require('../services/openaiService');
const imageService = require('../services/imageService');
const logger = require('../utils/logger');

const router = express.Router();

const MAX_POSTS_PER_DAY = parseInt(process.env.MAX_POSTS_PER_DAY) || 10;

// @route   POST /api/generate/posts
// @desc    Generate LinkedIn post(s) for a project using AI
// @access  Private
router.post(
  '/posts',
  authMiddleware,
  generateLimiter,
  [
    body('projectId').notEmpty().withMessage('Project ID is required'),
    body('count').optional().isInt({ min: 1, max: 5 }).withMessage('Count must be between 1 and 5'),
    body('postType').optional().isIn(['milestone', 'tutorial', 'reflection', 'summary', 'announcement', 'tip']),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const user = req.user;

      // Check daily limit
      user.resetDailyCountIfNeeded();
      if (user.postsGeneratedToday >= MAX_POSTS_PER_DAY) {
        return res.status(429).json({
          success: false,
          message: `Daily limit of ${MAX_POSTS_PER_DAY} posts reached. Try again tomorrow.`,
        });
      }

      const { projectId, count = 1, postType = 'milestone' } = req.body;

      const project = await Project.findOne({ _id: projectId, userId: user._id, isActive: true });
      if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

      // Use max existing sequenceNumber so deletions never cause duplicate key collisions
      const lastPost = await PostDraft.findOne({ projectId: project._id })
        .sort({ sequenceNumber: -1 })
        .select('sequenceNumber')
        .lean();
      const baseSequence = lastPost ? lastPost.sequenceNumber : 0;
      const generatedPosts = [];

      for (let i = 0; i < count; i++) {
        const sequenceNumber = baseSequence + i + 1;
        const scheduledDate = new Date();
        scheduledDate.setDate(scheduledDate.getDate() + i * project.postingIntervalDays);

        logger.info(`Generating post ${sequenceNumber} for project: ${project.name}`);

        // Build the prompt
        const prompt = openaiService.buildPrompt({ project, sequenceNumber, postType, totalCount: count, index: i });

        // Call OpenAI
        const generatedText = await openaiService.generatePost({ ...prompt, project, postType, sequenceNumber });

        // Translate to Sinhala (best-effort; null if unavailable)
        const sinhalaContent = await openaiService.translateToSinhala(generatedText);

        // Handle image generation
        let imageUrl = null;
        let imagePrompt = null;
        if (project.includeImages && project.imageType !== 'none') {
          const imgResult = await imageService.generateImage({
            projectName: project.name,
            postContent: generatedText,
            imageType: project.imageType,
          });
          imageUrl = imgResult.url;
          imagePrompt = imgResult.prompt;
        }

        const post = new PostDraft({
          projectId: project._id,
          userId: user._id,
          sequenceNumber,
          contentText: generatedText,
          imageUrl,
          imagePrompt,
          imageType: project.imageType,
          scheduledDate,
          status: 'pending',
          tone: project.tone,
          audienceLevel: project.audienceLevel,
          postType,
          sinhalaContent,
          generationPrompt: prompt.userPrompt,
        });

        await post.save();
        generatedPosts.push(post);

        user.postsGeneratedToday += 1;
      }

      // Update project
      project.totalPostsGenerated += count;
      project.nextScheduledDate = new Date();
      project.nextScheduledDate.setDate(project.nextScheduledDate.getDate() + count * project.postingIntervalDays);
      await project.save();
      await user.save();

      res.status(201).json({
        success: true,
        message: `${count} post(s) generated successfully`,
        data: generatedPosts,
      });
    } catch (error) {
      logger.error(`Generation error: ${error.message}`);
      if (error.message.includes('API key')) {
        return res.status(503).json({ success: false, message: 'AI service is unavailable. Check API key configuration.' });
      }
      res.status(500).json({ success: false, message: 'Failed to generate posts: ' + error.message });
    }
  }
);

// @route   POST /api/generate/image
// @desc    Generate a standalone image for a post
// @access  Private
router.post(
  '/image',
  authMiddleware,
  generateLimiter,
  [
    body('postId').notEmpty().withMessage('Post ID is required'),
    body('imageType').isIn(['dalle', 'quickchart']).withMessage('Image type must be dalle or quickchart'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { postId, imageType, chartData } = req.body;

      const post = await PostDraft.findOne({ _id: postId, userId: req.user._id });
      if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

      const imgResult = await imageService.generateImage({
        projectName: 'Post Image',
        postContent: post.contentText,
        imageType,
        chartData,
      });

      post.imageUrl = imgResult.url;
      post.imagePrompt = imgResult.prompt;
      post.imageType = imageType;
      await post.save();

      res.json({ success: true, message: 'Image generated successfully', data: { imageUrl: imgResult.url } });
    } catch (error) {
      logger.error(`Image generation error: ${error.message}`);
      res.status(500).json({ success: false, message: 'Failed to generate image: ' + error.message });
    }
  }
);

// @route   POST /api/generate/regenerate/:postId
// @desc    Regenerate a specific post
// @access  Private
router.post('/regenerate/:postId', authMiddleware, generateLimiter, async (req, res) => {
  try {
    const post = await PostDraft.findOne({ _id: req.params.postId, userId: req.user._id }).populate('projectId');
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    const project = post.projectId;
    const prompt = openaiService.buildPrompt({
      project,
      sequenceNumber: post.sequenceNumber,
      postType: post.postType || 'milestone',
      totalCount: 1,
      index: 0,
    });

    const generatedText = await openaiService.generatePost({
      ...prompt,
      project,
      postType: post.postType || 'milestone',
      sequenceNumber: post.sequenceNumber,
    });

    // Save to revision history
    post.revisionHistory.push({ content: post.contentText, editedBy: 'ai-regeneration' });
    post.contentText = generatedText;
    post.status = 'pending';
    post.approvedAt = null;
    await post.save();

    res.json({ success: true, message: 'Post regenerated successfully', data: post });
  } catch (error) {
    logger.error(`Regeneration error: ${error.message}`);
    res.status(500).json({ success: false, message: 'Failed to regenerate post: ' + error.message });
  }
});

module.exports = router;
