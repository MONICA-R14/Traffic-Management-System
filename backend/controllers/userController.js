const path = require('path');
const fs = require('fs');
const {
  getVehicleByNumber,
  linkVehicle: linkVehicleInModel,
  getMyVehicles: getMyVehiclesFromModel,
  getMyChallans: getMyChallansFromModel,
  getChallanById,
  getChallanWithDetails,
  getUserEmail,
  updatePaymentReceipt,
  createPayment,
  updateChallanStatus,
  getPaymentHistory: getPaymentHistoryFromModel,
  unlinkVehicle: unlinkVehicleInModel,
  getPaymentForReceipt: getPaymentForReceiptFromModel,
} = require('../models/userVehicleModel');
const { logAudit } = require('../middleware/audit');
const { calculateLateFee } = require('../utils/fineCalculator');
const { getNotifications: getNotificationsFromModel, markAllRead: markAllReadInModel } = require('../models/notificationModel');
const { sendEmail } = require('../utils/emailService');
const { generateReceiptPdf } = require('../utils/receiptGenerator');

function sendResponse(res, statusCode, success, message, data = {}) {
  return res.status(statusCode).json({
    success,
    message,
    data,
  });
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

    const enrichedChallans = challans.map((challan) => {
      const effectiveFine = Number(challan.fine_amount ?? challan.base_fine ?? 0);
      const late_fee = calculateLateFee(effectiveFine, challan.due_date, challan.status);
      return {
        ...challan,
        late_fee,
        total_fine: effectiveFine + late_fee,
      };
    });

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

    const challan = await getChallanWithDetails(challan_id);
    if (!challan) {
      return sendResponse(res, 404, false, 'Challan not found', {});
    }

    if (challan.status !== 'unpaid') {
      return sendResponse(res, 400, false, 'Challan already paid or not payable', {});
    }

    const transaction_ref = `TXN-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
    const effectiveFine = Number(challan.fine_amount ?? challan.base_fine ?? 0);
    const late_fee = calculateLateFee(effectiveFine, challan.due_date, challan.status);
    const amount_paid = effectiveFine + late_fee;
    const paid_at = new Date();

    const payment = await createPayment(challan_id, amount_paid, payment_mode, transaction_ref);
    await updateChallanStatus(challan_id, 'paid');
    logAudit(req.user.id, 'PAYMENT_RECEIVED', 'payments', payment.payment_id);

    // Receipt PDF + email — failure here must NEVER fail the payment
    try {
      const userEmail = await getUserEmail(req.user.id);
      if (userEmail) {
        const receiptsDir = path.join(__dirname, '..', 'uploads', 'receipts');
        if (!fs.existsSync(receiptsDir)) fs.mkdirSync(receiptsDir, { recursive: true });

        const receiptPath = path.join(receiptsDir, `${transaction_ref}.pdf`);
        await generateReceiptPdf(receiptPath, {
          transaction_ref,
          challan_id: Number(challan_id),
          vehicle_number: challan.vehicle_number,
          violation_name: challan.violation_name,
          fine_amount: effectiveFine,
          late_fee,
          total_paid: amount_paid,
          payment_mode,
          paid_at,
        });

        await updatePaymentReceipt(payment.payment_id, `uploads/receipts/${transaction_ref}.pdf`);

        const subject = `Payment Receipt - ${transaction_ref}`;
        const html = `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e0e0e0;border-radius:6px;overflow:hidden;">
            <div style="background:#1976d2;padding:20px 24px;">
              <h2 style="color:#fff;margin:0;">Payment Receipt</h2>
            </div>
            <div style="padding:24px;">
              <p style="margin:0 0 16px;">Thank you for your payment. Receipt attached.</p>
              <table style="width:100%;border-collapse:collapse;font-size:14px;">
                <tr style="background:#f5f5f5;"><td style="padding:8px 12px;font-weight:bold;">Transaction Ref</td><td style="padding:8px 12px;">${transaction_ref}</td></tr>
                <tr><td style="padding:8px 12px;font-weight:bold;">Challan ID</td><td style="padding:8px 12px;">#${challan_id}</td></tr>
                <tr style="background:#f5f5f5;"><td style="padding:8px 12px;font-weight:bold;">Vehicle Number</td><td style="padding:8px 12px;">${challan.vehicle_number}</td></tr>
                <tr><td style="padding:8px 12px;font-weight:bold;">Violation</td><td style="padding:8px 12px;">${challan.violation_name}</td></tr>
                <tr style="background:#f5f5f5;"><td style="padding:8px 12px;font-weight:bold;">Fine Amount</td><td style="padding:8px 12px;">&#8377;${effectiveFine.toFixed(2)}</td></tr>
                <tr><td style="padding:8px 12px;font-weight:bold;">Late Fee</td><td style="padding:8px 12px;">&#8377;${late_fee.toFixed(2)}</td></tr>
                <tr style="background:#f5f5f5;font-weight:bold;color:#1976d2;"><td style="padding:8px 12px;">Total Paid</td><td style="padding:8px 12px;">&#8377;${amount_paid.toFixed(2)}</td></tr>
                <tr><td style="padding:8px 12px;font-weight:bold;">Payment Mode</td><td style="padding:8px 12px;">${payment_mode}</td></tr>
                <tr style="background:#f5f5f5;"><td style="padding:8px 12px;font-weight:bold;">Paid At</td><td style="padding:8px 12px;">${paid_at.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td></tr>
              </table>
            </div>
          </div>`;

        await sendEmail(userEmail, subject, html, [
          { filename: `Receipt-${transaction_ref}.pdf`, path: receiptPath },
        ]);

        logAudit(req.user.id, 'NOTIFICATION_SENT', 'payments', payment.payment_id);
      }
    } catch (emailErr) {
      console.error('[RECEIPT EMAIL] Failed for payment #' + payment.payment_id + ':', emailErr.message);
    }

    return sendResponse(res, 200, true, 'Payment successful', {
      payment_id: payment.payment_id,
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

async function getNotifications(req, res) {
  try {
    const notifications = await getNotificationsFromModel(req.user.id);
    return sendResponse(res, 200, true, 'Notifications fetched', {
      notifications,
    });
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to fetch notifications', {
      error: error.message,
    });
  }
}

async function markNotificationsRead(req, res) {
  try {
    const result = await markAllReadInModel(req.user.id);
    return sendResponse(res, 200, true, 'All notifications marked as read', result);
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to mark notifications as read', { error: error.message });
  }
}

async function unlinkVehicle(req, res) {
  try {
    const vehicle_id = req.params?.vehicle_id ?? null;
    if (!vehicle_id) return sendResponse(res, 400, false, 'vehicle_id is required', {});
    const result = await unlinkVehicleInModel(req.user.id, vehicle_id);
    if (result.affectedRows === 0) return sendResponse(res, 404, false, 'Vehicle not linked to your account', {});
    return sendResponse(res, 200, true, 'Vehicle unlinked successfully', {});
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to unlink vehicle', { error: error.message });
  }
}

async function getReceiptFile(req, res) {
  try {
    const payment_id = req.params?.id ?? null;
    const payment = await getPaymentForReceiptFromModel(payment_id, req.user.id);
    if (!payment) return sendResponse(res, 404, false, 'Payment not found', {});
    if (!payment.receipt_pdf_url) return sendResponse(res, 404, false, 'Receipt not yet available', {});

    const filePath = path.join(__dirname, '..', payment.receipt_pdf_url);
    if (!fs.existsSync(filePath)) return sendResponse(res, 404, false, 'Receipt file not found on server', {});

    res.setHeader('Content-Disposition', `attachment; filename="Receipt-${payment.transaction_ref}.pdf"`);
    res.setHeader('Content-Type', 'application/pdf');
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    return sendResponse(res, 500, false, 'Failed to retrieve receipt', { error: error.message });
  }
}

module.exports = {
  linkVehicle,
  getMyVehicles,
  getMyChallans,
  payChallan,
  getPaymentHistory,
  getNotifications,
  markNotificationsRead,
  unlinkVehicle,
  getReceiptFile,
};