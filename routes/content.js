const express = require('express');
const router = express.Router();
const { generateStepGuide } = require('../services/gemini');

// Dynamic route to generate instructions without any hardcoded templates
router.post('/generate-script', async (req, res) => {
  try {
    const { day, task_title, phase } = req.body;

    if (!task_title) {
      return res.status(400).json({
        success: false,
        message: 'Task title is required to generate dynamic blueprints.'
      });
    }

    console.log(`[Savasaachi AI] Generating custom blueprint for Day ${day || 'N/A'}: ${task_title}`);

    const generatedContent = await generateStepGuide({
      day: day || 'Dynamic Execution',
      phase: phase || 'General Operations',
      title: task_title,
      description: task_title
    });

    return res.json({
      success: true,
      data: {
        script: generatedContent,
        directives: null,
        prompt: prompt
      }
    });

  } catch (error) {
    console.error('Error in script generation route:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate dynamic marketing script',
      error: error.message
    });
  }
});

module.exports = router;