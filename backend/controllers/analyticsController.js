const {
  getOfficerAnalytics,
  getHabitualOffenders,
  getViolationPatterns,
} = require('../models/analyticsModel');

function sendResponse(res, statusCode, success, message, data = {}) {
  return res.status(statusCode).json({ success, message, data });
}

async function officerAnalytics(req, res) {
  try {
    const jurisdiction_id = req.query?.jurisdiction_id ? Number(req.query.jurisdiction_id) : null;
    const officers = await getOfficerAnalytics(jurisdiction_id);
    return sendResponse(res, 200, true, 'Officer analytics fetched', { officers });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch officer analytics', { error: error.message });
  }
}

async function habitualOffenders(req, res) {
  try {
    const jurisdiction_id = req.query?.jurisdiction_id ? Number(req.query.jurisdiction_id) : null;
    const limit = req.query?.limit ? Math.min(Number(req.query.limit), 200) : 50;
    const offenders = await getHabitualOffenders({ jurisdiction_id, limit });
    return sendResponse(res, 200, true, 'Habitual offenders fetched', { offenders });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch habitual offenders', { error: error.message });
  }
}

async function violationPatterns(req, res) {
  try {
    const jurisdiction_id = req.query?.jurisdiction_id ? Number(req.query.jurisdiction_id) : null;
    const patterns = await getViolationPatterns(jurisdiction_id);
    return sendResponse(res, 200, true, 'Violation patterns fetched', { patterns });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch violation patterns', { error: error.message });
  }
}

async function analyticsSummary(req, res) {
  try {
    const [officers, offenders, patterns] = await Promise.all([
      getOfficerAnalytics(),
      getHabitualOffenders({ limit: 5 }),
      getViolationPatterns(),
    ]);

    return sendResponse(res, 200, true, 'Analytics summary fetched', {
      top_3_risky_officers: officers.slice(0, 3).map(o => ({
        user_id: o.user_id,
        officer_name: o.officer_name,
        risk_score: o.risk_score,
        risk_level: o.risk_level,
      })),
      top_5_habitual_offenders: offenders.slice(0, 5).map(o => ({
        vehicle_number: o.vehicle_number,
        total_offenses: o.total_offenses,
        risk_level: o.risk_level,
      })),
      active_patterns_count: patterns.length,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch analytics summary', { error: error.message });
  }
}

module.exports = { officerAnalytics, habitualOffenders, violationPatterns, analyticsSummary };
