const express = require('express');
const router = express.Router();
const db = require('../db');

/**
 * @route   GET /api/roadmap
 * @desc    Retrieve all 30 days steps of the Savasaachi Content Matrix
 * @access  Public
 */
router.get('/', async (req, res) => {
  try {
    let result = await db.query('SELECT * FROM roadmap_steps ORDER BY day_number ASC');
    
    // Auto-reseed if the database tables are empty, outdated, or contain placeholder steps
    const hasPlaceholders = result.rows.some(row => 
      row.title.includes('Campaign Conversion Setup') || 
      row.title.includes('Future Blueprint Scaling') ||
      row.title.includes('Visual Funnel Strategy Execution')
    );
    
    if (result.rows.length < 30 || hasPlaceholders || req.query.reseed === 'true') {
      console.log('Self-healing DB: Detected outdated schema, placeholders, or explicit reseed flag. Seeding database dynamically...');
      await db.initDatabase();
      // Re-query to fetch the fresh seeded steps
      result = await db.query('SELECT * FROM roadmap_steps ORDER BY day_number ASC');
    }

    // Parse JSON columns for frontend convenience
    const parsedRows = result.rows.map(row => ({
      ...row,
      carousel_data: JSON.parse(row.carousel_data),
      reel_1_data: JSON.parse(row.reel_1_data),
      reel_2_data: JSON.parse(row.reel_2_data),
      stories_data: JSON.parse(row.stories_data),
      completed_tasks: JSON.parse(row.completed_tasks || '[]')
    }));

    return res.status(200).json({
      success: true,
      count: parsedRows.length,
      data: parsedRows
    });
  } catch (error) {
    console.error('Error fetching roadmap steps:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve roadmap checklist',
      error: error.message
    });
  }
});

/**
 * @route   PATCH /api/roadmap/:day
 * @desc    Update completed sub-tasks array for a specific day
 * @access  Public
 */
router.patch('/:day', async (req, res) => {
  const { day } = req.params;
  const { completed_tasks } = req.body;

  const dayNumber = parseInt(day, 10);
  if (isNaN(dayNumber) || dayNumber < 1 || dayNumber > 30) {
    return res.status(400).json({
      success: false,
      message: 'Invalid day number. Must be an integer between 1 and 30.'
    });
  }

  if (!Array.isArray(completed_tasks)) {
    return res.status(400).json({
      success: false,
      message: 'completed_tasks must be an array.'
    });
  }

  // Determine overall status based on complete checklist parameters (8 total sub-items)
  const overallStatus = completed_tasks.length === 8 ? 'Completed' : 'Pending';

  try {
    const result = await db.query(
      `UPDATE roadmap_steps 
       SET completed_tasks = $1, status = $2, updated_at = CURRENT_TIMESTAMP
       WHERE day_number = $3 
       RETURNING *`,
      [JSON.stringify(completed_tasks), overallStatus, dayNumber]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: `Day ${dayNumber} roadmap item not found`
      });
    }

    const updatedRow = result.rows[0];
    const parsedRow = {
      ...updatedRow,
      carousel_data: JSON.parse(updatedRow.carousel_data),
      reel_1_data: JSON.parse(updatedRow.reel_1_data),
      reel_2_data: JSON.parse(updatedRow.reel_2_data),
      stories_data: JSON.parse(updatedRow.stories_data),
      completed_tasks: JSON.parse(updatedRow.completed_tasks || '[]')
    };

    return res.status(200).json({
      success: true,
      message: `Day ${dayNumber} tasks updated successfully`,
      data: parsedRow
    });
  } catch (error) {
    console.error(`Error updating Day ${day} tasks:`, error);
    return res.status(500).json({
      success: false,
      message: `Failed to update status for Day ${day}`,
      error: error.message
    });
  }
});

module.exports = router;
