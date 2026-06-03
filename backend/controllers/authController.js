const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createUser, getUserByEmail, getUserByIdentifier } = require('../models/userModel');

function sendResponse(res, statusCode, success, message, data = {}) {
  return res.status(statusCode).json({
    success,
    message,
    data,
  });
}

function sanitizeUser(user) {
  if (!user) {
    return null;
  }

  const {
    password_hash,
    ...safeUser
  } = user;

  return safeUser;
}

async function register(req, res) {
  try {
    const {
      email,
      password,
      role,
      name,
      phone,
      license_number,
      badge_number,
    } = req.body || {};

    if (!email || !password) {
      return sendResponse(res, 400, false, 'Email and password are required', {});
    }

    const existingUser = await getUserByEmail(email);
    if (existingUser) {
      return sendResponse(res, 409, false, 'User already exists', {});
    }

    const password_hash = await bcrypt.hash(password, 10);
    const user = await createUser(email, password_hash, role, name, phone, license_number, badge_number, null);

    return sendResponse(res, 201, true, 'Registration successful', {
      user: sanitizeUser(user),
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Registration failed', {
      error: error.message,
    });
  }
}

async function login(req, res) {
  try {
    const {
      identifier,
      email,
      password,
    } = req.body || {};

    const loginIdentifier = identifier || email;

    if (!loginIdentifier || !password) {
      return sendResponse(res, 400, false, 'Identifier and password are required', {});
    }

    const user = await getUserByIdentifier(loginIdentifier);
    if (!user) {
      return sendResponse(res, 401, false, 'Invalid credentials', {});
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return sendResponse(res, 401, false, 'Invalid credentials', {});
    }

    if (!process.env.JWT_SECRET) {
      return sendResponse(res, 500, false, 'JWT secret is not configured', {});
    }

    const token = jwt.sign(
      {
        id: user.user_id,
        email: user.email,
        role: user.role,
        name: user.name || null,
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    return sendResponse(res, 200, true, 'Login successful', {
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Login failed', {
      error: error.message,
    });
  }
}

module.exports = {
  register,
  login,
};