const {
  getChallanById,
  getChallanWithOwnership,
  getDisputeByChallan,
  getDisputeById,
  createDispute,
  getPendingDisputes: getPendingDisputesFromModel,
  resolveDispute: resolveDisputeInModel,
  updateChallanStatus,
  getMyDisputes: getMyDisputesFromModel,
  getResolvedDisputes: getResolvedDisputesFromModel,
} = require('../models/disputeModel');
const { logAudit } = require('../middleware/audit');
const { calculateLateFee } = require('../utils/fineCalculator');
const { createNotification } = require('../models/notificationModel');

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

    if (!challan_id || !reason || !reason.trim()) {
      return sendResponse(res, 400, false, 'challan_id and reason are required', {});
    }

    const challan = await getChallanWithOwnership(challan_id, req.user.id);
    if (!challan) {
      return sendResponse(res, 404, false, 'Challan not found or does not belong to your vehicle', {});
    }

    if (challan.status !== 'unpaid') {
      return sendResponse(res, 400, false, `Only unpaid challans can be disputed (current status: '${challan.status}')`, {});
    }

    const existingDispute = await getDisputeByChallan(challan_id);
    if (existingDispute) {
      return sendResponse(res, 400, false, 'Dispute already raised for this challan', {});
    }

    const dispute = await createDispute(challan_id, req.user.id, reason.trim());
    await updateChallanStatus(challan_id, 'disputed');
    logAudit(req.user.id, 'DISPUTE_RAISED', 'disputes', dispute.dispute_id);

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

    const enrichedDisputes = disputes.map((d) => {
      const effectiveFine = Number(d.fine_amount ?? d.base_fine ?? 0);
      const late_fee = calculateLateFee(effectiveFine, d.due_date, d.challan_status);
      return {
        ...d,
        late_fee,
        total_fine: effectiveFine + late_fee,
      };
    });

    return sendResponse(res, 200, true, 'Disputes fetched', {
      disputes: enrichedDisputes,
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
    const { decision, admin_remark } = req.body || {};

    if (!['accepted', 'rejected'].includes(decision)) {
      return sendResponse(res, 400, false, "decision must be 'accepted' or 'rejected'", {});
    }

    if (!admin_remark || !admin_remark.trim()) {
      return sendResponse(res, 400, false, 'admin_remark is required', {});
    }

    const dispute = await getDisputeById(dispute_id);
    if (!dispute) {
      return sendResponse(res, 404, false, 'Dispute not found', {});
    }

    if (dispute.status !== 'pending') {
      return sendResponse(res, 400, false, 'Dispute has already been resolved (decision is final)', {});
    }

    await resolveDisputeInModel(dispute_id, decision, admin_remark.trim(), req.user.id);

    if (decision === 'accepted') {
      await updateChallanStatus(dispute.challan_id, 'cancelled');
    } else {
      await updateChallanStatus(dispute.challan_id, 'unpaid');
    }

    const notifMsg = `Your dispute for challan #${dispute.challan_id} has been ${decision}: ${admin_remark.trim()}`;
    await createNotification(dispute.user_id, notifMsg, 'dispute');

    logAudit(req.user.id, 'DISPUTE_RESOLVED', 'disputes', dispute_id);

    return sendResponse(res, 200, true, 'Dispute resolved', {
      dispute_id: Number(dispute_id),
      decision,
      admin_remark: admin_remark.trim(),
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

    const enrichedDisputes = disputes.map((d) => {
      const effectiveFine = Number(d.fine_amount ?? d.base_fine ?? 0);
      const late_fee = calculateLateFee(effectiveFine, d.due_date, d.challan_status);
      return {
        ...d,
        late_fee,
        total_fine: effectiveFine + late_fee,
      };
    });

    return sendResponse(res, 200, true, 'Disputes fetched', {
      disputes: enrichedDisputes,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch disputes', {
      error: error.message,
    });
  }
}

async function getResolvedDisputes(req, res) {
  try {
    const disputes = await getResolvedDisputesFromModel();
    return sendResponse(res, 200, true, 'Resolved disputes fetched', { disputes });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch resolved disputes', { error: error.message });
  }
}

module.exports = {
  raiseDispute,
  getPendingDisputes,
  resolveDispute,
  getMyDisputes,
  getResolvedDisputes,
};
