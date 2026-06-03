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

async function getDashboardStats() {
  const [challanRows] = await pool.execute(`
    SELECT
      COUNT(*) AS total_challans,
      COALESCE(SUM(COALESCE(p.amount_paid, 0)), 0) AS total_revenue,
      COALESCE(SUM(CASE WHEN p.payment_id IS NULL THEN 1 ELSE 0 END), 0) AS unpaid_challans
    FROM challans c
    LEFT JOIN payments p ON p.challan_id = c.challan_id
  `);

  const [disputeRows] = await pool.execute(`
    SELECT
      COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_disputes
    FROM disputes
  `);

  const [officerRows] = await pool.execute(`
    SELECT COUNT(*) AS officer_count
    FROM users
    WHERE role = 'officer'
  `);

  return {
    total_challans: Number(challanRows[0]?.total_challans ?? 0),
    total_revenue: Number(challanRows[0]?.total_revenue ?? 0),
    pending_disputes: Number(disputeRows[0]?.pending_disputes ?? 0),
    officer_count: Number(officerRows[0]?.officer_count ?? 0),
    unpaid_challans: Number(challanRows[0]?.unpaid_challans ?? 0),
  };
}

module.exports = {
  createOfficer,
  getOfficers,
  toggleOfficerStatus,
  addViolation,
  updateViolation,
  getDashboardStats,
};