const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createUser, getUserByEmail, getUserByIdentifier, getUserByLicenseNumber } = require('../models/userModel');
const { getActiveShift: getActiveShiftForLogin, startShift: startShiftForLogin } = require('../models/officerModel');
const { logAudit } = require('../middleware/audit');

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
    const { name, email, password, phone, license_number } = req.body || {};

    if (!name || !email || !password || !phone || !license_number) {
      return sendResponse(res, 400, false, 'All fields are required (name, email, password, phone, license_number)', {});
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return sendResponse(res, 400, false, 'Invalid email format', {});
    }

    const existingEmail = await getUserByEmail(email);
    if (existingEmail) {
      return sendResponse(res, 409, false, 'Email already registered', {});
    }

    const existingLicense = await getUserByLicenseNumber(license_number.toUpperCase());
    if (existingLicense) {
      return sendResponse(res, 409, false, 'License number already in use', {});
    }

    const password_hash = await bcrypt.hash(password, 10);
    const newUser = await createUser(email, password_hash, 'user', name, phone, license_number.toUpperCase(), null, null);
    logAudit(newUser.user_id, 'USER_REGISTERED', 'users', newUser.user_id);

    if (!process.env.JWT_SECRET) {
      return sendResponse(res, 500, false, 'JWT secret is not configured', {});
    }

    const token = jwt.sign(
      { id: newUser.user_id, email: newUser.email, role: 'user', name: newUser.name },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    return sendResponse(res, 201, true, 'Registration successful', {
      token,
      user: sanitizeUser(newUser),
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

    if (user.role === 'officer') {
      try {
        const existingShift = await getActiveShiftForLogin(user.user_id);
        if (!existingShift) {
          await startShiftForLogin(user.user_id, user.beat_area ?? null, user.jurisdiction_id ?? null);
        }
      } catch (shiftErr) {
        console.error('[SHIFT] Auto-shift creation failed on login:', shiftErr.message);
      }
    }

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