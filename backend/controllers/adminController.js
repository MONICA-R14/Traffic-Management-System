const bcrypt = require('bcryptjs');
const { logAudit } = require('../middleware/audit');
const { sendDueDateReminders } = require('../jobs/reminderJob');
const {
  createOfficer: createOfficerRecord,
  getOfficers: getOfficersFromModel,
  toggleOfficerStatus: toggleOfficerStatusInModel,
  addViolation: addViolationInModel,
  getViolations: getViolationsFromModel,
  updateViolation: updateViolationInModel,
  getDashboardStats,
  getCourtReferrals: getCourtReferralsFromModel,
  getJurisdictions: getJurisdictionsFromModel,
  createJurisdiction: createJurisdictionInModel,
  updateOfficerJurisdiction: updateOfficerJurisdictionInModel,
  upsertJurisdictionFine: upsertJurisdictionFineInModel,
  getAllChallans: getAllChallansFromModel,
  getAllVehicles: getAllVehiclesFromModel,
  updateVehicleStatus: updateVehicleStatusInModel,
  markChallanPaidAdmin: markChallanPaidAdminInModel,
} = require('../models/adminModel');
const { calculateLateFee } = require('../utils/fineCalculator');
const { getChallansWithAnomalies, getAllShiftsForAdmin, getShiftChallansAdmin } = require('../models/officerModel');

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

    logAudit(req.user.id, 'OFFICER_CREATED', 'users', officer.user_id);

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

async function getViolations(req, res) {
  try {
    const violations = await getViolationsFromModel();
    return res.json({ success: true, message: 'Violations fetched', data: { violations } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed', data: { error: error.message } });
  }
}

async function updateViolation(req, res) {
  try {
    const violationId = req.params?.id ?? null;
    const updates = req.body || {};

    if (updates.severity !== undefined && !['minor', 'major', 'critical'].includes(updates.severity)) {
      return sendResponse(res, 400, false, "severity must be 'minor', 'major', or 'critical'", {});
    }

    const violation = await updateViolationInModel(violationId, updates);

    if (violation.affectedRows === 0) {
      return sendResponse(res, 404, false, 'Violation not found', {});
    }

    return sendResponse(res, 200, true, 'Violation updated successfully', {
      violation,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to update violation', {
      error: error.message,
    });
  }
}

async function getCourtReferrals(req, res) {
  try {
    const jurisdiction_id = req.query?.jurisdiction_id ? Number(req.query.jurisdiction_id) : null;
    const referrals = await getCourtReferralsFromModel(jurisdiction_id);
    return sendResponse(res, 200, true, 'Court referrals fetched', { referrals });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch court referrals', { error: error.message });
  }
}

async function getDashboard(req, res) {
  try {
    const jurisdiction_id = req.query?.jurisdiction_id ? Number(req.query.jurisdiction_id) : null;
    const stats = await getDashboardStats(jurisdiction_id);

    return sendResponse(res, 200, true, 'Dashboard stats fetched successfully', {
      stats,
      ...(jurisdiction_id !== null && { jurisdiction_id }),
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch dashboard stats', {
      error: error.message,
    });
  }
}

async function getAnomalies(req, res) {
  try {
    const jurisdiction_id = req.query?.jurisdiction_id ? Number(req.query.jurisdiction_id) : null;
    const anomalies = await getChallansWithAnomalies(jurisdiction_id);
    return sendResponse(res, 200, true, 'Anomalies fetched', { anomalies });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch anomalies', { error: error.message });
  }
}

async function getAdminShifts(req, res) {
  try {
    const officer_id = req.query?.officer_id ? Number(req.query.officer_id) : null;
    const shifts = await getAllShiftsForAdmin(officer_id);
    return sendResponse(res, 200, true, 'Shifts fetched', { shifts });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch shifts', { error: error.message });
  }
}

async function getAdminShiftChallans(req, res) {
  try {
    const shift_id = req.params?.shift_id ?? null;
    const challans = await getShiftChallansAdmin(shift_id);
    return sendResponse(res, 200, true, 'Shift challans fetched', { challans });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch shift challans', { error: error.message });
  }
}

async function getJurisdictions(req, res) {
  try {
    const jurisdictions = await getJurisdictionsFromModel();
    return sendResponse(res, 200, true, 'Jurisdictions fetched', { jurisdictions });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch jurisdictions', { error: error.message });
  }
}

async function createJurisdiction(req, res) {
  try {
    const { name, city, state } = req.body || {};
    if (!name || !name.trim()) {
      return sendResponse(res, 400, false, 'name is required', {});
    }
    const jurisdiction = await createJurisdictionInModel(name.trim(), city ?? null, state ?? null);
    logAudit(req.user.id, 'JURISDICTION_CREATED', 'jurisdictions', jurisdiction.jurisdiction_id);
    return sendResponse(res, 201, true, 'Jurisdiction created', { jurisdiction });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return sendResponse(res, 409, false, 'Jurisdiction name already exists', {});
    }
    return sendResponse(res, 500, false, 'Failed to create jurisdiction', { error: error.message });
  }
}

async function updateOfficerJurisdiction(req, res) {
  try {
    const officerId = req.params?.id ?? null;
    const { jurisdiction_id } = req.body || {};
    if (jurisdiction_id === undefined) {
      return sendResponse(res, 400, false, 'jurisdiction_id is required', {});
    }
    const result = await updateOfficerJurisdictionInModel(officerId, jurisdiction_id);
    if (result.affectedRows === 0) {
      return sendResponse(res, 404, false, 'Officer not found', {});
    }
    logAudit(req.user.id, 'OFFICER_JURISDICTION_UPDATED', 'users', Number(officerId));
    return sendResponse(res, 200, true, 'Officer jurisdiction updated', { officer_id: Number(officerId), jurisdiction_id });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to update officer jurisdiction', { error: error.message });
  }
}

async function setJurisdictionFine(req, res) {
  try {
    const jurisdictionId = req.params?.id ?? null;
    const { violation_id, base_fine } = req.body || {};
    if (!violation_id || base_fine === undefined) {
      return sendResponse(res, 400, false, 'violation_id and base_fine are required', {});
    }
    const result = await upsertJurisdictionFineInModel(Number(jurisdictionId), Number(violation_id), Number(base_fine));
    logAudit(req.user.id, 'JURISDICTION_FINE_UPDATED', 'jurisdiction_violation_fines', Number(jurisdictionId));
    return sendResponse(res, 200, true, 'Jurisdiction fine set', { jurisdiction_id: Number(jurisdictionId), violation_id: Number(violation_id), base_fine: Number(base_fine) });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to set jurisdiction fine', { error: error.message });
  }
}

async function runReminderNow(req, res) {
  try {
    logAudit(req.user.id, 'REMINDER_JOB_TRIGGERED', 'challans', null);
    const summary = await sendDueDateReminders();
    return sendResponse(res, 200, true, 'Reminder job executed', summary);
  } catch (error) {
    return sendResponse(res, 500, false, 'Reminder job failed', { error: error.message });
  }
}

async function getAdminChallans(req, res) {
  try {
    const { status, jurisdiction_id } = req.query ?? {};
    const challans = await getAllChallansFromModel({
      status: status ?? null,
      jurisdiction_id: jurisdiction_id ?? null,
    });
    const enriched = challans.map(c => {
      const fine = Number(c.fine_amount ?? c.base_fine ?? 0);
      const late_fee = calculateLateFee(fine, c.due_date, c.status);
      return { ...c, late_fee, total_fine: fine + late_fee };
    });
    return sendResponse(res, 200, true, 'Challans fetched', { challans: enriched });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch challans', { error: error.message });
  }
}

async function getAdminVehicles(req, res) {
  try {
    const { status, jurisdiction_id } = req.query ?? {};
    const vehicles = await getAllVehiclesFromModel({
      status: status ?? null,
      jurisdiction_id: jurisdiction_id ?? null,
    });
    return sendResponse(res, 200, true, 'Vehicles fetched', { vehicles });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch vehicles', { error: error.message });
  }
}

async function updateVehicleStatus(req, res) {
  try {
    const vehicle_id = req.params?.id ?? null;
    const { status } = req.body || {};
    const allowed = ['claimed', 'unregistered', 'pending_claim', 'stolen'];
    if (!status || !allowed.includes(status)) {
      return sendResponse(res, 400, false, `status must be one of: ${allowed.join(', ')}`, {});
    }
    const result = await updateVehicleStatusInModel(vehicle_id, status);
    if (result.affectedRows === 0) return sendResponse(res, 404, false, 'Vehicle not found', {});
    logAudit(req.user.id, 'VEHICLE_STATUS_UPDATED', 'vehicles', Number(vehicle_id));
    return sendResponse(res, 200, true, 'Vehicle status updated', { vehicle_id: Number(vehicle_id), status });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to update vehicle status', { error: error.message });
  }
}

async function markChallanPaid(req, res) {
  try {
    const challan_id = req.params?.id ?? null;
    const result = await markChallanPaidAdminInModel(challan_id);
    if (!result) return sendResponse(res, 400, false, 'Challan not found or already paid', {});
    logAudit(req.user.id, 'CHALLAN_MARKED_PAID_ADMIN', 'challans', Number(challan_id));
    return sendResponse(res, 200, true, 'Challan marked as paid', result);
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to mark challan as paid', { error: error.message });
  }
}

module.exports = {
  createOfficer,
  getOfficers,
  toggleOfficerStatus,
  addViolation,
  getViolations,
  updateViolation,
  getDashboard,
  getAnomalies,
  getCourtReferrals,
  getJurisdictions,
  createJurisdiction,
  updateOfficerJurisdiction,
  setJurisdictionFine,
  runReminderNow,
  getAdminChallans,
  getAdminVehicles,
  updateVehicleStatus,
  markChallanPaid,
  getAdminShifts,
  getAdminShiftChallans,
};