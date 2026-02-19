const cron = require('node-cron');
const Project = require('../models/Project');
const PostDraft = require('../models/PostDraft');
const openaiService = require('./openaiService');
const imageService = require('./imageService');
const logger = require('../utils/logger');

// Map of projectId -> cron task
const scheduledJobs = new Map();

/**
 * Convert interval (in days) to a cron expression.
 * Runs at 9:00 AM.
 */
const intervalToCron = (intervalDays) => {
  if (intervalDays === 1) return '0 9 * * *'; // Every day at 9 AM
  if (intervalDays === 7) return '0 9 * * 1'; // Every Monday at 9 AM
  // For arbitrary intervals, run every N days using a daily check
  return '0 9 * * *'; // We'll check inside the job if it's time
};

/**
 * Core generation logic – generates one post for a project
 */
const generatePostForProject = async (project) => {
  try {
    logger.info(`[Scheduler] Generating post for project: ${project.name} (${project._id})`);

    const lastPost = await PostDraft.findOne({ projectId: project._id })
      .sort({ sequenceNumber: -1 })
      .select('sequenceNumber')
      .lean();
    const sequenceNumber = (lastPost ? lastPost.sequenceNumber : 0) + 1;

    const postTypes = ['milestone', 'tutorial', 'reflection', 'summary', 'tip'];
    const postType = postTypes[sequenceNumber % postTypes.length];

    const prompt = openaiService.buildPrompt({
      project,
      sequenceNumber,
      postType,
      totalCount: 1,
      index: 0,
    });

    const generatedText = await openaiService.generatePost({
      ...prompt,
      project,
      postType,
      sequenceNumber,
    });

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

    const scheduledDate = new Date();
    scheduledDate.setDate(scheduledDate.getDate() + project.postingIntervalDays);

    const post = new PostDraft({
      projectId: project._id,
      userId: project.userId,
      sequenceNumber,
      contentText: generatedText,
      imageUrl,
      imagePrompt,
      imageType: project.imageType,
      scheduledDate: new Date(),
      status: 'pending',
      tone: project.tone,
      audienceLevel: project.audienceLevel,
      postType,
      generationPrompt: prompt.userPrompt,
    });

    await post.save();

    // Update project
    project.totalPostsGenerated += 1;
    project.nextScheduledDate = scheduledDate;
    await project.save();

    logger.info(`[Scheduler] Post #${sequenceNumber} generated for project: ${project.name}`);
    return post;
  } catch (error) {
    logger.error(`[Scheduler] Failed to generate post for project ${project._id}: ${error.message}`);
    throw error;
  }
};

/**
 * Schedule automatic post generation for a project
 */
const scheduleProject = (project) => {
  const projectId = project._id.toString();

  // Cancel existing job if any
  if (scheduledJobs.has(projectId)) {
    scheduledJobs.get(projectId).stop();
    scheduledJobs.delete(projectId);
  }

  if (!project.isActive) return;

  const cronExpression = intervalToCron(project.postingIntervalDays);

  const task = cron.schedule(cronExpression, async () => {
    try {
      // For arbitrary intervals, check if enough days have passed
      const freshProject = await Project.findById(projectId);
      if (!freshProject || !freshProject.isActive) {
        task.stop();
        scheduledJobs.delete(projectId);
        return;
      }

      const now = new Date();
      const lastGenDate = freshProject.nextScheduledDate;
      if (lastGenDate && now < lastGenDate) {
        logger.debug(`[Scheduler] Skipping project ${freshProject.name} – not yet due`);
        return;
      }

      await generatePostForProject(freshProject);
    } catch (error) {
      logger.error(`[Scheduler] Job error for project ${projectId}: ${error.message}`);
    }
  });

  scheduledJobs.set(projectId, task);
  logger.info(`[Scheduler] Scheduled project "${project.name}" with cron: ${cronExpression}`);
};

/**
 * Reschedule a project (e.g., after interval update)
 */
const rescheduleProject = (project) => {
  logger.info(`[Scheduler] Rescheduling project: ${project.name}`);
  scheduleProject(project);
};

/**
 * Cancel scheduling for a project
 */
const cancelProject = (projectId) => {
  if (scheduledJobs.has(projectId)) {
    scheduledJobs.get(projectId).stop();
    scheduledJobs.delete(projectId);
    logger.info(`[Scheduler] Cancelled job for project: ${projectId}`);
  }
};

/**
 * On server startup: restore schedules for all active projects
 */
const restoreSchedules = async () => {
  try {
    const activeProjects = await Project.find({ isActive: true });
    logger.info(`[Scheduler] Restoring ${activeProjects.length} project schedule(s)...`);
    activeProjects.forEach(scheduleProject);
  } catch (error) {
    logger.error(`[Scheduler] Failed to restore schedules: ${error.message}`);
  }
};

/**
 * Get current scheduled job IDs
 */
const getScheduledProjectIds = () => Array.from(scheduledJobs.keys());

module.exports = {
  scheduleProject,
  rescheduleProject,
  cancelProject,
  restoreSchedules,
  generatePostForProject,
  getScheduledProjectIds,
};
