const pool = require('../config/db');

async function getVehicleByNumber(vehicle_number) {
  const sql = `
    SELECT *
    FROM vehicles
    WHERE vehicle_number = ?
    LIMIT 1
  `;

  const [rows] = await pool.execute(sql, [vehicle_number ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function createVehicle(vehicle_number, vehicle_type, jurisdiction_id) {
  const sql = `
    INSERT INTO vehicles (
      vehicle_number,
      vehicle_type,
      jurisdiction_id
    )
    VALUES (?, ?, ?)
  `;

  const [result] = await pool.execute(sql, [
    vehicle_number ?? null,
    vehicle_type ?? null,
    jurisdiction_id ?? null,
  ]);

  return {
    vehicle_id: result.insertId,
    vehicle_number: vehicle_number ?? null,
    vehicle_type: vehicle_type ?? null,
    jurisdiction_id: jurisdiction_id ?? null,
  };
}

async function getViolationById(violation_id) {
  const sql = `
    SELECT *
    FROM violations
    WHERE violation_id = ? AND is_active = 1
    LIMIT 1
  `;

  const [rows] = await pool.execute(sql, [violation_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function createChallan(vehicle_id, violation_id, officer_id, location, base_fine, due_date, notes) {
  const sql = `
    INSERT INTO challans (
      vehicle_id,
      violation_id,
      officer_id,
      shift_id,
      location,
      challan_date,
      due_date,
      base_fine,
      status,
      notes
    )
    VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?)
  `;

  const [result] = await pool.execute(sql, [
    vehicle_id ?? null,
    violation_id ?? null,
    officer_id ?? null,
    null,
    location ?? null,
    due_date ?? null,
    base_fine ?? null,
    'unpaid',
    notes ?? null,
  ]);

  return {
    challan_id: result.insertId,
    vehicle_id: vehicle_id ?? null,
    violation_id: violation_id ?? null,
    officer_id: officer_id ?? null,
    shift_id: null,
    location: location ?? null,
    due_date: due_date ?? null,
    base_fine: base_fine ?? null,
    status: 'unpaid',
    notes: notes ?? null,
  };
}

async function getMyChallans(officer_id) {
  const sql = `
    SELECT
      c.challan_id,
      c.location,
      c.challan_date,
      c.due_date,
      c.base_fine,
      c.status,
      v.vehicle_number,
      v.vehicle_type,
      vl.violation_name,
      vl.violation_code
    FROM challans c
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    WHERE c.officer_id = ?
    ORDER BY c.challan_date DESC
  `;

  const [rows] = await pool.execute(sql, [officer_id ?? null]);
  return rows;
}

module.exports = {
  getVehicleByNumber,
  createVehicle,
  getViolationById,
  createChallan,
  getMyChallans,
};