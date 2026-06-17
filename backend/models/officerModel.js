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

async function createVehicle(vehicle_number, vehicle_type, jurisdiction_id, chassis_number) {
  const sql = `
    INSERT INTO vehicles (
      vehicle_number,
      vehicle_type,
      jurisdiction_id,
      chassis_number
    )
    VALUES (?, ?, ?, ?)
  `;

  const [result] = await pool.execute(sql, [
    vehicle_number ?? null,
    vehicle_type ?? null,
    jurisdiction_id ?? null,
    chassis_number ?? null,
  ]);

  return {
    vehicle_id: result.insertId,
    vehicle_number: vehicle_number ?? null,
    vehicle_type: vehicle_type ?? null,
    jurisdiction_id: jurisdiction_id ?? null,
    chassis_number: chassis_number ?? null,
  };
}

async function countVehiclePastOffenses(vehicle_id) {
  const sql = `
    SELECT COUNT(*) AS offense_count
    FROM challans
    WHERE vehicle_id = ?
      AND status IN ('paid', 'unpaid', 'disputed')
  `;
  const [rows] = await pool.execute(sql, [vehicle_id ?? null]);
  return Number(rows[0]?.offense_count ?? 0);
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

async function createChallan(
  vehicle_id, violation_id, officer_id, location,
  base_violation_fine, due_date, notes,
  repeat_offense_count, fine_multiplier, fine_amount,
  shift_id = null, anomaly_flags = null, court_referred = false
) {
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
      base_violation_fine,
      fine_multiplier,
      repeat_offense_count,
      fine_amount,
      status,
      notes,
      anomaly_flags,
      court_referred
    )
    VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const [result] = await pool.execute(sql, [
    vehicle_id ?? null,
    violation_id ?? null,
    officer_id ?? null,
    shift_id ?? null,
    location ?? null,
    due_date ?? null,
    base_violation_fine ?? null,
    base_violation_fine ?? null,
    fine_multiplier ?? 1.00,
    repeat_offense_count ?? 0,
    fine_amount ?? null,
    'unpaid',
    notes ?? null,
    anomaly_flags ?? null,
    court_referred ? 1 : 0,
  ]);

  return {
    challan_id: result.insertId,
    vehicle_id: vehicle_id ?? null,
    violation_id: violation_id ?? null,
    officer_id: officer_id ?? null,
    shift_id: shift_id ?? null,
    location: location ?? null,
    due_date: due_date ?? null,
    base_violation_fine: base_violation_fine ?? null,
    fine_multiplier: fine_multiplier ?? 1.00,
    repeat_offense_count: repeat_offense_count ?? 0,
    fine_amount: fine_amount ?? null,
    status: 'unpaid',
    notes: notes ?? null,
    anomaly_flags: anomaly_flags ?? null,
    court_referred: court_referred ? 1 : 0,
  };
}

async function getMyChallans(officer_id) {
  const sql = `
    SELECT
      c.challan_id,
      c.location,
      c.challan_date,
      c.created_at,
      c.due_date,
      c.base_fine,
      c.base_violation_fine,
      c.fine_multiplier,
      c.repeat_offense_count,
      c.fine_amount,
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

async function getActiveShift(officer_id) {
  const sql = `
    SELECT *
    FROM officer_shifts
    WHERE officer_id = ? AND status = 'active'
    LIMIT 1
  `;

  const [rows] = await pool.execute(sql, [officer_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function startShift(officer_id, beat_area, jurisdiction_id) {
  const sql = `
    INSERT INTO officer_shifts (officer_id, shift_start, beat_area, jurisdiction_id, status)
    VALUES (?, NOW(), ?, ?, 'active')
  `;

  const [result] = await pool.execute(sql, [
    officer_id ?? null,
    beat_area ?? null,
    jurisdiction_id ?? null,
  ]);

  return {
    shift_id: result.insertId,
    officer_id: officer_id ?? null,
    beat_area: beat_area ?? null,
    jurisdiction_id: jurisdiction_id ?? null,
    status: 'active',
  };
}

async function endShift(shift_id) {
  const sql = `
    UPDATE officer_shifts
    SET status = 'completed', shift_end = NOW()
    WHERE shift_id = ?
  `;

  const [result] = await pool.execute(sql, [shift_id ?? null]);

  return {
    shift_id: shift_id ?? null,
    affectedRows: result.affectedRows,
  };
}

async function getMyShifts(officer_id) {
  const sql = `
    SELECT os.*,
      TIMESTAMPDIFF(MINUTE, os.shift_start, COALESCE(os.shift_end, NOW())) AS duration_minutes,
      (SELECT COUNT(*) FROM challans c WHERE c.shift_id = os.shift_id) AS challan_count
    FROM officer_shifts os
    WHERE os.officer_id = ?
    ORDER BY os.created_at DESC
  `;
  const [rows] = await pool.execute(sql, [officer_id ?? null]);
  return rows;
}

async function getShiftChallans(shift_id, officer_id) {
  const sql = `
    SELECT
      c.challan_id, c.location, c.challan_date, c.fine_amount,
      c.base_fine, c.status, c.anomaly_flags,
      v.vehicle_number, v.vehicle_type,
      vl.violation_name, vl.severity
    FROM challans c
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    WHERE c.shift_id = ? AND c.officer_id = ?
    ORDER BY c.challan_date DESC
  `;
  const [rows] = await pool.execute(sql, [shift_id ?? null, officer_id ?? null]);
  return rows;
}

async function getAllShiftsForAdmin(officer_id = null) {
  let sql = `
    SELECT
      os.shift_id, os.officer_id, os.shift_start, os.shift_end,
      os.beat_area, os.jurisdiction_id, os.status, os.created_at,
      TIMESTAMPDIFF(MINUTE, os.shift_start, COALESCE(os.shift_end, NOW())) AS duration_minutes,
      (SELECT COUNT(*) FROM challans c WHERE c.shift_id = os.shift_id) AS challans_in_shift,
      u.name AS officer_name, u.badge_number
    FROM officer_shifts os
    JOIN users u ON os.officer_id = u.user_id
  `;
  const values = [];
  if (officer_id !== null) {
    sql += ' WHERE os.officer_id = ?';
    values.push(officer_id);
  }
  sql += ' ORDER BY os.created_at DESC';
  const [rows] = await pool.execute(sql, values);
  return rows;
}

async function getShiftChallansAdmin(shift_id) {
  const sql = `
    SELECT
      c.challan_id, c.location, c.challan_date, c.fine_amount,
      c.base_fine, c.status, c.anomaly_flags,
      v.vehicle_number, v.vehicle_type,
      vl.violation_name, vl.severity
    FROM challans c
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    WHERE c.shift_id = ?
    ORDER BY c.challan_date DESC
  `;
  const [rows] = await pool.execute(sql, [shift_id ?? null]);
  return rows;
}

async function getOfficerAnomalies(officer_id) {
  const sql = `
    SELECT
      c.challan_id, c.anomaly_flags, c.location, c.challan_date,
      c.fine_amount, c.status,
      v.vehicle_number
    FROM challans c
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    WHERE c.officer_id = ? AND c.anomaly_flags IS NOT NULL
    ORDER BY c.challan_date DESC
  `;
  const [rows] = await pool.execute(sql, [officer_id ?? null]);
  return rows;
}

async function getChallanByIdAndOfficer(challan_id, officer_id) {
  const sql = `
    SELECT *
    FROM challans
    WHERE challan_id = ? AND officer_id = ?
    LIMIT 1
  `;

  const [rows] = await pool.execute(sql, [challan_id ?? null, officer_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function cancelChallan(challan_id, cancelled_reason, cancelled_by) {
  const sql = `
    UPDATE challans
    SET status = 'cancelled', cancelled_reason = ?, cancelled_by = ?, cancelled_at = NOW()
    WHERE challan_id = ?
  `;

  const [result] = await pool.execute(sql, [cancelled_reason ?? null, cancelled_by ?? null, challan_id ?? null]);

  return {
    challan_id: challan_id ?? null,
    cancelled_reason: cancelled_reason ?? null,
    cancelled_by: cancelled_by ?? null,
    affectedRows: result.affectedRows,
  };
}

async function getOwnerEmail(user_id) {
  const [rows] = await pool.execute(
    'SELECT email FROM users WHERE user_id = ? LIMIT 1',
    [user_id ?? null]
  );
  return rows.length > 0 ? rows[0].email : null;
}

async function getOwnerInfo(user_id) {
  const [rows] = await pool.execute(
    'SELECT email, name FROM users WHERE user_id = ? LIMIT 1',
    [user_id ?? null]
  );
  return rows.length > 0 ? rows[0] : null;
}

async function getOfficerBeatArea(user_id) {
  const [rows] = await pool.execute(
    'SELECT beat_area FROM users WHERE user_id = ? LIMIT 1',
    [user_id ?? null]
  );
  return rows.length > 0 ? rows[0].beat_area : null;
}

async function getChallansWithAnomalies(jurisdiction_id = null) {
  let sql = `
    SELECT
      c.challan_id, c.anomaly_flags, c.location, c.challan_date,
      c.fine_amount, c.base_fine, c.status,
      v.vehicle_number, v.jurisdiction_id AS vehicle_jurisdiction_id,
      vl.violation_name,
      u.name AS officer_name, u.badge_number,
      s.shift_id, s.shift_start, s.shift_end, s.beat_area AS shift_beat_area
    FROM challans c
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN users u ON c.officer_id = u.user_id
    LEFT JOIN officer_shifts s ON c.shift_id = s.shift_id
    WHERE c.anomaly_flags IS NOT NULL
  `;
  const values = [];
  if (jurisdiction_id !== null && jurisdiction_id !== undefined) {
    sql += ' AND v.jurisdiction_id = ?';
    values.push(jurisdiction_id);
  }
  sql += ' ORDER BY c.challan_date DESC';
  const [rows] = await pool.execute(sql, values);
  return rows;
}

async function getJurisdictionFine(jurisdiction_id, violation_id) {
  if (jurisdiction_id === null || jurisdiction_id === undefined) return null;
  const [rows] = await pool.execute(
    'SELECT base_fine FROM jurisdiction_violation_fines WHERE jurisdiction_id = ? AND violation_id = ? LIMIT 1',
    [jurisdiction_id, violation_id]
  );
  return rows.length > 0 ? Number(rows[0].base_fine) : null;
}

async function getOfficerJurisdictionId(user_id) {
  const [rows] = await pool.execute(
    'SELECT jurisdiction_id FROM users WHERE user_id = ? LIMIT 1',
    [user_id ?? null]
  );
  return rows.length > 0 ? rows[0].jurisdiction_id : null;
}

async function getOfficerProfile(user_id) {
  const [rows] = await pool.execute(`
    SELECT u.user_id, u.name, u.email, u.badge_number, u.phone, u.jurisdiction_id,
           j.name AS jurisdiction_name
    FROM users u
    LEFT JOIN jurisdictions j ON u.jurisdiction_id = j.jurisdiction_id
    WHERE u.user_id = ?
    LIMIT 1
  `, [user_id ?? null]);
  return rows.length > 0 ? rows[0] : null;
}

async function getVehicleDetail(vehicle_number) {
  const [rows] = await pool.execute(`
    SELECT
      v.vehicle_id,
      v.vehicle_number,
      v.vehicle_type,
      v.status,
      v.chassis_number,
      v.jurisdiction_id,
      j.name AS jurisdiction_name,
      u.name  AS owner_name,
      u.user_id AS owner_user_id,
      u.phone AS owner_phone,
      (SELECT COUNT(*) FROM challans c
       WHERE c.vehicle_id = v.vehicle_id
         AND c.status IN ('unpaid','disputed')) AS pending_challans_count,
      (SELECT COUNT(*) FROM challans c2
       WHERE c2.vehicle_id = v.vehicle_id
         AND c2.status NOT IN ('cancelled')) AS total_challans_count
    FROM vehicles v
    LEFT JOIN jurisdictions j ON v.jurisdiction_id = j.jurisdiction_id
    LEFT JOIN user_vehicles uv ON v.vehicle_id = uv.vehicle_id
    LEFT JOIN users u ON uv.user_id = u.user_id
    WHERE v.vehicle_number = ?
    LIMIT 1
  `, [vehicle_number ?? null]);
  if (!rows.length) return null;
  const r = rows[0];
  return {
    ...r,
    pending_challans_count: Number(r.pending_challans_count),
    total_challans_count: Number(r.total_challans_count),
  };
}

async function getVehicleChallans(vehicle_id) {
  const [rows] = await pool.execute(`
    SELECT
      c.challan_id,
      c.location,
      c.challan_date,
      c.due_date,
      c.fine_amount,
      c.base_violation_fine,
      c.status,
      c.repeat_offense_count,
      c.fine_multiplier,
      vl.violation_name,
      vl.severity,
      u.name AS officer_name,
      u.badge_number
    FROM challans c
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN users u ON c.officer_id = u.user_id
    WHERE c.vehicle_id = ?
    ORDER BY c.challan_date DESC
    LIMIT 20
  `, [vehicle_id ?? null]);
  return rows;
}

async function getOfficerAnomalyCount(officer_id) {
  const [rows] = await pool.execute(
    'SELECT COUNT(*) AS cnt FROM challans WHERE officer_id = ? AND anomaly_flags IS NOT NULL',
    [officer_id ?? null]
  );
  return Number(rows[0]?.cnt ?? 0);
}

async function getViolationsForOfficer() {
  const [rows] = await pool.execute(`
    SELECT violation_id, violation_code, violation_name, base_fine, severity
    FROM violations
    WHERE is_active = 1
    ORDER BY violation_name
  `);
  return rows;
}

module.exports = {
  getVehicleByNumber,
  createVehicle,
  getViolationById,
  countVehiclePastOffenses,
  createChallan,
  getMyChallans,
  getActiveShift,
  startShift,
  endShift,
  getMyShifts,
  getChallanByIdAndOfficer,
  cancelChallan,
  getOwnerEmail,
  getOwnerInfo,
  getOfficerBeatArea,
  getChallansWithAnomalies,
  getJurisdictionFine,
  getOfficerJurisdictionId,
  getOfficerProfile,
  getVehicleDetail,
  getVehicleChallans,
  getOfficerAnomalyCount,
  getViolationsForOfficer,
  getShiftChallans,
  getOfficerAnomalies,
  getAllShiftsForAdmin,
  getShiftChallansAdmin,
};