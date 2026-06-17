const pool = require('../config/db');

async function getChallanById(challan_id) {
  const sql = `
    SELECT *
    FROM challans
    WHERE challan_id = ?
  `;

  const [rows] = await pool.execute(sql, [challan_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function getDisputeByChallan(challan_id) {
  const sql = `
    SELECT *
    FROM disputes
    WHERE challan_id = ?
  `;

  const [rows] = await pool.execute(sql, [challan_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function getDisputeById(dispute_id) {
  const sql = `
    SELECT *
    FROM disputes
    WHERE dispute_id = ?
  `;

  const [rows] = await pool.execute(sql, [dispute_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function createDispute(challan_id, user_id, reason) {
  const sql = `
    INSERT INTO disputes (challan_id, user_id, reason)
    VALUES (?, ?, ?)
  `;

  const [result] = await pool.execute(sql, [
    challan_id ?? null,
    user_id ?? null,
    reason ?? null,
  ]);

  return {
    dispute_id: result.insertId,
    challan_id: challan_id ?? null,
    user_id: user_id ?? null,
    reason: reason ?? null,
  };
}

async function getPendingDisputes() {
  const sql = `
    SELECT d.dispute_id, d.reason, d.status, d.created_at,
    c.challan_id, c.base_fine, c.base_violation_fine, c.fine_multiplier,
    c.repeat_offense_count, c.fine_amount, c.due_date, c.challan_date,
    c.status AS challan_status, c.location, c.notes,
    v.vehicle_number, vl.violation_name,
    u.name AS user_name, u.email AS user_email,
    officer.name AS officer_name
    FROM disputes d
    JOIN challans c ON d.challan_id = c.challan_id
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN users u ON d.user_id = u.user_id
    JOIN users officer ON c.officer_id = officer.user_id
    WHERE d.status = 'pending'
    ORDER BY d.created_at DESC
  `;

  const [rows] = await pool.execute(sql);
  return rows;
}

async function getChallanWithOwnership(challan_id, user_id) {
  const sql = `
    SELECT c.*
    FROM challans c
    JOIN user_vehicles uv ON c.vehicle_id = uv.vehicle_id
    WHERE c.challan_id = ? AND uv.user_id = ?
    LIMIT 1
  `;
  const [rows] = await pool.execute(sql, [challan_id ?? null, user_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function resolveDispute(dispute_id, status, admin_remark, resolved_by) {
  const sql = `
    UPDATE disputes
    SET status = ?, admin_remark = ?, resolved_by = ?, resolved_at = NOW()
    WHERE dispute_id = ?
  `;

  const [result] = await pool.execute(sql, [
    status ?? null,
    admin_remark ?? null,
    resolved_by ?? null,
    dispute_id ?? null,
  ]);

  return {
    dispute_id: dispute_id ?? null,
    status: status ?? null,
    admin_remark: admin_remark ?? null,
    resolved_by: resolved_by ?? null,
    affectedRows: result.affectedRows,
  };
}

async function updateChallanStatus(challan_id, status) {
  const sql = `
    UPDATE challans
    SET status = ?
    WHERE challan_id = ?
  `;

  const [result] = await pool.execute(sql, [status ?? null, challan_id ?? null]);

  return {
    challan_id: challan_id ?? null,
    status: status ?? null,
    affectedRows: result.affectedRows,
  };
}

async function getMyDisputes(user_id) {
  const sql = `
    SELECT d.dispute_id, d.reason, d.status, d.admin_remark, d.created_at, d.resolved_at,
    c.challan_id, c.base_fine, c.base_violation_fine, c.fine_multiplier,
    c.repeat_offense_count, c.fine_amount, c.due_date, c.status AS challan_status, c.location,
    v.vehicle_number, vl.violation_name
    FROM disputes d
    JOIN challans c ON d.challan_id = c.challan_id
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    WHERE d.user_id = ?
    ORDER BY d.created_at DESC
  `;

  const [rows] = await pool.execute(sql, [user_id ?? null]);
  return rows;
}

async function getResolvedDisputes() {
  const sql = `
    SELECT d.dispute_id, d.reason, d.status, d.admin_remark, d.created_at, d.resolved_at,
    c.challan_id, c.base_fine, c.fine_amount, c.due_date, c.status AS challan_status, c.location,
    v.vehicle_number, vl.violation_name,
    u.name AS user_name, u.email AS user_email
    FROM disputes d
    JOIN challans c ON d.challan_id = c.challan_id
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN users u ON d.user_id = u.user_id
    WHERE d.status IN ('accepted', 'rejected')
    ORDER BY d.resolved_at DESC
    LIMIT 200
  `;
  const [rows] = await pool.execute(sql);
  return rows;
}

async function getDisputeWithDetails(dispute_id) {
  const [rows] = await pool.execute(`
    SELECT d.dispute_id, d.challan_id, d.user_id, d.reason, d.status,
           d.admin_remark, d.created_at, d.resolved_at,
           v.vehicle_number, vl.violation_name,
           u.name AS user_name, u.email AS user_email
    FROM disputes d
    JOIN challans c ON d.challan_id = c.challan_id
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN users u ON d.user_id = u.user_id
    WHERE d.dispute_id = ?
    LIMIT 1
  `, [dispute_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

module.exports = {
  getChallanById,
  getChallanWithOwnership,
  getDisputeByChallan,
  getDisputeById,
  createDispute,
  getPendingDisputes,
  resolveDispute,
  updateChallanStatus,
  getMyDisputes,
  getResolvedDisputes,
  getDisputeWithDetails,
};