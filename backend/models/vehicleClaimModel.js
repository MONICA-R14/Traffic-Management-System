const pool = require('../config/db');

async function getVehicleByNumber(vehicle_number) {
  const [rows] = await pool.execute(
    'SELECT * FROM vehicles WHERE vehicle_number = ? LIMIT 1',
    [vehicle_number ?? null]
  );
  return rows.length > 0 ? rows[0] : null;
}

async function createVehicleForClaim(vehicle_number, vehicle_type, chassis_number) {
  const sql = `
    INSERT INTO vehicles (vehicle_number, vehicle_type, chassis_number, status)
    VALUES (?, ?, ?, 'pending_claim')
  `;
  const [result] = await pool.execute(sql, [
    vehicle_number ?? null,
    vehicle_type ?? null,
    chassis_number ?? null,
  ]);
  return {
    vehicle_id: result.insertId,
    vehicle_number: vehicle_number ?? null,
    vehicle_type: vehicle_type ?? null,
    chassis_number: chassis_number ?? null,
    status: 'pending_claim',
  };
}

async function setVehicleClaimed(vehicle_id, owner_user_id) {
  await pool.execute(
    "UPDATE vehicles SET status = 'claimed', owner_user_id = ? WHERE vehicle_id = ?",
    [owner_user_id ?? null, vehicle_id ?? null]
  );
}

async function setVehicleUnregistered(vehicle_id) {
  await pool.execute(
    "UPDATE vehicles SET status = 'unregistered', owner_user_id = NULL WHERE vehicle_id = ?",
    [vehicle_id ?? null]
  );
}

async function createClaim(vehicle_id, user_id, claim_type, chassis_last4, rc_document_path, status) {
  const sql = `
    INSERT INTO vehicle_claims (vehicle_id, user_id, claim_type, chassis_last4, rc_document_path, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  const [result] = await pool.execute(sql, [
    vehicle_id ?? null,
    user_id ?? null,
    claim_type ?? null,
    chassis_last4 ?? null,
    rc_document_path ?? null,
    status ?? 'pending',
  ]);
  return {
    id: result.insertId,
    vehicle_id: vehicle_id ?? null,
    user_id: user_id ?? null,
    claim_type: claim_type ?? null,
    chassis_last4: chassis_last4 ?? null,
    rc_document_path: rc_document_path ?? null,
    status: status ?? 'pending',
  };
}

async function getPendingClaims() {
  const sql = `
    SELECT
      vc.id, vc.claim_type, vc.status, vc.chassis_last4, vc.rc_document_path, vc.created_at,
      v.vehicle_id, v.vehicle_number, v.vehicle_type, v.chassis_number, v.status AS vehicle_status,
      u.user_id, u.name AS user_name, u.email AS user_email
    FROM vehicle_claims vc
    JOIN vehicles v ON vc.vehicle_id = v.vehicle_id
    JOIN users u ON vc.user_id = u.user_id
    WHERE vc.status = 'pending'
    ORDER BY vc.created_at DESC
  `;
  const [rows] = await pool.execute(sql);
  return rows;
}

async function getClaimById(id) {
  const [rows] = await pool.execute(
    'SELECT * FROM vehicle_claims WHERE id = ? LIMIT 1',
    [id ?? null]
  );
  return rows.length > 0 ? rows[0] : null;
}

async function resolveClaim(id, status, admin_remark, reviewed_by) {
  const sql = `
    UPDATE vehicle_claims
    SET status = ?, admin_remark = ?, reviewed_by = ?, reviewed_at = NOW()
    WHERE id = ?
  `;
  const [result] = await pool.execute(sql, [
    status ?? null,
    admin_remark ?? null,
    reviewed_by ?? null,
    id ?? null,
  ]);
  return { id, status, admin_remark, reviewed_by, affectedRows: result.affectedRows };
}

module.exports = {
  getVehicleByNumber,
  createVehicleForClaim,
  setVehicleClaimed,
  setVehicleUnregistered,
  createClaim,
  getPendingClaims,
  getClaimById,
  resolveClaim,
};
