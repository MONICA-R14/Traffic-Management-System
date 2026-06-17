const pool = require('../config/db');

async function getVehicleByNumber(vehicle_number) {
  const sql = `
    SELECT *
    FROM vehicles
    WHERE vehicle_number = ?
  `;

  const [rows] = await pool.execute(sql, [vehicle_number ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function linkVehicle(user_id, vehicle_id) {
  const sql = `
    INSERT INTO user_vehicles (user_id, vehicle_id)
    VALUES (?, ?)
  `;

  const [result] = await pool.execute(sql, [user_id ?? null, vehicle_id ?? null]);

  return {
    link_id: result.insertId,
    user_id: user_id ?? null,
    vehicle_id: vehicle_id ?? null,
  };
}

async function getMyVehicles(user_id) {
  const sql = `
    SELECT v.vehicle_id, v.vehicle_number, v.vehicle_type, v.status,
           v.chassis_number, uv.linked_at
    FROM user_vehicles uv
    JOIN vehicles v ON uv.vehicle_id = v.vehicle_id
    WHERE uv.user_id = ?
    ORDER BY uv.linked_at DESC
  `;

  const [rows] = await pool.execute(sql, [user_id ?? null]);
  return rows;
}

async function getMyChallans(user_id) {
  const sql = `
    SELECT c.challan_id, c.location, c.challan_date, c.due_date,
    c.base_fine, c.base_violation_fine, c.fine_multiplier, c.repeat_offense_count, c.fine_amount,
    c.status, c.notes, v.vehicle_number, vl.violation_name, vl.violation_code, vl.severity,
    u.name AS officer_name, u.badge_number AS officer_badge
    FROM challans c
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN user_vehicles uv ON v.vehicle_id = uv.vehicle_id
    JOIN users u ON c.officer_id = u.user_id
    WHERE uv.user_id = ?
    ORDER BY c.challan_date DESC
  `;

  const [rows] = await pool.execute(sql, [user_id ?? null]);
  return rows;
}

async function getChallanById(challan_id) {
  const sql = `
    SELECT *
    FROM challans
    WHERE challan_id = ?
  `;

  const [rows] = await pool.execute(sql, [challan_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function getChallanWithDetails(challan_id) {
  const sql = `
    SELECT c.*, v.vehicle_number, vl.violation_name
    FROM challans c
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    WHERE c.challan_id = ?
    LIMIT 1
  `;
  const [rows] = await pool.execute(sql, [challan_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function getUserEmail(user_id) {
  const [rows] = await pool.execute(
    'SELECT email FROM users WHERE user_id = ? LIMIT 1',
    [user_id ?? null]
  );
  return rows.length > 0 ? rows[0].email : null;
}

async function getUserInfo(user_id) {
  const [rows] = await pool.execute(
    'SELECT email, name FROM users WHERE user_id = ? LIMIT 1',
    [user_id ?? null]
  );
  return rows.length > 0 ? rows[0] : null;
}

async function updatePaymentReceipt(payment_id, receipt_path) {
  await pool.execute(
    'UPDATE payments SET receipt_pdf_url = ? WHERE payment_id = ?',
    [receipt_path ?? null, payment_id ?? null]
  );
}

async function createPayment(challan_id, amount_paid, payment_mode, transaction_ref) {
  const sql = `
    INSERT INTO payments (challan_id, amount_paid, payment_mode, transaction_ref)
    VALUES (?, ?, ?, ?)
  `;

  const [result] = await pool.execute(sql, [
    challan_id ?? null,
    amount_paid ?? null,
    payment_mode ?? null,
    transaction_ref ?? null,
  ]);

  return {
    payment_id: result.insertId,
    challan_id: challan_id ?? null,
    amount_paid: amount_paid ?? null,
    payment_mode: payment_mode ?? null,
    transaction_ref: transaction_ref ?? null,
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

async function getPaymentHistory(user_id) {
  const sql = `
    SELECT p.payment_id, p.amount_paid, p.payment_mode, p.transaction_ref,
    p.payment_date, p.receipt_pdf_url,
    c.challan_id, v.vehicle_number, vl.violation_name
    FROM payments p
    JOIN challans c ON p.challan_id = c.challan_id
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN user_vehicles uv ON v.vehicle_id = uv.vehicle_id
    WHERE uv.user_id = ?
    ORDER BY p.payment_date DESC
  `;

  const [rows] = await pool.execute(sql, [user_id ?? null]);
  return rows;
}

async function unlinkVehicle(user_id, vehicle_id) {
  const [result] = await pool.execute(
    'DELETE FROM user_vehicles WHERE user_id = ? AND vehicle_id = ?',
    [user_id ?? null, vehicle_id ?? null]
  );
  return { affectedRows: result.affectedRows };
}

async function getPaymentForReceipt(payment_id, user_id) {
  const [rows] = await pool.execute(`
    SELECT p.payment_id, p.transaction_ref, p.receipt_pdf_url
    FROM payments p
    JOIN challans c ON p.challan_id = c.challan_id
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN user_vehicles uv ON v.vehicle_id = uv.vehicle_id
    WHERE p.payment_id = ? AND uv.user_id = ?
    LIMIT 1
  `, [payment_id ?? null, user_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

module.exports = {
  getVehicleByNumber,
  linkVehicle,
  getMyVehicles,
  getMyChallans,
  getChallanById,
  getChallanWithDetails,
  getUserEmail,
  getUserInfo,
  updatePaymentReceipt,
  createPayment,
  updateChallanStatus,
  getPaymentHistory,
  unlinkVehicle,
  getPaymentForReceipt,
};