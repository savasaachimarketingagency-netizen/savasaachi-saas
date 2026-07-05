const express = require('express');
const router = express.Router();
const db = require('../db');

// Allowed roles list
const ALLOWED_ROLES = ['Admin', 'Editor', 'Developer', 'SEO'];

/**
 * @route   GET /api/users
 * @desc    Retrieve all team members
 * @access  Public (or Admin/Team)
 */
router.get('/', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC'
    );
    return res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve team members',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/users
 * @desc    Add a new team member
 * @access  Public (or Admin)
 */
router.post('/', async (req, res) => {
  const { name, email, role } = req.body;

  // Basic validation
  if (!name || !email || !role) {
    return res.status(400).json({
      success: false,
      message: 'Please provide all required fields: name, email, and role'
    });
  }

  // Role validation
  if (!ALLOWED_ROLES.includes(role)) {
    return res.status(400).json({
      success: false,
      message: `Invalid role. Allowed roles are: ${ALLOWED_ROLES.join(', ')}`
    });
  }

  // Simple email regex validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid email address'
    });
  }

  try {
    const result = await db.query(
      'INSERT INTO users (name, email, role) VALUES ($1, $2, $3) RETURNING id, name, email, role, created_at',
      [name, email.toLowerCase(), role]
    );

    return res.status(201).json({
      success: true,
      message: 'Team member added successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error adding user:', error);
    // Handle unique constraint violation on email
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: 'A team member with this email already exists'
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Server error. Failed to add team member.',
      error: error.message
    });
  }
});

/**
 * @route   DELETE /api/users/:id
 * @desc    Delete a team member
 * @access  Public (or Admin)
 */
router.delete('/:id', async (req, res) => {
  const { id } = req.params;

  // Basic validation for UUID
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid team member ID format (must be a valid UUID)'
    });
  }

  try {
    const result = await db.query(
      'DELETE FROM users WHERE id = $1 RETURNING id, name, email',
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Team member not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Team member deleted successfully',
      deletedUser: result.rows[0]
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error. Failed to delete team member.',
      error: error.message
    });
  }
});

module.exports = router;
