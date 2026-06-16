const path = require('path');
const {
  getVehicleByNumber,
  createVehicleForClaim,
  setVehicleClaimed,
  setVehicleUnregistered,
  createClaim,
  getPendingClaims,
  getResolvedClaims,
  updateClaimOcr,
  getClaimById,
  resolveClaim: resolveClaimInModel,
} = require('../models/vehicleClaimModel');
const { logAudit } = require('../middleware/audit');
const { extractChassisFromRC, chassisMatches } = require('../utils/ocrService');
const { createNotification } = require('../models/notificationModel');

const OCR_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png'];
const VALID_VEHICLE_TYPES = ['2-wheeler', '4-wheeler', 'commercial'];

function sendResponse(res, statusCode, success, message, data = {}) {
  return res.status(statusCode).json({ success, message, data });
}

async function claimByMatch(req, res) {
  try {
    const { vehicle_number, chassis_last4 } = req.body || {};

    if (!vehicle_number || !chassis_last4) {
      return sendResponse(res, 400, false, 'vehicle_number and chassis_last4 are required', {});
    }

    const normalized = vehicle_number.trim().toUpperCase();
    const inputLast4 = chassis_last4.toString().trim().toUpperCase();

    if (inputLast4.length !== 4) {
      return sendResponse(res, 400, false, 'chassis_last4 must be exactly 4 characters', {});
    }

    const vehicle = await getVehicleByNumber(normalized);
    if (!vehicle) {
      return sendResponse(res, 404, false, 'Vehicle not found', {});
    }

    if (vehicle.status === 'claimed') {
      return sendResponse(res, 400, false, 'Vehicle already claimed', {});
    }

    if (!vehicle.chassis_number) {
      return sendResponse(res, 400, false, 'Cannot verify ownership for this vehicle', {});
    }

    const storedLast4 = vehicle.chassis_number.toString().slice(-4).toUpperCase();
    if (storedLast4 !== inputLast4) {
      return sendResponse(res, 400, false, 'Verification failed', {});
    }

    await setVehicleClaimed(vehicle.vehicle_id, req.user.id);
    const claim = await createClaim(vehicle.vehicle_id, req.user.id, 'match', inputLast4, null, 'approved');
    logAudit(req.user.id, 'VEHICLE_CLAIM_APPROVED', 'vehicle_claims', claim.id);

    return sendResponse(res, 200, true, 'Vehicle claimed successfully', {
      claim_id: claim.id,
      vehicle_id: vehicle.vehicle_id,
      vehicle_number: vehicle.vehicle_number,
      status: 'approved',
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to process claim', { error: error.message });
  }
}

async function claimNew(req, res) {
  try {
    const { vehicle_number, vehicle_type, chassis_number } = req.body || {};
    const file = req.file ?? null;

    if (!vehicle_number || !vehicle_type) {
      return sendResponse(res, 400, false, 'vehicle_number and vehicle_type are required', {});
    }

    if (!VALID_VEHICLE_TYPES.includes(vehicle_type)) {
      return sendResponse(res, 400, false, `vehicle_type must be one of: ${VALID_VEHICLE_TYPES.join(', ')}`, {});
    }

    if (!file) {
      return sendResponse(res, 400, false, 'rc_document file is required', {});
    }

    const normalized = vehicle_number.trim().toUpperCase();

    const existing = await getVehicleByNumber(normalized);
    if (existing) {
      return sendResponse(res, 400, false, 'Vehicle already exists, use match claim instead', {});
    }

    const vehicle = await createVehicleForClaim(normalized, vehicle_type, chassis_number ?? null);
    const relativeDocPath = path.relative(path.join(__dirname, '..'), file.path).split(path.sep).join('/');
    const claim = await createClaim(
      vehicle.vehicle_id, req.user.id, 'new', null, relativeDocPath, 'pending'
    );
    logAudit(req.user.id, 'VEHICLE_CLAIM_SUBMITTED', 'vehicle_claims', claim.id);

    // ── OCR-assisted chassis verification (never blocks claim submission) ──
    let ocr = { success: false, extracted_chassis: null, confidence: 0, raw_text: '', method: 'failed' };
    try {
      const ext = path.extname(file.originalname || file.path).toLowerCase();
      if (OCR_IMAGE_EXTENSIONS.includes(ext)) {
        ocr = await extractChassisFromRC(file.path);
      }
    } catch {
      // OCR must never crash claim submission — fall through with failed result
    }

    const ocrStatus = !ocr.success
      ? 'failed'
      : ocr.method === 'regex_full'
        ? 'success'
        : 'partial';

    let autoApproved = false;
    let finalStatus = 'pending';
    let adminRemark = null;

    if (ocr.success && ocr.extracted_chassis && vehicle.chassis_number) {
      if (chassisMatches(ocr.extracted_chassis, vehicle.chassis_number)) {
        autoApproved = true;
        finalStatus = 'approved';
        adminRemark = 'Auto-approved via OCR chassis verification';
      }
    }

    try {
      await updateClaimOcr(claim.id, {
        ocr_extracted_chassis: ocr.extracted_chassis,
        ocr_confidence: ocr.confidence,
        ocr_raw_text: ocr.raw_text,
        ocr_status: ocrStatus,
        auto_approved: autoApproved,
        status: finalStatus,
        admin_remark: adminRemark,
      });
    } catch {
      // claim row already exists with status='pending' — safe to continue
    }

    if (autoApproved) {
      await setVehicleClaimed(vehicle.vehicle_id, req.user.id);
      logAudit(req.user.id, 'VEHICLE_CLAIM_AUTO_APPROVED', 'vehicle_claims', claim.id);

      try {
        await createNotification(
          req.user.id,
          `Your vehicle claim for ${normalized} was automatically approved via document verification`,
          'system'
        );
      } catch {
        // notification failure must never fail the claim request
      }

      return sendResponse(res, 201, true, 'Claim approved automatically — chassis number verified from RC document', {
        claim_id: claim.id,
        vehicle_id: vehicle.vehicle_id,
        vehicle_number: vehicle.vehicle_number,
        status: 'approved',
        auto_approved: true,
      });
    }

    return sendResponse(res, 201, true, 'Claim submitted for admin review', {
      claim_id: claim.id,
      vehicle_id: vehicle.vehicle_id,
      vehicle_number: vehicle.vehicle_number,
      status: 'pending',
      auto_approved: false,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to submit claim', { error: error.message });
  }
}

async function getPendingVehicleClaims(req, res) {
  try {
    const claims = await getPendingClaims();
    const enriched = claims.map(c => {
      const chassis_match = c.ocr_status === 'failed' || !c.ocr_extracted_chassis || !c.db_chassis
        ? null
        : chassisMatches(c.ocr_extracted_chassis, c.db_chassis);
      return {
        ...c,
        ocr_raw_text: c.ocr_raw_text ? c.ocr_raw_text.slice(0, 200) : null,
        chassis_match,
      };
    });
    return sendResponse(res, 200, true, 'Pending vehicle claims fetched', { claims: enriched });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch claims', { error: error.message });
  }
}

async function getResolvedVehicleClaims(req, res) {
  try {
    const claims = await getResolvedClaims();
    return sendResponse(res, 200, true, 'Resolved vehicle claims fetched', { claims });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch resolved claims', { error: error.message });
  }
}

async function resolveVehicleClaim(req, res) {
  try {
    const claimId = req.params?.id ?? null;
    const { decision, admin_remark } = req.body || {};

    if (!['approve', 'reject'].includes(decision)) {
      return sendResponse(res, 400, false, "decision must be 'approve' or 'reject'", {});
    }

    if (!admin_remark || !admin_remark.trim()) {
      return sendResponse(res, 400, false, 'admin_remark is required', {});
    }

    const claim = await getClaimById(claimId);
    if (!claim) {
      return sendResponse(res, 404, false, 'Claim not found', {});
    }

    if (claim.status !== 'pending') {
      return sendResponse(res, 400, false, 'Claim has already been resolved', {});
    }

    const resolvedStatus = decision === 'approve' ? 'approved' : 'rejected';
    await resolveClaimInModel(claimId, resolvedStatus, admin_remark.trim(), req.user.id);

    if (decision === 'approve') {
      await setVehicleClaimed(claim.vehicle_id, claim.user_id);
      logAudit(req.user.id, 'VEHICLE_CLAIM_APPROVED', 'vehicle_claims', claimId);
    } else {
      await setVehicleUnregistered(claim.vehicle_id);
      logAudit(req.user.id, 'VEHICLE_CLAIM_REJECTED', 'vehicle_claims', claimId);
    }

    return sendResponse(res, 200, true, `Claim ${resolvedStatus}`, {
      claim_id: Number(claimId),
      decision,
      admin_remark: admin_remark.trim(),
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to resolve claim', { error: error.message });
  }
}

module.exports = { claimByMatch, claimNew, getPendingVehicleClaims, getResolvedVehicleClaims, resolveVehicleClaim };
