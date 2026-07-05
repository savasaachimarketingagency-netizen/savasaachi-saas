const express = require('express');
const router = express.Router();
const db = require('../db');

// Allowed lead statuses
const ALLOWED_STATUSES = ['New', 'Contacted', 'Qualified', 'Lost'];

/**
 * @route   GET /api/leads
 * @desc    Get all leads (with optional status filters)
 * @access  Public (or Admin)
 */
router.get('/', async (req, res) => {
  const { status } = req.query;

  let queryText = 'SELECT * FROM leads_crm';
  const queryParams = [];

  if (status) {
    if (ALLOWED_STATUSES.includes(status)) {
      queryParams.push(status);
      queryText += ' WHERE status = $1';
    } else {
      return res.status(400).json({
        success: false,
        message: `Invalid status parameter. Allowed values: ${ALLOWED_STATUSES.join(', ')}`
      });
    }
  }

  queryText += ' ORDER BY created_at DESC';

  try {
    const result = await db.query(queryText, queryParams);
    return res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching leads:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve CRM leads',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/leads
 * @desc    Add a new inbound lead
 * @access  Public
 */
router.post('/', async (req, res) => {
  const { name, email, phone, company, status, details } = req.body;

  // Validation
  if (!name || !email) {
    return res.status(400).json({
      success: false,
      message: 'Please provide both name and email'
    });
  }

  // Simple email format verification
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid email address'
    });
  }

  const leadStatus = status || 'New';
  if (!ALLOWED_STATUSES.includes(leadStatus)) {
    return res.status(400).json({
      success: false,
      message: `Invalid status. Allowed statuses: ${ALLOWED_STATUSES.join(', ')}`
    });
  }

  try {
    const result = await db.query(
      `INSERT INTO leads_crm (name, email, phone, company, status, details)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [name, email.toLowerCase(), phone || null, company || null, leadStatus, details || null]
    );

    return res.status(201).json({
      success: true,
      message: 'Lead created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating lead:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error. Failed to add lead to CRM.',
      error: error.message
    });
  }
});

module.exports = router;
