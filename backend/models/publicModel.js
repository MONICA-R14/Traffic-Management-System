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
    SELECT COUNT(*) AS pending_count,
    COALESCE(SUM(
      c.base_fine +
      CASE
        WHEN DATEDIFF(NOW(), c.due_date) <= 0 THEN 0
        WHEN DATEDIFF(NOW(), c.due_date) <= 7 THEN ROUND(c.base_fine * 0.10, 2)
        WHEN DATEDIFF(NOW(), c.due_date) <= 14 THEN ROUND(c.base_fine * 0.20, 2)
        ELSE ROUND(c.base_fine * 0.30, 2)
      END
    ), 0) AS total_due
    FROM challans c
    WHERE c.vehicle_id = ? AND c.status = 'unpaid'
  `;

  const [rows] = await pool.execute(sql, [vehicle_id ?? null]);
  return rows.length > 0 ? rows[0] : { pending_count: 0, total_due: 0 };
}

module.exports = {
  getVehicleByNumber,
  getVehiclePendingChallans,
};