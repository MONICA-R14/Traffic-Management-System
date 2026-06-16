const pool = require('../config/db');

async function createUser(email, password_hash, role, name, phone, license_number, badge_number, jurisdiction_id) {
  const sql = `
    INSERT INTO users (
      email,
      password_hash,
      role,
      name,
      phone,
      license_number,
      badge_number,
      jurisdiction_id
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const [result] = await pool.execute(sql, [
    email,
    password_hash,
    role,
    name,
    phone ?? null,
    license_number ?? null,
    badge_number ?? null,
    jurisdiction_id ?? null,
  ]);

  return {
    user_id: result.insertId,
    email,
    role,
    name,
    phone,
    license_number,
    badge_number,
    jurisdiction_id,
  };
}

async function getUserByIdentifier(identifier) {
  const sql = `
    SELECT *
    FROM users
    WHERE email = ? OR name = ?
    LIMIT 1
  `;

  const [rows] = await pool.execute(sql, [identifier, identifier]);
  return rows.length > 0 ? rows[0] : null;
}

async function getUserByEmail(email) {
  const sql = `
    SELECT *
    FROM users
    WHERE email = ?
    LIMIT 1
  `;

  const [rows] = await pool.execute(sql, [email]);
  return rows.length > 0 ? rows[0] : null;
}

async function getUserByLicenseNumber(license_number) {
  const [rows] = await pool.execute(
    'SELECT user_id FROM users WHERE license_number = ? LIMIT 1',
    [license_number]
  );
  return rows.length > 0 ? rows[0] : null;
}

module.exports = {
  createUser,
  getUserByIdentifier,
  getUserByEmail,
  getUserByLicenseNumber,
};