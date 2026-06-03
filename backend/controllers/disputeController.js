const {
  getChallanById,
  getDisputeByChallan,
  getDisputeById,
  createDispute,
  getPendingDisputes: getPendingDisputesFromModel,
  resolveDispute: resolveDisputeInModel,
  updateChallanStatus,
  getMyDisputes: getMyDisputesFromModel,
} = require('../models/disputeModel');
const {
  getVehicleByNumber,
  getVehiclePendingChallans,
} = require('../models/publicModel');

function sendResponse(res, statusCode, success, message, data = {}) {
  return res.status(statusCode).json({
    success,
    message,
    data,
  });
}

async function raiseDispute(req, res) {
  try {
    const { challan_id, reason } = req.body || {};

    if (!challan_id || !reason) {
      return sendResponse(res, 400, false, 'challan_id and reason are required', {});
    }

    const challan = await getChallanById(challan_id);
    if (!challan) {
      return sendResponse(res, 404, false, 'Challan not found', {});
    }

    if (challan.status !== 'unpaid') {
      return sendResponse(res, 400, false, 'Only unpaid challans can be disputed', {});
    }

    const existingDispute = await getDisputeByChallan(challan_id);
    if (existingDispute) {
      return sendResponse(res, 400, false, 'Dispute already raised for this challan', {});
    }

    const dispute = await createDispute(challan_id, req.user.id, reason);
    await updateChallanStatus(challan_id, 'disputed');

    return sendResponse(res, 200, true, 'Dispute raised successfully', {
      dispute,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to raise dispute', {
      error: error.message,
    });
  }
}

async function getPendingDisputes(req, res) {
  try {
    const disputes = await getPendingDisputesFromModel();

    return sendResponse(res, 200, true, 'Disputes fetched', {
      disputes,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch disputes', {
      error: error.message,
    });
  }
}

async function resolveDispute(req, res) {
  try {
    const dispute_id = req.params?.id ?? null;
    const { status, admin_remark } = req.body || {};

    if (!['accepted', 'rejected'].includes(status)) {
      return sendResponse(res, 400, false, "status must be 'accepted' or 'rejected'", {});
    }

    const dispute = await getDisputeById(dispute_id);
    if (!dispute) {
      return sendResponse(res, 404, false, 'Dispute not found', {});
    }

    await resolveDisputeInModel(dispute_id, status, admin_remark ?? null);

    if (status === 'accepted') {
      await updateChallanStatus(dispute.challan_id, 'cancelled');
    } else if (status === 'rejected') {
      await updateChallanStatus(dispute.challan_id, 'unpaid');
    }

    return sendResponse(res, 200, true, 'Dispute resolved', {
      dispute_id,
      status,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to resolve dispute', {
      error: error.message,
    });
  }
}

async function getMyDisputes(req, res) {
  try {
    const disputes = await getMyDisputesFromModel(req.user.id);

    return sendResponse(res, 200, true, 'Disputes fetched', {
      disputes,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch disputes', {
      error: error.message,
    });
  }
}

async function searchVehicle(req, res) {
  try {
    const { v } = req.query || {};

    if (!v) {
      return sendResponse(res, 400, false, 'vehicle_number is required', {});
    }

    const vehicle = await getVehicleByNumber(v);
    if (!vehicle) {
      return sendResponse(res, 404, false, 'Vehicle not found', {});
    }

    const pendingStats = await getVehiclePendingChallans(vehicle.vehicle_id);

    return sendResponse(res, 200, true, 'Vehicle found', {
      vehicle_number: vehicle.vehicle_number,
      pending_count: Number(pendingStats.pending_count ?? 0),
      total_due: Number(pendingStats.total_due ?? 0),
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to search vehicle', {
      error: error.message,
    });
  }
}

module.exports = {
  raiseDispute,
  getPendingDisputes,
  resolveDispute,
  getMyDisputes,
  searchVehicle,
};