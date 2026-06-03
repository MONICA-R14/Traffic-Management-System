const {
  getVehicleByNumber,
  linkVehicle: linkVehicleInModel,
  getMyVehicles: getMyVehiclesFromModel,
  getMyChallans: getMyChallansFromModel,
  getChallanById,
  createPayment,
  updateChallanStatus,
  getPaymentHistory: getPaymentHistoryFromModel,
} = require('../models/userVehicleModel');

function sendResponse(res, statusCode, success, message, data = {}) {
  return res.status(statusCode).json({
    success,
    message,
    data,
  });
}

function calculateLateFee(challan) {
  if (!challan || challan.status !== 'unpaid') {
    return 0;
  }

  const dueDate = new Date(challan.due_date);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueDay = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
  const diffDays = Math.floor((today.getTime() - dueDay.getTime()) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) {
    return 0;
  }

  const baseFine = Number(challan.base_fine ?? 0);

  if (diffDays <= 7) {
    return Math.round(baseFine * 0.10 * 100) / 100;
  }

  if (diffDays <= 14) {
    return Math.round(baseFine * 0.20 * 100) / 100;
  }

  return Math.round(baseFine * 0.30 * 100) / 100;
}

async function linkVehicle(req, res) {
  try {
    const { vehicle_number } = req.body || {};

    if (!vehicle_number) {
      return sendResponse(res, 400, false, 'vehicle_number is required', {});
    }

    const vehicle = await getVehicleByNumber(vehicle_number);
    if (!vehicle) {
      return sendResponse(res, 404, false, 'Vehicle not found', {});
    }

    try {
      await linkVehicleInModel(req.user.id, vehicle.vehicle_id);
    } catch (error) {
      if (error && error.code === 'ER_DUP_ENTRY') {
        return sendResponse(res, 400, false, 'Vehicle already linked', {});
      }

      throw error;
    }

    return sendResponse(res, 200, true, 'Vehicle linked successfully', {
      vehicle,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to link vehicle', {
      error: error.message,
    });
  }
}

async function getMyVehicles(req, res) {
  try {
    const vehicles = await getMyVehiclesFromModel(req.user.id);

    return sendResponse(res, 200, true, 'Vehicles fetched', {
      vehicles,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch vehicles', {
      error: error.message,
    });
  }
}

async function getMyChallans(req, res) {
  try {
    const challans = await getMyChallansFromModel(req.user.id);

    const enrichedChallans = challans.map((challan) => ({
      ...challan,
      total_due: Number(challan.base_fine ?? 0) + Number(challan.late_fee ?? 0),
    }));

    return sendResponse(res, 200, true, 'Challans fetched', {
      challans: enrichedChallans,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch challans', {
      error: error.message,
    });
  }
}

async function payChallan(req, res) {
  try {
    const challan_id = req.params?.id ?? null;
    const { payment_mode } = req.body || {};

    if (!payment_mode) {
      return sendResponse(res, 400, false, 'payment_mode is required', {});
    }

    const challan = await getChallanById(challan_id);
    if (!challan) {
      return sendResponse(res, 404, false, 'Challan not found', {});
    }

    if (challan.status !== 'unpaid') {
      return sendResponse(res, 400, false, 'Challan already paid or not payable', {});
    }

    const transaction_ref = `TXN-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
    const late_fee = calculateLateFee(challan);
    const amount_paid = Number(challan.base_fine ?? 0) + late_fee;

    await createPayment(challan_id, amount_paid, payment_mode, transaction_ref);
    await updateChallanStatus(challan_id, 'paid');

    return sendResponse(res, 200, true, 'Payment successful', {
      transaction_ref,
      amount_paid,
      payment_mode,
      challan_id,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to process payment', {
      error: error.message,
    });
  }
}

async function getPaymentHistory(req, res) {
  try {
    const payments = await getPaymentHistoryFromModel(req.user.id);

    return sendResponse(res, 200, true, 'Payment history fetched', {
      payments,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch payment history', {
      error: error.message,
    });
  }
}

module.exports = {
  linkVehicle,
  getMyVehicles,
  getMyChallans,
  payChallan,
  getPaymentHistory,
};