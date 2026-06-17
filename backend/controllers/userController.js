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
  getUserInfo,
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
const { sendEmail, baseEmail } = require('../utils/emailService');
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
      const userInfo = await getUserInfo(req.user.id);
      if (userInfo && userInfo.email) {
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

        const fmt = n => Number(n || 0).toLocaleString('en-IN');
        const userName = userInfo.name ?? 'Citizen';
        const paidAtStr = paid_at.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });

        const body = `
          <p style="color:#c8d8f0;margin:0 0 20px">Dear ${userName},</p>
          <div style="background:rgba(5,150,105,0.12);border:1px solid rgba(5,150,105,0.4);border-radius:8px;padding:14px 16px;margin-bottom:22px">
            <p style="color:#6ee7b7;margin:0;font-size:13px">Your payment has been received and your challan is now marked as paid.</p>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:22px">
            <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8;width:46%">Transaction Ref</td><td style="padding:10px 14px;color:#06b6d4;font-weight:bold;font-family:monospace">${transaction_ref}</td></tr>
            <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Payment Date</td><td style="padding:10px 14px;color:#e8f0fe">${paidAtStr}</td></tr>
            <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8">Payment Mode</td><td style="padding:10px 14px;color:#e8f0fe">${payment_mode}</td></tr>
            <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Challan ID</td><td style="padding:10px 14px;color:#e8f0fe;font-weight:bold">#${challan_id}</td></tr>
            <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8">Vehicle Number</td><td style="padding:10px 14px;color:#e8f0fe;font-family:monospace">${challan.vehicle_number}</td></tr>
            <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Violation</td><td style="padding:10px 14px;color:#e8f0fe">${challan.violation_name}</td></tr>
            <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8">Fine Amount</td><td style="padding:10px 14px;color:#e8f0fe">&#8377;${fmt(effectiveFine)}</td></tr>
            <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Late Fee</td><td style="padding:10px 14px;color:#e8f0fe">&#8377;${fmt(late_fee)}</td></tr>
            <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#4ade80;font-weight:bold;font-size:14px">Total Paid</td><td style="padding:10px 14px;color:#4ade80;font-weight:bold;font-size:15px">&#8377;${fmt(amount_paid)}</td></tr>
          </table>
          <div style="background:rgba(29,110,245,0.12);border:1px solid rgba(29,110,245,0.35);border-radius:8px;padding:14px 16px;margin-bottom:22px">
            <p style="color:#93c5fd;margin:0;font-size:13px">&#128206; Your payment receipt (PDF) is attached to this email.</p>
          </div>
          <div style="text-align:center;margin:20px 0">
            <a href="http://localhost:3000/user/payments" style="display:inline-block;background:linear-gradient(135deg,#1d6ef5,#06b6d4);color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:bold;font-size:14px">View Payment History &#8594;</a>
          </div>
          <p style="color:#506080;font-size:12px;text-align:center;margin:0">Keep this email as proof of payment. Transaction reference <strong style="color:#06b6d4">${transaction_ref}</strong> is your payment confirmation number.</p>
        `;

        const subject = `✅ Payment Confirmed — ${transaction_ref} | ₹${fmt(amount_paid)}`;
        const html = baseEmail('✅ Payment Successful', '#059669', body);
        await sendEmail(userInfo.email, subject, html, [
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