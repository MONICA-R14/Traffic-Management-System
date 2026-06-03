const bcrypt = require('bcryptjs');
const {
  createOfficer: createOfficerRecord,
  getOfficers: getOfficersFromModel,
  toggleOfficerStatus: toggleOfficerStatusInModel,
  addViolation: addViolationInModel,
  updateViolation: updateViolationInModel,
  getDashboardStats,
} = require('../models/adminModel');

function sendResponse(res, statusCode, success, message, data = {}) {
  return res.status(statusCode).json({
    success,
    message,
    data,
  });
}

function generateBadgeNumber() {
  const suffix = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `TNP-${suffix}`;
}

async function createOfficer(req, res) {
  try {
    const {
      email,
      password,
      name,
      phone,
      jurisdiction_id,
    } = req.body || {};

    if (!email || !password || !name) {
      return sendResponse(res, 400, false, 'Email, password, and name are required', {});
    }

    const password_hash = await bcrypt.hash(password, 10);
    const badge_number = generateBadgeNumber();

    const officer = await createOfficerRecord(
      email ?? null,
      password_hash ?? null,
      name ?? null,
      phone ?? null,
      badge_number ?? null,
      jurisdiction_id ?? null
    );

    return sendResponse(res, 201, true, 'Officer created successfully', {
      officer,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to create officer', {
      error: error.message,
    });
  }
}

async function getOfficers(req, res) {
  try {
    const filters = {
      jurisdiction_id: req.query?.jurisdiction_id ?? null,
      is_active: req.query?.is_active ?? null,
    };

    const officers = await getOfficersFromModel(filters);

    return sendResponse(res, 200, true, 'Officers fetched successfully', {
      officers,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch officers', {
      error: error.message,
    });
  }
}

async function toggleOfficerStatus(req, res) {
  try {
    const officerId = req.params?.id ?? null;
    const { is_active } = req.body || {};

    if (is_active === undefined) {
      return sendResponse(res, 400, false, 'is_active is required', {});
    }

    const result = await toggleOfficerStatusInModel(officerId, is_active);

    return sendResponse(res, 200, true, 'Officer status updated successfully', {
      officer: result,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to update officer status', {
      error: error.message,
    });
  }
}

async function addViolation(req, res) {
  try {
    const {
      violation_code,
      violation_name,
      base_fine,
      severity,
      jurisdiction_id,
    } = req.body || {};

    if (!violation_code || !violation_name || base_fine === undefined || !severity) {
      return sendResponse(res, 400, false, 'Violation code, name, base fine, and severity are required', {});
    }

    const violation = await addViolationInModel(
      violation_code ?? null,
      violation_name ?? null,
      base_fine ?? null,
      severity ?? null,
      jurisdiction_id ?? null
    );

    return sendResponse(res, 201, true, 'Violation added successfully', {
      violation,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to add violation', {
      error: error.message,
    });
  }
}

async function updateViolation(req, res) {
  try {
    const violationId = req.params?.id ?? null;
    const updates = req.body || {};

    const violation = await updateViolationInModel(violationId, updates);

    return sendResponse(res, 200, true, 'Violation updated successfully', {
      violation,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to update violation', {
      error: error.message,
    });
  }
}

async function getDashboard(req, res) {
  try {
    const stats = await getDashboardStats();

    return sendResponse(res, 200, true, 'Dashboard stats fetched successfully', {
      stats,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch dashboard stats', {
      error: error.message,
    });
  }
}

module.exports = {
  createOfficer,
  getOfficers,
  toggleOfficerStatus,
  addViolation,
  updateViolation,
  getDashboard,
};