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

async function getVehiclePendingChallans(vehicle_id) {
  const sql = `
    SELECT base_fine, fine_amount, due_date, status
    FROM challans
    WHERE vehicle_id = ? AND status IN ('unpaid', 'disputed')
  `;

  const [rows] = await pool.execute(sql, [vehicle_id ?? null]);
  return rows;
}

module.exports = {
  getVehicleByNumber,
  getVehiclePendingChallans,
};