const OpenAI = require('openai');
const axios = require('axios');
const logger = require('../utils/logger');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * Generate an image using DALL-E
 */
const generateDalleImage = async (projectName, postContent) => {
  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'sk-your-openai-api-key-here') {
    logger.warn('OpenAI key not configured. Returning placeholder image.');
    const label = encodeURIComponent(projectName.slice(0, 30));
    return {
      url: `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='512' height='512'%3E%3Crect width='512' height='512' fill='%23eef2ff'/%3E%3Ctext x='50%25' y='45%25' text-anchor='middle' font-family='sans-serif' font-size='22' fill='%234f46e5'%3E${label}%3C/text%3E%3Ctext x='50%25' y='58%25' text-anchor='middle' font-family='sans-serif' font-size='14' fill='%236366f1'%3EImage Preview%3C/text%3E%3C/svg%3E`,
      prompt: 'Mock DALL-E image placeholder',
    };
  }

  // Extract key concepts from post for image prompt
  const imagePrompt = `Professional, clean tech illustration for a LinkedIn post about "${projectName}". 
  Style: modern flat design, corporate look, suitable for a software/tech LinkedIn post. 
  No text in image. Light background with blue/purple accent colors.`;

  try {
    const response = await openai.images.generate({
      model: 'dall-e-3',
      prompt: imagePrompt,
      n: 1,
      size: '1024x1024',
      quality: 'standard',
    });

    const url = response.data[0]?.url;
    if (!url) throw new Error('No image URL in DALL-E response');

    return { url, prompt: imagePrompt };
  } catch (error) {
    logger.error(`DALL-E API error: ${error.message}`);
    // Quota or billing issue — return null so caller falls back to placeholder
    if (error.status === 429 || (error.message && error.message.includes('429'))) {
      logger.warn('DALL-E quota exceeded (429). Skipping image generation.');
      return null;
    }
    throw error;
  }
};

/**
 * Generate a chart image using QuickChart
 */
const generateQuickChart = async (chartData) => {
  const defaultChartConfig = {
    type: 'bar',
    data: {
      labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
      datasets: [
        {
          label: 'Progress (%)',
          data: [25, 50, 75, 100],
          backgroundColor: ['#4C6EF5', '#4C6EF5', '#4C6EF5', '#4C6EF5'],
          borderRadius: 6,
        },
      ],
    },
    options: {
      plugins: {
        legend: { display: false },
        title: {
          display: true,
          text: 'Project Progress',
          font: { size: 16, weight: 'bold' },
        },
      },
      scales: {
        y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` } },
      },
    },
  };

  const config = chartData || defaultChartConfig;
  const chartConfig = encodeURIComponent(JSON.stringify(config));
  const url = `https://quickchart.io/chart?c=${chartConfig}&w=600&h=400&bkg=white`;

  // Validate the QuickChart URL is accessible
  try {
    await axios.head(url, { timeout: 5000 });
  } catch (error) {
    logger.warn(`QuickChart URL may not be accessible: ${error.message}`);
  }

  return {
    url,
    prompt: 'QuickChart bar chart: project progress',
  };
};

/**
 * Main image generation dispatcher
 */
const generateImage = async ({ projectName, postContent, imageType, chartData }) => {
  try {
    if (imageType === 'dalle') {
      const result = await generateDalleImage(projectName, postContent);
      // null means quota exceeded — skip gracefully
      if (!result) return { url: null, prompt: null };
      return result;
    } else if (imageType === 'quickchart') {
      return await generateQuickChart(chartData);
    }
    return { url: null, prompt: null };
  } catch (error) {
    logger.error(`Image generation failed (${imageType}): ${error.message}`);
    // Gracefully fall back to placeholder
    return {
      url: `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='400'%3E%3Crect width='600' height='400' fill='%23f8f9fa'/%3E%3Ctext x='50%25' y='48%25' text-anchor='middle' font-family='sans-serif' font-size='18' fill='%236c757d'%3EImage Unavailable%3C/text%3E%3Ctext x='50%25' y='60%25' text-anchor='middle' font-family='sans-serif' font-size='13' fill='%23adb5bd'%3EGeneration failed%3C/text%3E%3C/svg%3E`,
      prompt: 'Fallback placeholder image',
    };
  }
};

module.exports = { generateImage, generateDalleImage, generateQuickChart };
