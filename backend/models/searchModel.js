const pool = require('../config/db');

function maskLicense(license) {
  if (!license || license.length <= 4) return license;
  return '*'.repeat(license.length - 4) + license.slice(-4);
}

async function searchVehicles(q_upper) {
  const [rows] = await pool.execute(`
    SELECT
      v.vehicle_number,
      v.vehicle_type,
      v.status,
      j.name AS jurisdiction_name,
      CASE WHEN EXISTS (
        SELECT 1 FROM challans c_chk
        WHERE c_chk.vehicle_id = v.vehicle_id
          AND c_chk.status IN ('unpaid', 'disputed')
      ) THEN 1 ELSE 0 END AS has_pending_challans,
      'vehicle_number' AS matched_field
    FROM vehicles v
    LEFT JOIN jurisdictions j ON v.jurisdiction_id = j.jurisdiction_id
    WHERE v.vehicle_number LIKE CONCAT(?, '%')
    ORDER BY v.vehicle_number
    LIMIT 5
  `, [q_upper]);

  return rows.map(r => ({ ...r, has_pending_challans: r.has_pending_challans === 1 }));
}

async function searchOfficers(q_lower, q_upper) {
  const [rows] = await pool.execute(`
    SELECT
      u.user_id,
      u.name,
      u.badge_number,
      j.name AS jurisdiction_name,
      u.is_active AS status,
      CASE WHEN LOWER(u.name) LIKE CONCAT('%', ?, '%') THEN 'name'
           ELSE 'badge_number'
      END AS matched_field
    FROM users u
    LEFT JOIN jurisdictions j ON u.jurisdiction_id = j.jurisdiction_id
    WHERE u.role = 'officer'
      AND (LOWER(u.name) LIKE CONCAT('%', ?, '%') OR u.badge_number LIKE CONCAT(?, '%'))
    ORDER BY u.name
    LIMIT 5
  `, [q_lower, q_lower, q_upper]);

  return rows.map(r => ({ ...r, status: r.status === 1 }));
}

async function searchUsers(q_lower, q_raw) {
  const [rows] = await pool.execute(`
    SELECT
      u.user_id,
      u.name,
      u.license_number,
      CASE WHEN LOWER(u.name) LIKE CONCAT('%', ?, '%') THEN 'name'
           ELSE 'license_number'
      END AS matched_field
    FROM users u
    WHERE u.role = 'user'
      AND (LOWER(u.name) LIKE CONCAT('%', ?, '%') OR u.license_number LIKE CONCAT('%', ?, '%'))
    ORDER BY u.name
    LIMIT 5
  `, [q_lower, q_lower, q_raw]);

  return rows.map(r => ({
    user_id: r.user_id,
    name: r.name,
    license_number: maskLicense(r.license_number),
    matched_field: r.matched_field,
  }));
}

async function searchChallans(q, role, userId) {
  const trimmed = q.trim();
  const isNumeric = /^\d+$/.test(trimmed);
  const q_upper = trimmed.toUpperCase();

  const conditions = [];
  const values = [];

  // Search predicate (parameterized user input — no interpolation)
  let matchedField;
  if (isNumeric) {
    // Mirrors numeric challan lookup: exact id or prefix-of-id
    conditions.push("(c.challan_id = ? OR CAST(c.challan_id AS CHAR) LIKE CONCAT(?, '%'))");
    values.push(Number(trimmed), trimmed);
    matchedField = 'challan_id';
  } else {
    // Mirrors vehicle_number prefix search
    conditions.push("v.vehicle_number LIKE CONCAT(?, '%')");
    values.push(q_upper);
    matchedField = 'vehicle_number';
  }

  // Role-based visibility — mirrors officerModel.getMyChallans / userVehicleModel.getMyChallans
  let extraJoin = '';
  if (role === 'officer') {
    conditions.push('c.officer_id = ?');
    values.push(userId);
  } else if (role === 'user') {
    extraJoin = 'JOIN user_vehicles uv ON v.vehicle_id = uv.vehicle_id';
    conditions.push('uv.user_id = ?');
    values.push(userId);
  }

  const [rows] = await pool.execute(`
    SELECT
      c.challan_id,
      v.vehicle_number,
      vl.violation_name AS violation_type,
      c.status,
      c.fine_amount,
      c.challan_date
    FROM challans c
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    ${extraJoin}
    WHERE ${conditions.join(' AND ')}
    ORDER BY c.challan_id DESC
    LIMIT 5
  `, values);

  return rows.map(r => ({
    challan_id: r.challan_id,
    vehicle_number: r.vehicle_number,
    violation_type: r.violation_type,
    status: r.status,
    fine_amount: r.fine_amount,
    challan_date: r.challan_date,
    matched_field: matchedField,
  }));
}

module.exports = { searchVehicles, searchOfficers, searchUsers, searchChallans };
