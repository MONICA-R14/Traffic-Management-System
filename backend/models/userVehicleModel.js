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
    SELECT v.vehicle_id, v.vehicle_number, v.vehicle_type, uv.linked_at
    FROM user_vehicles uv
    JOIN vehicles v ON uv.vehicle_id = v.vehicle_id
    WHERE uv.user_id = ?
  `;

  const [rows] = await pool.execute(sql, [user_id ?? null]);
  return rows;
}

async function getMyChallans(user_id) {
  const sql = `
    SELECT c.challan_id, c.location, c.challan_date, c.due_date, c.base_fine, c.status,
    v.vehicle_number, vl.violation_name, vl.violation_code,
    CASE
      WHEN c.status != 'unpaid' THEN 0
      WHEN DATEDIFF(NOW(), c.due_date) <= 0 THEN 0
      WHEN DATEDIFF(NOW(), c.due_date) <= 7 THEN ROUND(c.base_fine * 0.10, 2)
      WHEN DATEDIFF(NOW(), c.due_date) <= 14 THEN ROUND(c.base_fine * 0.20, 2)
      ELSE ROUND(c.base_fine * 0.30, 2)
    END AS late_fee
    FROM challans c
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN user_vehicles uv ON v.vehicle_id = uv.vehicle_id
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
    SELECT p.payment_id, p.amount_paid, p.payment_mode, p.transaction_ref, p.payment_date,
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

module.exports = {
  getVehicleByNumber,
  linkVehicle,
  getMyVehicles,
  getMyChallans,
  getChallanById,
  createPayment,
  updateChallanStatus,
  getPaymentHistory,
};