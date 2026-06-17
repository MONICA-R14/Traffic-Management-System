const {
  getChallanById,
  getChallanWithOwnership,
  getDisputeByChallan,
  getDisputeById,
  getDisputeWithDetails,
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
const { sendEmail, baseEmail } = require('../utils/emailService');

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

    // Email notification — failure must NEVER fail the dispute resolution
    try {
      const details = await getDisputeWithDetails(dispute_id);
      if (details && details.user_email) {
        const fmt = n => Number(n || 0).toLocaleString('en-IN');
        const userName = details.user_name ?? 'Citizen';
        const adminName = req.user.name ?? 'Admin';
        const resolvedAtStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        const accepted = decision === 'accepted';
        const accentColor = accepted ? '#059669' : '#dc2626';
        const title = accepted ? '✅ Dispute Approved — Fine Waived' : '❌ Dispute Rejected — Fine Remains Due';

        const resultBox = accepted
          ? `<div style="background:rgba(5,150,105,0.12);border:1px solid rgba(5,150,105,0.4);border-radius:8px;padding:14px 16px;margin-bottom:22px"><p style="color:#6ee7b7;margin:0;font-size:13px">Your dispute has been reviewed and <strong>APPROVED</strong> by the admin. The fine for challan #${details.challan_id} has been waived. No payment is required.</p></div>`
          : `<div style="background:rgba(220,38,38,0.12);border:1px solid rgba(220,38,38,0.4);border-radius:8px;padding:14px 16px;margin-bottom:22px"><p style="color:#fca5a5;margin:0;font-size:13px">Your dispute has been reviewed and <strong>REJECTED</strong> by the admin. The fine for challan #${details.challan_id} remains due and must be paid by the original due date.</p></div>`;

        const ctaBtn = accepted
          ? `<a href="http://localhost:3000/user/challans" style="display:inline-block;background:linear-gradient(135deg,#059669,#34d399);color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:bold;font-size:14px">View My Challans &#8594;</a>`
          : `<a href="http://localhost:3000/user/pay" style="display:inline-block;background:linear-gradient(135deg,#dc2626,#f87171);color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:bold;font-size:14px">Pay Fine Now &#8594;</a>`;

        const body = `
          <p style="color:#c8d8f0;margin:0 0 20px">Dear ${userName},</p>
          ${resultBox}
          <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:22px">
            <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8;width:46%">Dispute ID</td><td style="padding:10px 14px;color:#e8f0fe;font-weight:bold">#${details.dispute_id}</td></tr>
            <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Challan ID</td><td style="padding:10px 14px;color:#e8f0fe">#${details.challan_id}</td></tr>
            <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8">Vehicle Number</td><td style="padding:10px 14px;color:#e8f0fe;font-family:monospace">${details.vehicle_number}</td></tr>
            <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Your Reason</td><td style="padding:10px 14px;color:#e8f0fe">${details.reason}</td></tr>
            <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8">Decision</td><td style="padding:10px 14px;color:${accepted ? '#4ade80' : '#f87171'};font-weight:bold">${accepted ? 'APPROVED' : 'REJECTED'}</td></tr>
            <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Reviewed On</td><td style="padding:10px 14px;color:#e8f0fe">${resolvedAtStr}</td></tr>
          </table>
          <div style="background:rgba(29,110,245,0.12);border:1px solid rgba(29,110,245,0.35);border-radius:8px;padding:14px 16px;margin-bottom:22px">
            <p style="color:#93c5fd;margin:0 0 8px;font-size:13px;font-weight:bold">&#128172; Admin Response:</p>
            <p style="color:#c8d8f0;margin:0;font-size:13px">${admin_remark.trim()}</p>
          </div>
          <div style="text-align:center;margin:20px 0">${ctaBtn}</div>
          <p style="color:#506080;font-size:12px;text-align:center;margin:0">Admin decisions are final. No further appeal is possible within this system.</p>
        `;

        const decisionLabel = accepted ? 'Approved' : 'Rejected';
        const subject = `📋 Dispute ${decisionLabel} — #${details.dispute_id} | Challan #${details.challan_id}`;
        const html = baseEmail(title, accentColor, body);
        await sendEmail(details.user_email, subject, html);
        logAudit(req.user.id, 'NOTIFICATION_SENT', 'disputes', Number(dispute_id));
      }
    } catch (emailErr) {
      console.error('[EMAIL] Failed to send dispute resolution email for dispute #' + dispute_id + ':', emailErr.message);
    }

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
