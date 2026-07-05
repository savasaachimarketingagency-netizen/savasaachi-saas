const express = require('express');
const router = express.Router();
const db = require('../db');

/**
 * @route   GET /api/tasks
 * @desc    Get all tasks (with user details)
 * @access  Public
 */
router.get('/', async (req, res) => {
  const { status, assigned_to } = req.query;
  
  let queryText = `
    SELECT t.id, t.task_name, t.description, t.status, t.due_date, t.created_at, t.updated_at,
           u.id as user_id, u.name as user_name, u.email as user_email, u.role as user_role
    FROM tasks t
    LEFT JOIN users u ON t.assigned_to = u.id
  `;
  
  const queryParams = [];
  const conditions = [];

  if (status) {
    queryParams.push(status);
    conditions.push(`t.status = $${queryParams.length}`);
  }

  if (assigned_to) {
    queryParams.push(assigned_to);
    conditions.push(`t.assigned_to = $${queryParams.length}`);
  }

  if (conditions.length > 0) {
    queryText += ' WHERE ' + conditions.join(' AND ');
  }

  queryText += ' ORDER BY t.due_date ASC, t.created_at DESC';

  try {
    const result = await db.query(queryText, queryParams);
    
    // Format the response objects nicely
    const tasks = result.rows.map(row => ({
      id: row.id,
      task_name: row.task_name,
      description: row.description,
      status: row.status,
      due_date: row.due_date,
      created_at: row.created_at,
      updated_at: row.updated_at,
      assigned_to: row.user_id ? {
        id: row.user_id,
        name: row.user_name,
        email: row.user_email,
        role: row.user_role
      } : null
    }));

    return res.status(200).json({
      success: true,
      count: tasks.length,
      data: tasks
    });
  } catch (error) {
    console.error('Error fetching tasks:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve tasks',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/tasks
 * @desc    Create a new task
 * @access  Public
 */
router.post('/', async (req, res) => {
  const { task_name, description, status, due_date, assigned_to } = req.body;

  if (!task_name || !due_date) {
    return res.status(400).json({
      success: false,
      message: 'Please provide task_name and due_date (YYYY-MM-DD)'
    });
  }

  // Validate date format (YYYY-MM-DD)
  if (isNaN(Date.parse(due_date))) {
    return res.status(400).json({
      success: false,
      message: 'Invalid due_date format. Please use YYYY-MM-DD.'
    });
  }

  // Validate status if provided
  const validStatuses = ['Pending', 'In Progress', 'Completed'];
  const taskStatus = status || 'Pending';
  if (!validStatuses.includes(taskStatus)) {
    return res.status(400).json({
      success: false,
      message: `Invalid status. Allowed statuses are: ${validStatuses.join(', ')}`
    });
  }

  try {
    // If assigned_to is provided, verify user exists
    if (assigned_to) {
      const userCheck = await db.query('SELECT id FROM users WHERE id = $1', [assigned_to]);
      if (userCheck.rowCount === 0) {
        return res.status(400).json({
          success: false,
          message: 'Assigned user does not exist'
        });
      }
    }

    const result = await db.query(
      `INSERT INTO tasks (task_name, description, status, due_date, assigned_to)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, task_name, description, status, due_date, assigned_to, created_at`,
      [task_name, description || null, taskStatus, due_date, assigned_to || null]
    );

    return res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating task:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error. Failed to create task.',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/tasks/shift
 * @desc    Shift task due dates by a specified number of days
 * @access  Public
 */
router.post('/shift', async (req, res) => {
  const { days, taskId, status, assignedTo } = req.body;

  // Validate 'days' input
  const shiftDays = parseInt(days, 10);
  if (isNaN(shiftDays)) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid integer for "days" to shift the due dates'
    });
  }

  let queryText = 'UPDATE tasks SET due_date = due_date + $1';
  const queryParams = [shiftDays];
  const conditions = [];

  // Build filtering conditions dynamically
  if (taskId) {
    queryParams.push(taskId);
    conditions.push(`id = $${queryParams.length}`);
  }

  if (status) {
    queryParams.push(status);
    conditions.push(`status = $${queryParams.length}`);
  }

  if (assignedTo) {
    queryParams.push(assignedTo);
    conditions.push(`assigned_to = $${queryParams.length}`);
  }

  // If no filters are provided, shift only incomplete tasks by default to prevent editing history
  if (conditions.length === 0) {
    conditions.push("status IN ('Pending', 'In Progress')");
  }

  queryText += ' WHERE ' + conditions.join(' AND ') + ' RETURNING id, task_name, status, due_date';

  try {
    const result = await db.query(queryText, queryParams);
    
    return res.status(200).json({
      success: true,
      message: `Shifted due dates by ${shiftDays} days successfully`,
      updatedCount: result.rowCount,
      data: result.rows
    });
  } catch (error) {
    console.error('Error shifting task due dates:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error. Failed to shift task due dates.',
      error: error.message
    });
  }
});

/**
 * @route   PATCH /api/tasks/:id
 * @desc    Update specific task fields (status, due_date, assignee, description)
 * @access  Public
 */
router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  const { status, due_date, assigned_to, task_name, description } = req.body;

  const numericId = parseInt(id, 10);
  if (isNaN(numericId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid task ID format'
    });
  }

  // Validate status if provided
  if (status) {
    const validStatuses = ['Pending', 'In Progress', 'Completed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed statuses: ${validStatuses.join(', ')}`
      });
    }
  }

  // Validate date if provided
  if (due_date && isNaN(Date.parse(due_date))) {
    return res.status(400).json({
      success: false,
      message: 'Invalid due_date format. Please use YYYY-MM-DD.'
    });
  }

  const setFields = [];
  const queryParams = [];

  const addField = (fieldName, val) => {
    if (val !== undefined) {
      queryParams.push(val);
      setFields.push(`${fieldName} = $${queryParams.length}`);
    }
  };

  addField('status', status);
  addField('due_date', due_date);
  addField('assigned_to', assigned_to === '' ? null : assigned_to);
  addField('task_name', task_name);
  addField('description', description);

  if (setFields.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No fields provided to update'
    });
  }

  queryParams.push(numericId);
  const queryText = `
    UPDATE tasks 
    SET ${setFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
    WHERE id = $${queryParams.length} 
    RETURNING id, task_name, description, status, due_date, assigned_to, created_at, updated_at
  `;

  try {
    const result = await db.query(queryText, queryParams);
    
    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Task updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating task:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error. Failed to update task.',
      error: error.message
    });
  }
});

module.exports = router;

