const pool = require('../config/db');

async function createOfficer(email, password_hash, name, phone, badge_number, jurisdiction_id) {
  const sql = `
    INSERT INTO users (
      email,
      password_hash,
      role,
      name,
      phone,
      badge_number,
      jurisdiction_id,
      is_active
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const values = [
    email ?? null,
    password_hash ?? null,
    'officer',
    name ?? null,
    phone ?? null,
    badge_number ?? null,
    jurisdiction_id ?? null,
    1,
  ];

  const [result] = await pool.execute(sql, values);

  return {
    user_id: result.insertId,
    email: email ?? null,
    role: 'officer',
    name: name ?? null,
    phone: phone ?? null,
    badge_number: badge_number ?? null,
    jurisdiction_id: jurisdiction_id ?? null,
    is_active: 1,
  };
}

async function getOfficers(filters = {}) {
  const conditions = ['role = ?'];
  const values = ['officer'];

  if (filters.jurisdiction_id !== undefined && filters.jurisdiction_id !== null) {
    conditions.push('jurisdiction_id = ?');
    values.push(filters.jurisdiction_id);
  }

  if (filters.is_active !== undefined && filters.is_active !== null) {
    conditions.push('is_active = ?');
    values.push(filters.is_active);
  }

  const sql = `
    SELECT
      user_id,
      email,
      role,
      name,
      phone,
      badge_number,
      jurisdiction_id,
      is_active,
      created_at
    FROM users
    WHERE ${conditions.join(' AND ')}
    ORDER BY created_at DESC, user_id DESC
  `;

  const [rows] = await pool.execute(sql, values);
  return rows;
}

async function toggleOfficerStatus(officer_id, is_active) {
  const sql = `
    UPDATE users
    SET is_active = ?
    WHERE user_id = ? AND role = ?
  `;

  const [result] = await pool.execute(sql, [is_active ?? null, officer_id ?? null, 'officer']);

  return {
    officer_id: officer_id ?? null,
    is_active: is_active ?? null,
    affectedRows: result.affectedRows,
  };
}

async function addViolation(violation_code, violation_name, base_fine, severity, jurisdiction_id) {
  const sql = `
    INSERT INTO violations (
      violation_code,
      violation_name,
      base_fine,
      severity,
      jurisdiction_id,
      is_active
    )
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  const values = [
    violation_code ?? null,
    violation_name ?? null,
    base_fine ?? null,
    severity ?? null,
    jurisdiction_id ?? null,
    1,
  ];

  const [result] = await pool.execute(sql, values);

  return {
    violation_id: result.insertId,
    violation_code: violation_code ?? null,
    violation_name: violation_name ?? null,
    base_fine: base_fine ?? null,
    severity: severity ?? null,
    jurisdiction_id: jurisdiction_id ?? null,
    is_active: 1,
  };
}

async function getViolations() {
  const [rows] = await pool.execute(
    'SELECT * FROM violations WHERE is_active = 1 ORDER BY violation_id ASC'
  );
  return rows;
}

async function updateViolation(violation_id, updates = {}) {
  const allowedFields = ['violation_code', 'violation_name', 'base_fine', 'severity', 'jurisdiction_id', 'is_active'];
  const setClauses = []; 
  const values = [];

  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(updates, field)) {
      setClauses.push(`${field} = ?`);
      values.push(updates[field] ?? null);
    }
  }

  if (setClauses.length === 0) {
    return {
      violation_id: violation_id ?? null,
      affectedRows: 0,
    };
  }

  values.push(violation_id ?? null);

  const sql = `
    UPDATE violations
    SET ${setClauses.join(', ')}
    WHERE violation_id = ?
  `;

  const [result] = await pool.execute(sql, values);

  return {
    violation_id: violation_id ?? null,
    affectedRows: result.affectedRows,
  };
}

async function getDashboardStats(jurisdiction_id = null) {
  const jFilter = jurisdiction_id !== null && jurisdiction_id !== undefined;
  const challanValues = jFilter ? [jurisdiction_id] : [];
  const jJoin   = jFilter ? 'JOIN vehicles v2j ON c.vehicle_id = v2j.vehicle_id' : '';
  const jWhere  = jFilter ? 'WHERE v2j.jurisdiction_id = ?' : '';

  const challanSql = `
    SELECT
      COUNT(*) AS total_challans,
      SUM(CASE WHEN c.status = 'paid'     THEN 1 ELSE 0 END) AS paid_challans,
      SUM(CASE WHEN c.status = 'unpaid'   THEN 1 ELSE 0 END) AS unpaid_challans,
      SUM(CASE WHEN c.status = 'disputed' THEN 1 ELSE 0 END) AS disputed_challans,
      SUM(CASE WHEN c.status = 'cancelled'THEN 1 ELSE 0 END) AS cancelled_challans,
      COALESCE(SUM(p.amount_paid), 0) AS total_revenue
    FROM challans c
    LEFT JOIN payments p ON p.challan_id = c.challan_id
    ${jJoin} ${jWhere}
  `;
  const [challanRows] = await pool.execute(challanSql, challanValues);

  const [disputeRows] = await pool.execute(
    `SELECT COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_disputes FROM disputes`
  );
  const [vehicleRows] = await pool.execute(
    `SELECT COUNT(*) AS registered_vehicles FROM vehicles WHERE status != 'unregistered'`
  );
  const [officerRows] = await pool.execute(
    `SELECT COUNT(*) AS officer_count FROM users WHERE role = 'officer'`
  );
  const [activeOfficerRows] = await pool.execute(
    `SELECT COUNT(*) AS active_officers FROM users WHERE role = 'officer' AND is_active = 1`
  );

  const [dailyRows] = await pool.execute(`
    SELECT DATE(challan_date) AS day, COUNT(*) AS cnt
    FROM challans
    WHERE challan_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
    GROUP BY DATE(challan_date)
    ORDER BY day ASC
  `);

  const daily_challans = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const row = dailyRows.find(r => r.day && new Date(r.day).toISOString().slice(0, 10) === iso);
    daily_challans.push({ date: iso, count: row ? Number(row.cnt) : 0 });
  }

  return {
    total_challans:    Number(challanRows[0]?.total_challans ?? 0),
    paid_challans:     Number(challanRows[0]?.paid_challans ?? 0),
    unpaid_challans:   Number(challanRows[0]?.unpaid_challans ?? 0),
    disputed_challans: Number(challanRows[0]?.disputed_challans ?? 0),
    cancelled_challans:Number(challanRows[0]?.cancelled_challans ?? 0),
    total_revenue:     Number(challanRows[0]?.total_revenue ?? 0),
    pending_disputes:  Number(disputeRows[0]?.pending_disputes ?? 0),
    officer_count:     Number(officerRows[0]?.officer_count ?? 0),
    active_officers:   Number(activeOfficerRows[0]?.active_officers ?? 0),
    registered_vehicles: Number(vehicleRows[0]?.registered_vehicles ?? 0),
    daily_challans,
  };
}

async function getCourtReferrals(jurisdiction_id = null) {
  let sql = `
    SELECT
      c.challan_id, c.location, c.challan_date, c.due_date,
      c.fine_amount, c.base_fine, c.status, c.court_referred,
      v.vehicle_number, v.jurisdiction_id AS vehicle_jurisdiction_id,
      vl.violation_id, vl.violation_name, vl.violation_code, vl.severity,
      u.name AS officer_name, u.badge_number, u.user_id AS officer_id
    FROM challans c
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN users u ON c.officer_id = u.user_id
    WHERE c.court_referred = 1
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

async function getJurisdictions() {
  const [rows] = await pool.execute(
    'SELECT * FROM jurisdictions ORDER BY jurisdiction_id ASC'
  );
  return rows;
}

async function createJurisdiction(name, city = null, state = null) {
  const [result] = await pool.execute(
    'INSERT INTO jurisdictions (name, city, state) VALUES (?, ?, ?)',
    [name ?? null, city ?? null, state ?? null]
  );
  return {
    jurisdiction_id: result.insertId,
    name: name ?? null,
    city: city ?? null,
    state: state ?? null,
  };
}

async function updateOfficerJurisdiction(officer_id, jurisdiction_id) {
  const [result] = await pool.execute(
    "UPDATE users SET jurisdiction_id = ? WHERE user_id = ? AND role = 'officer'",
    [jurisdiction_id ?? null, officer_id ?? null]
  );
  return { officer_id: officer_id ?? null, jurisdiction_id: jurisdiction_id ?? null, affectedRows: result.affectedRows };
}

async function upsertJurisdictionFine(jurisdiction_id, violation_id, base_fine) {
  const [result] = await pool.execute(
    `INSERT INTO jurisdiction_violation_fines (jurisdiction_id, violation_id, base_fine)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE base_fine = VALUES(base_fine)`,
    [jurisdiction_id ?? null, violation_id ?? null, base_fine ?? null]
  );
  return { jurisdiction_id, violation_id, base_fine, affectedRows: result.affectedRows };
}

async function getAllChallans({ status = null, jurisdiction_id = null } = {}) {
  const conditions = [];
  const values = [];

  if (status) { conditions.push('c.status = ?'); values.push(status); }
  if (jurisdiction_id) { conditions.push('v.jurisdiction_id = ?'); values.push(Number(jurisdiction_id)); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

  const sql = `
    SELECT c.challan_id, c.location, c.challan_date, c.due_date,
           c.base_fine, c.base_violation_fine, c.fine_multiplier,
           c.repeat_offense_count, c.fine_amount, c.status,
           c.notes, c.anomaly_flags, c.court_referred,
           v.vehicle_number, v.vehicle_type, v.jurisdiction_id AS vehicle_jurisdiction_id,
           vl.violation_name, vl.violation_code, vl.severity,
           u.name AS officer_name, u.badge_number,
           j.name AS jurisdiction_name
    FROM challans c
    JOIN vehicles v  ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN users u     ON c.officer_id = u.user_id
    LEFT JOIN jurisdictions j ON v.jurisdiction_id = j.jurisdiction_id
    ${where}
    ORDER BY c.challan_date DESC
    LIMIT 1000
  `;
  const [rows] = await pool.execute(sql, values);
  return rows;
}

async function getAllVehicles({ status = null, jurisdiction_id = null } = {}) {
  const conditions = [];
  const values = [];

  if (status) { conditions.push('v.status = ?'); values.push(status); }
  if (jurisdiction_id) { conditions.push('v.jurisdiction_id = ?'); values.push(Number(jurisdiction_id)); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

  const sql = `
    SELECT v.vehicle_id, v.vehicle_number, v.vehicle_type, v.status,
           v.chassis_number, v.jurisdiction_id, v.owner_user_id,
           j.name AS jurisdiction_name,
           owner.name AS owner_name, owner.phone AS owner_phone,
           (SELECT COUNT(*) FROM challans c2
            WHERE c2.vehicle_id = v.vehicle_id AND c2.status IN ('unpaid','disputed')) AS pending_challans,
           (SELECT COUNT(*) FROM challans c3
            WHERE c3.vehicle_id = v.vehicle_id) AS total_challans
    FROM vehicles v
    LEFT JOIN jurisdictions j   ON v.jurisdiction_id = j.jurisdiction_id
    LEFT JOIN users owner       ON v.owner_user_id = owner.user_id
    ${where}
    ORDER BY v.vehicle_number ASC
    LIMIT 1000
  `;
  const [rows] = await pool.execute(sql, values);
  return rows.map(r => ({
    ...r,
    pending_challans: Number(r.pending_challans),
    total_challans:   Number(r.total_challans),
  }));
}

async function updateVehicleStatus(vehicle_id, status) {
  const [result] = await pool.execute(
    'UPDATE vehicles SET status = ? WHERE vehicle_id = ?',
    [status ?? null, vehicle_id ?? null]
  );
  return { vehicle_id, status, affectedRows: result.affectedRows };
}

async function markChallanPaidAdmin(challan_id) {
  const [challans] = await pool.execute(
    'SELECT fine_amount, base_fine FROM challans WHERE challan_id = ? AND status = ? LIMIT 1',
    [challan_id ?? null, 'unpaid']
  );
  if (!challans.length) return null;
  const amount = Number(challans[0].fine_amount ?? challans[0].base_fine ?? 0);
  const transaction_ref = `ADMIN-${challan_id}-${Date.now()}`;
  const [pay] = await pool.execute(
    'INSERT INTO payments (challan_id, amount_paid, payment_mode, transaction_ref) VALUES (?, ?, ?, ?)',
    [challan_id ?? null, amount, 'admin_override', transaction_ref]
  );
  await pool.execute("UPDATE challans SET status = 'paid' WHERE challan_id = ?", [challan_id ?? null]);
  return { payment_id: pay.insertId, transaction_ref, amount_paid: amount };
}

module.exports = {
  createOfficer,
  getOfficers,
  toggleOfficerStatus,
  addViolation,
  getViolations,
  updateViolation,
  getDashboardStats,
  getCourtReferrals,
  getJurisdictions,
  createJurisdiction,
  updateOfficerJurisdiction,
  upsertJurisdictionFine,
  getAllChallans,
  getAllVehicles,
  updateVehicleStatus,
  markChallanPaidAdmin,
};