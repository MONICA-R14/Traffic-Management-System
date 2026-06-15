const { getVehicleByNumber, getVehiclePendingChallans } = require('../models/publicModel');
const { calculateLateFee } = require('../utils/fineCalculator');

function sendResponse(res, statusCode, success, message, data = {}) {
  return res.status(statusCode).json({ success, message, data });
}

async function searchVehicle(req, res) {
  try {
    const raw = req.query?.v ?? '';
    const vehicleNumber = raw.trim().toUpperCase();

    if (!vehicleNumber) {
      return sendResponse(res, 400, false, 'vehicle_number query param v is required', {});
    }

    const vehicle = await getVehicleByNumber(vehicleNumber);

    if (!vehicle) {
      return sendResponse(res, 200, true, 'Vehicle lookup complete', {
        vehicle_number: vehicleNumber,
        found: false,
        pending_count: 0,
        total_due: 0,
      });
    }

    const pendingChallans = await getVehiclePendingChallans(vehicle.vehicle_id);

    const total_due = pendingChallans.reduce((sum, c) => {
      const effectiveFine = Number(c.fine_amount ?? c.base_fine ?? 0);
      const late_fee = calculateLateFee(effectiveFine, c.due_date, c.status);
      return sum + effectiveFine + late_fee;
    }, 0);

    return sendResponse(res, 200, true, 'Vehicle lookup complete', {
      vehicle_number: vehicle.vehicle_number,
      found: true,
      pending_count: pendingChallans.length,
      total_due: Math.round(total_due * 100) / 100,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Vehicle lookup failed', { error: error.message });
  }
}

module.exports = { searchVehicle };
