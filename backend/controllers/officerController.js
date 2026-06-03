const {
  getVehicleByNumber,
  createVehicle,
  getViolationById,
  createChallan,
  getMyChallans: getMyChallansFromModel,
} = require('../models/officerModel');

function sendResponse(res, statusCode, success, message, data = {}) {
  return res.status(statusCode).json({
    success,
    message,
    data,
  });
}

async function issueChallan(req, res) {
  try {
    const {
      vehicle_number,
      violation_id,
      location,
      notes,
      vehicle_type,
      jurisdiction_id,
    } = req.body || {};

    if (!vehicle_number || !violation_id || !location) {
      return sendResponse(res, 400, false, 'vehicle_number, violation_id, and location are required', {});
    }

    let vehicle = await getVehicleByNumber(vehicle_number);

    if (!vehicle) {
      if (!vehicle_type) {
        return sendResponse(res, 400, false, 'vehicle_type is required for a new vehicle', {});
      }

      vehicle = await createVehicle(
        vehicle_number,
        vehicle_type,
        jurisdiction_id ?? null
      );
    }

    const violation = await getViolationById(violation_id);
    if (!violation) {
      return sendResponse(res, 404, false, 'Violation not found', {});
    }

    const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const challan = await createChallan(
      vehicle.vehicle_id,
      violation_id,
      req.user.id,
      location,
      violation.base_fine,
      dueDate,
      notes ?? null
    );

    return sendResponse(res, 201, true, 'Challan issued successfully', {
      challan,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to issue challan', {
      error: error.message,
    });
  }
}

async function getMyChallans(req, res) {
  try {
    const challans = await getMyChallansFromModel(req.user.id);

    return sendResponse(res, 200, true, 'Challans fetched successfully', {
      challans,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch challans', {
      error: error.message,
    });
  }
}

module.exports = {
  issueChallan,
  getMyChallans,
};