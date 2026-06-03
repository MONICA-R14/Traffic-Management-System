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
    c.challan_id, c.base_fine, c.location,
    v.vehicle_number, vl.violation_name,
    u.name AS user_name, u.email AS user_email
    FROM disputes d
    JOIN challans c ON d.challan_id = c.challan_id
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN users u ON d.user_id = u.user_id
    WHERE d.status = 'pending'
    ORDER BY d.created_at DESC
  `;

  const [rows] = await pool.execute(sql);
  return rows;
}

async function resolveDispute(dispute_id, status, admin_remark) {
  const sql = `
    UPDATE disputes
    SET status = ?, admin_remark = ?
    WHERE dispute_id = ?
  `;

  const [result] = await pool.execute(sql, [
    status ?? null,
    admin_remark ?? null,
    dispute_id ?? null,
  ]);

  return {
    dispute_id: dispute_id ?? null,
    status: status ?? null,
    admin_remark: admin_remark ?? null,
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
    SELECT d.dispute_id, d.reason, d.status, d.admin_remark, d.created_at,
    c.challan_id, c.base_fine, c.location,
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

module.exports = {
  getChallanById,
  getDisputeByChallan,
  getDisputeById,
  createDispute,
  getPendingDisputes,
  resolveDispute,
  updateChallanStatus,
  getMyDisputes,
};