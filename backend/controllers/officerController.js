const {
  getVehicleByNumber,
  createVehicle,
  getViolationById,
  countVehiclePastOffenses,
  createChallan,
  getOwnerEmail,
  getOfficerBeatArea,
  getMyChallans: getMyChallansFromModel,
  getActiveShift: getActiveShiftFromModel,
  startShift: startShiftInModel,
  endShift: endShiftInModel,
  getMyShifts: getMyShiftsFromModel,
  getChallanByIdAndOfficer: getChallanByIdAndOfficerFromModel,
  cancelChallan: cancelChallanInModel,
  getJurisdictionFine,
  getOfficerJurisdictionId,
  getOfficerProfile: getOfficerProfileFromModel,
  getVehicleDetail: getVehicleDetailFromModel,
  getVehicleChallans: getVehicleChallansFromModel,
  getOfficerAnomalyCount: getOfficerAnomalyCountFromModel,
  getViolationsForOfficer: getViolationsForOfficerFromModel,
  getShiftChallans: getShiftChallansFromModel,
  getOfficerAnomalies: getOfficerAnomaliesFromModel,
  getOwnerInfo: getOwnerInfoFromModel,
} = require('../models/officerModel');
const { sendEmail, baseEmail } = require('../utils/emailService');

function getMultiplier(offenseCount) {
  if (offenseCount === 0) return 1.00;
  if (offenseCount <= 2) return 1.25;
  return 1.50;
}
const { logAudit } = require('../middleware/audit');
const { calculateLateFee } = require('../utils/fineCalculator');

function sendResponse(res, statusCode, success, message, data = {}) {
  return res.status(statusCode).json({
    success,
    message,
    data,
  });
}

const VALID_VEHICLE_TYPES = ['2-wheeler', '4-wheeler', 'commercial'];

async function issueChallan(req, res) {
  try {
    const {
      vehicle_number,
      violation_id,
      location,
      notes,
      vehicle_type,
      jurisdiction_id,
      chassis_number,
    } = req.body || {};

    if (!vehicle_number || !violation_id || !location) {
      return sendResponse(res, 400, false, 'vehicle_number, violation_id, and location are required', {});
    }

    // Resolve officer's jurisdiction first — used for fine lookup and new vehicle assignment
    const officerJurisdictionId = await getOfficerJurisdictionId(req.user.id);

    let vehicle = await getVehicleByNumber(vehicle_number);

    if (!vehicle) {
      if (!vehicle_type) {
        return sendResponse(res, 400, false, 'vehicle_type is required for a new vehicle', {});
      }

      if (!VALID_VEHICLE_TYPES.includes(vehicle_type)) {
        return sendResponse(res, 400, false, `vehicle_type must be one of: ${VALID_VEHICLE_TYPES.join(', ')}`, {});
      }

      vehicle = await createVehicle(
        vehicle_number,
        vehicle_type,
        officerJurisdictionId ?? null,
        chassis_number ?? null
      );
    }

    const violation = await getViolationById(violation_id);
    if (!violation) {
      return sendResponse(res, 404, false, 'Violation not found', {});
    }

    // Resolve base fine: jurisdiction override takes priority over violations.base_fine
    const jurisdictionBaseFine = await getJurisdictionFine(officerJurisdictionId, violation_id);
    const resolvedBaseFine = jurisdictionBaseFine ?? Number(violation.base_fine);

    const offenseCount = await countVehiclePastOffenses(vehicle.vehicle_id);
    const multiplier = getMultiplier(offenseCount);
    const fineAmount = Math.round(resolvedBaseFine * multiplier);

    // Severity-based due date: critical=3d, major=14d, minor=7d
    const dueDays = violation.severity === 'critical' ? 3
      : violation.severity === 'major' ? 14
      : 7;
    const dueDate = new Date(Date.now() + dueDays * 24 * 60 * 60 * 1000);

    const courtReferred = violation.severity === 'critical';

    // Resolve active shift — create on-the-fly if none exists
    let activeShift = await getActiveShiftFromModel(req.user.id);
    if (!activeShift) {
      const beatArea = await getOfficerBeatArea(req.user.id);
      activeShift = await startShiftInModel(req.user.id, beatArea ?? null, officerJurisdictionId ?? null);
    }

    // Anomaly detection (computed before INSERT so flags go in with the row)
    const anomalyFlags = [];
    const now = new Date();

    // TIME_ANOMALY: challan created before the shift officially started
    if (now < new Date(activeShift.shift_start)) {
      anomalyFlags.push('TIME_ANOMALY');
    }

    // LOCATION_ANOMALY: location text doesn't contain the shift's beat_area
    const shiftBeatArea = activeShift.beat_area;
    if (shiftBeatArea && shiftBeatArea.trim()) {
      if (!location.toLowerCase().includes(shiftBeatArea.trim().toLowerCase())) {
        anomalyFlags.push('LOCATION_ANOMALY');
      }
    }

    const anomalyFlagsStr = anomalyFlags.length > 0 ? anomalyFlags.join(',') : null;

    const challan = await createChallan(
      vehicle.vehicle_id,
      violation_id,
      req.user.id,
      location,
      resolvedBaseFine,
      dueDate,
      notes ?? null,
      offenseCount,
      multiplier,
      fineAmount,
      activeShift.shift_id,
      anomalyFlagsStr,
      courtReferred
    );

    logAudit(req.user.id, 'CHALLAN_CREATED', 'challans', challan.challan_id);
    if (anomalyFlagsStr) {
      logAudit(req.user.id, 'ANOMALY_DETECTED', 'challans', challan.challan_id);
    }
    if (violation.severity === 'major' || violation.severity === 'critical') {
      logAudit(req.user.id, 'SEVERITY_ALERT', 'challans', challan.challan_id);
    }

    if (vehicle.status === 'claimed' && vehicle.owner_user_id) {
      try {
        const ownerInfo = await getOwnerInfoFromModel(vehicle.owner_user_id);
        if (ownerInfo && ownerInfo.email) {
          const officerProfile = await getOfficerProfileFromModel(req.user.id);
          const badge = officerProfile?.badge_number ?? 'N/A';
          const officerName = req.user.name ?? 'Officer';
          const ownerName = ownerInfo.name ?? 'Vehicle Owner';
          const fine = Number(challan.fine_amount ?? challan.base_violation_fine ?? 0);
          const fmt = n => Number(n || 0).toLocaleString('en-IN');
          const nowDate = new Date();
          const challanDateStr = nowDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
          const challanTimeStr = nowDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
          const dueDateStr = new Date(challan.due_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
          const severityColor = violation.severity === 'critical' ? '#f87171' : violation.severity === 'major' ? '#fb923c' : '#4ade80';

          const body = `
            <p style="color:#c8d8f0;margin:0 0 20px">Dear ${ownerName},</p>
            <div style="background:rgba(220,38,38,0.12);border:1px solid rgba(220,38,38,0.4);border-radius:8px;padding:14px 16px;margin-bottom:22px">
              <p style="color:#fca5a5;margin:0;font-size:13px">A traffic challan has been issued against your vehicle.</p>
            </div>
            <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:22px">
              <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8;width:46%">Challan ID</td><td style="padding:10px 14px;color:#e8f0fe;font-weight:bold">#${challan.challan_id}</td></tr>
              <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Vehicle Number</td><td style="padding:10px 14px;color:#e8f0fe;font-weight:bold;font-family:monospace">${vehicle.vehicle_number}</td></tr>
              <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8">Violation</td><td style="padding:10px 14px;color:#e8f0fe">${violation.violation_name}</td></tr>
              <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Severity</td><td style="padding:10px 14px;color:${severityColor};font-weight:bold;text-transform:uppercase">${violation.severity}</td></tr>
              <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8">Location</td><td style="padding:10px 14px;color:#e8f0fe">${challan.location}</td></tr>
              <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Date &amp; Time</td><td style="padding:10px 14px;color:#e8f0fe">${challanDateStr} at ${challanTimeStr}</td></tr>
              <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8">Issued By</td><td style="padding:10px 14px;color:#e8f0fe">Officer ${officerName} (${badge})</td></tr>
              <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Base Fine</td><td style="padding:10px 14px;color:#e8f0fe">&#8377;${fmt(challan.base_violation_fine)}</td></tr>
              <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8">Repeat Multiplier</td><td style="padding:10px 14px;color:#e8f0fe">${challan.fine_multiplier}x</td></tr>
              <tr style="background:#162440"><td style="padding:10px 14px;color:#f87171;font-weight:bold">Final Fine</td><td style="padding:10px 14px;color:#f87171;font-weight:bold;font-size:15px">&#8377;${fmt(fine)}</td></tr>
              <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8;font-weight:bold">Due Date</td><td style="padding:10px 14px;color:#fbbf24;font-weight:bold">${dueDateStr}</td></tr>
            </table>
            <div style="background:rgba(217,119,6,0.12);border:1px solid rgba(217,119,6,0.35);border-radius:8px;padding:14px 16px;margin-bottom:20px">
              <p style="color:#fbbf24;margin:0 0 8px;font-size:13px;font-weight:bold">&#9888;&#65039; Late fees apply if unpaid after due date:</p>
              <ul style="color:#e8c84a;font-size:13px;margin:4px 0 0;padding-left:20px;line-height:2.2">
                <li>1&#8211;7 days overdue: +10% (&#8377;${fmt(Math.round(fine * 0.10))} extra)</li>
                <li>8&#8211;14 days overdue: +20% (&#8377;${fmt(Math.round(fine * 0.20))} extra)</li>
                <li>15+ days overdue: +30% (&#8377;${fmt(Math.round(fine * 0.30))} extra)</li>
              </ul>
            </div>
            ${challan.court_referred ? `<div style="background:rgba(220,38,38,0.15);border:1px solid rgba(220,38,38,0.45);border-radius:8px;padding:14px 16px;margin-bottom:20px"><p style="color:#fca5a5;margin:0;font-size:13px">&#127963; <strong>COURT REFERRAL:</strong> This is a critical violation and has been flagged for potential court referral.</p></div>` : ''}
            <div style="text-align:center;margin:24px 0 20px">
              <a href="http://localhost:3000/user/pay" style="display:inline-block;background:linear-gradient(135deg,#1d6ef5,#06b6d4);color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:bold;font-size:14px">Login to Pay Fine &#8594;</a>
            </div>
            <p style="color:#506080;font-size:12px;text-align:center;margin:0">If you believe this challan was issued in error, you can raise a dispute after logging in to your account.</p>
          `;

          const subject = `⚠️ Traffic Challan Issued — #${challan.challan_id} | ${vehicle.vehicle_number}`;
          const html = baseEmail('⚠️ New Traffic Challan Issued', '#dc2626', body);
          await sendEmail(ownerInfo.email, subject, html);
          logAudit(req.user.id, 'NOTIFICATION_SENT', 'challans', challan.challan_id);
        }
      } catch (emailErr) {
        console.error('[EMAIL] Failed to send challan notification for challan #' + challan.challan_id + ':', emailErr.message);
      }
    }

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

    const now = Date.now();
    const enrichedChallans = challans.map((challan) => {
      const effectiveFine = Number(challan.fine_amount ?? challan.base_fine ?? 0);
      const late_fee = calculateLateFee(effectiveFine, challan.due_date, challan.status);
      const within24h = (now - new Date(challan.created_at).getTime()) <= 24 * 60 * 60 * 1000;
      return {
        ...challan,
        late_fee,
        total_fine: effectiveFine + late_fee,
        can_cancel: challan.status === 'unpaid' && within24h,
      };
    });

    return sendResponse(res, 200, true, 'Challans fetched successfully', {
      challans: enrichedChallans,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch challans', {
      error: error.message,
    });
  }
}

async function cancelChallan(req, res) {
  try {
    const challanId = req.params?.id ?? null;
    const { reason } = req.body || {};

    if (!reason || !reason.trim()) {
      return sendResponse(res, 400, false, 'reason is required', {});
    }

    const challan = await getChallanByIdAndOfficerFromModel(challanId, req.user.id);

    if (!challan) {
      return sendResponse(res, 403, false, 'Challan not found or not issued by you', {});
    }

    if (challan.status !== 'unpaid') {
      return sendResponse(res, 400, false, `Cannot cancel a challan with status '${challan.status}'`, {});
    }

    if (Date.now() - new Date(challan.created_at).getTime() > 24 * 60 * 60 * 1000) {
      return sendResponse(res, 400, false, 'Cancellation window has expired (must be within 24 hours of issuance)', {});
    }

    await cancelChallanInModel(challanId, reason.trim(), req.user.id);
    logAudit(req.user.id, 'CHALLAN_CANCELLED', 'challans', challanId);

    return sendResponse(res, 200, true, 'Challan cancelled successfully', {
      challan_id: Number(challanId),
      cancelled_by: req.user.id,
      reason: reason.trim(),
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to cancel challan', {
      error: error.message,
    });
  }
}

async function startShift(req, res) {
  try {
    const { beat_area, jurisdiction_id } = req.body || {};

    const activeShift = await getActiveShiftFromModel(req.user.id);

    if (activeShift) {
      return sendResponse(res, 400, false, 'Shift already active', {});
    }

    const shift = await startShiftInModel(req.user.id, beat_area ?? null, jurisdiction_id ?? null);

    return sendResponse(res, 200, true, 'Shift started', {
      shift,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to start shift', {
      error: error.message,
    });
  }
}

async function endShift(req, res) {
  try {
    const activeShift = await getActiveShiftFromModel(req.user.id);

    if (!activeShift) {
      return sendResponse(res, 404, false, 'No active shift to end', {});
    }

    await endShiftInModel(activeShift.shift_id);

    return sendResponse(res, 200, true, 'Shift ended', {
      shift_id: activeShift.shift_id,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to end shift', {
      error: error.message,
    });
  }
}

async function getMyShifts(req, res) {
  try {
    const shifts = await getMyShiftsFromModel(req.user.id);

    return sendResponse(res, 200, true, 'Shifts fetched', {
      shifts,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch shifts', {
      error: error.message,
    });
  }
}

async function getProfile(req, res) {
  try {
    const profile = await getOfficerProfileFromModel(req.user.id);
    if (!profile) return sendResponse(res, 404, false, 'Profile not found', {});
    return sendResponse(res, 200, true, 'Profile fetched', { profile });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch profile', { error: error.message });
  }
}

async function getVehicleDetail(req, res) {
  try {
    const number = (req.params?.number ?? '').toUpperCase();
    if (!number) return sendResponse(res, 400, false, 'vehicle_number is required', {});
    const vehicle = await getVehicleDetailFromModel(number);
    if (!vehicle) return sendResponse(res, 404, false, 'Vehicle not found', {});
    const challans = await getVehicleChallansFromModel(vehicle.vehicle_id);
    return sendResponse(res, 200, true, 'Vehicle detail fetched', { vehicle, challans });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch vehicle detail', { error: error.message });
  }
}

async function getViolationsForOfficer(req, res) {
  try {
    const violations = await getViolationsForOfficerFromModel();
    return sendResponse(res, 200, true, 'Violations fetched', { violations });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch violations', { error: error.message });
  }
}

async function getActiveShiftStatus(req, res) {
  try {
    const shift = await getActiveShiftFromModel(req.user.id);
    return sendResponse(res, 200, true, 'Active shift status', { shift: shift ?? null });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to get shift status', { error: error.message });
  }
}

async function getShiftChallansHandler(req, res) {
  try {
    const shift_id = req.params?.shift_id ?? null;
    const challans = await getShiftChallansFromModel(shift_id, req.user.id);
    return sendResponse(res, 200, true, 'Shift challans fetched', { challans });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch shift challans', { error: error.message });
  }
}

async function getOfficerAnomaliesHandler(req, res) {
  try {
    const anomalies = await getOfficerAnomaliesFromModel(req.user.id);
    return sendResponse(res, 200, true, 'Anomalies fetched', { anomalies });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch anomalies', { error: error.message });
  }
}

async function getAnomalyCount(req, res) {
  try {
    const count = await getOfficerAnomalyCountFromModel(req.user.id);
    return sendResponse(res, 200, true, 'Anomaly count', { count });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to get anomaly count', { error: error.message });
  }
}

module.exports = {
  issueChallan,
  getMyChallans,
  cancelChallan,
  startShift,
  endShift,
  getMyShifts,
  getProfile,
  getVehicleDetail,
  getViolationsForOfficer,
  getActiveShiftStatus,
  getAnomalyCount,
  getShiftChallansHandler,
  getOfficerAnomaliesHandler,
};