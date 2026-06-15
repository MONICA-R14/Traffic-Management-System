const pool = require('../config/db');

async function createNotification(user_id, message, type = 'dispute') {
  const sql = `INSERT INTO notifications (user_id, message, type) VALUES (?, ?, ?)`;
  const [result] = await pool.execute(sql, [user_id ?? null, message ?? null, type]);
  return {
    notif_id: result.insertId,
    user_id: user_id ?? null,
    message: message ?? null,
    type,
  };
}

async function getNotifications(user_id) {
  const sql = `
    SELECT notif_id, message, type, is_read, created_at
    FROM notifications
    WHERE user_id = ?
    ORDER BY created_at DESC
  `;
  const [rows] = await pool.execute(sql, [user_id ?? null]);
  return rows;
}

async function markAllRead(user_id) {
  const [result] = await pool.execute(
    'UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0',
    [user_id ?? null]
  );
  return { affectedRows: result.affectedRows };
}

module.exports = { createNotification, getNotifications, markAllRead };
