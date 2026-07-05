const express = require('express');
const router = express.Router();
const db = require('../db');

// Allowed status values
const ALLOWED_STATUSES = ['Active', 'Inactive'];

/**
 * @route   GET /api/clients
 * @desc    Get all clients (with associated lead details)
 * @access  Public
 */
router.get('/', async (req, res) => {
  try {
    const queryText = `
      SELECT c.id, c.name, c.brand_niche, c.status, c.associated_lead, c.created_at,
             u.name as lead_name, u.email as lead_email, u.role as lead_role
      FROM clients c
      LEFT JOIN users u ON c.associated_lead = u.id
      ORDER BY c.created_at DESC
    `;
    const result = await db.query(queryText);
    
    const clients = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      brand_niche: row.brand_niche,
      status: row.status,
      created_at: row.created_at,
      associated_lead: row.associated_lead ? {
        id: row.associated_lead,
        name: row.lead_name,
        email: row.lead_email,
        role: row.lead_role
      } : null
    }));

    return res.status(200).json({
      success: true,
      count: clients.length,
      data: clients
    });
  } catch (error) {
    console.error('Error fetching clients:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve client directory',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/clients
 * @desc    Add a new client
 * @access  Public
 */
router.post('/', async (req, res) => {
  const { name, brand_niche, associated_lead, status } = req.body;

  if (!name || !brand_niche) {
    return res.status(400).json({
      success: false,
      message: 'Please provide both client name and brand_niche'
    });
  }

  const clientStatus = status || 'Active';
  if (!ALLOWED_STATUSES.includes(clientStatus)) {
    return res.status(400).json({
      success: false,
      message: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}`
    });
  }

  try {
    // If associated_lead is provided, verify user exists
    if (associated_lead) {
      const userCheck = await db.query('SELECT id FROM users WHERE id = $1', [associated_lead]);
      if (userCheck.rowCount === 0) {
        return res.status(400).json({
          success: false,
          message: 'Assigned team lead does not exist'
        });
      }
    }

    const result = await db.query(
      `INSERT INTO clients (name, brand_niche, associated_lead, status)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, brand_niche, associated_lead, status, created_at`,
      [name, brand_niche, associated_lead || null, clientStatus]
    );

    return res.status(201).json({
      success: true,
      message: 'Client registered successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error registering client:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error. Failed to add client.',
      error: error.message
    });
  }
});

module.exports = router;
