const { searchVehicles, searchOfficers, searchUsers, searchChallans } = require('../models/searchModel');

function sendResponse(res, statusCode, success, message, data = {}) {
  return res.status(statusCode).json({ success, message, data });
}

async function search(req, res) {
  try {
    const q = req.query?.q ?? '';
    const trimmed = q.trim();

    if (trimmed.length < 2) {
      return sendResponse(res, 200, true, 'Search results', {
        vehicles: [],
        officers: [],
        users: [],
        challans: [],
      });
    }

    const q_upper = trimmed.toUpperCase();
    const q_lower = trimmed.toLowerCase();
    const role = req.user.role;
    const userId = req.user.id;
    const isAdmin = role === 'admin';

    const [vehicles, officers, users, challans] = await Promise.all([
      searchVehicles(q_upper),
      isAdmin ? searchOfficers(q_lower, q_upper) : Promise.resolve([]),
      isAdmin ? searchUsers(q_lower, trimmed) : Promise.resolve([]),
      searchChallans(trimmed, role, userId),
    ]);

    return sendResponse(res, 200, true, 'Search results', {
      vehicles,
      officers,
      users,
      challans,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Search failed', { error: error.message });
  }
}

module.exports = { search };
