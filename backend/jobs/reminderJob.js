const pool = require('../config/db');
const { logAudit } = require('../middleware/audit');
const { sendEmail, baseEmail } = require('../utils/emailService');

async function getUpcomingDueChallans() {
  const [rows] = await pool.execute(`
    SELECT
      c.challan_id,
      c.fine_amount,
      c.base_fine,
      c.due_date,
      v.vehicle_number,
      v.owner_user_id,
      vl.violation_name,
      u.email AS owner_email,
      u.name AS owner_name
    FROM challans c
    JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    JOIN violations vl ON c.violation_id = vl.violation_id
    JOIN users u ON v.owner_user_id = u.user_id
    WHERE c.status = 'unpaid'
      AND DATE(c.due_date) = DATE(NOW() + INTERVAL 1 DAY)
      AND v.status = 'claimed'
      AND v.owner_user_id IS NOT NULL
    ORDER BY c.challan_id ASC
  `);
  return rows;
}

async function sendDueDateReminders() {
  const challans = await getUpcomingDueChallans();
  const checked = challans.length;
  let sent = 0;
  let failed = 0;

  for (const challan of challans) {
    try {
      const fine = Number(challan.fine_amount ?? challan.base_fine ?? 0);
      const fmt = n => Number(n || 0).toLocaleString('en-IN');
      const dueDateStr = new Date(challan.due_date).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
      });
      const ownerName = challan.owner_name ?? 'Vehicle Owner';

      const body = `
        <p style="color:#c8d8f0;margin:0 0 20px">Dear ${ownerName},</p>
        <div style="background:rgba(217,119,6,0.14);border:1px solid rgba(217,119,6,0.4);border-radius:8px;padding:14px 16px;margin-bottom:22px">
          <p style="color:#fbbf24;margin:0;font-size:13px">Your traffic challan is due <strong>TOMORROW</strong>. Pay today to avoid late fees being added to your fine.</p>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:22px">
          <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8;width:46%">Challan ID</td><td style="padding:10px 14px;color:#e8f0fe;font-weight:bold">#${challan.challan_id}</td></tr>
          <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8">Vehicle Number</td><td style="padding:10px 14px;color:#e8f0fe;font-family:monospace">${challan.vehicle_number}</td></tr>
          <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8">Violation</td><td style="padding:10px 14px;color:#e8f0fe">${challan.violation_name}</td></tr>
          <tr style="background:#162440"><td style="padding:10px 14px;color:#7090b8;font-weight:bold">Due Date</td><td style="padding:10px 14px;color:#f87171;font-weight:bold">${dueDateStr} &#8212; TOMORROW</td></tr>
          <tr style="background:#0f1e35"><td style="padding:10px 14px;color:#7090b8">Current Fine</td><td style="padding:10px 14px;color:#fbbf24;font-weight:bold">&#8377;${fmt(fine)}</td></tr>
        </table>
        <div style="background:rgba(220,38,38,0.12);border:1px solid rgba(220,38,38,0.35);border-radius:8px;padding:14px 16px;margin-bottom:22px">
          <p style="color:#fca5a5;margin:0 0 8px;font-size:13px;font-weight:bold">&#9888;&#65039; If unpaid after ${dueDateStr}:</p>
          <p style="color:#fca5a5;margin:0;font-size:13px">Tomorrow +1 day: Fine becomes <strong>&#8377;${fmt(Math.round(fine * 1.10))}</strong> (+10% = &#8377;${fmt(Math.round(fine * 0.10))} extra)</p>
        </div>
        <div style="text-align:center;margin:20px 0">
          <a href="http://localhost:3000/user/pay" style="display:inline-block;background:linear-gradient(135deg,#d97706,#fbbf24);color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:bold;font-size:14px">Pay Now &#8212; &#8377;${fmt(fine)} &#8594;</a>
        </div>
        <p style="color:#506080;font-size:12px;text-align:center;margin:0">Pay before midnight tonight to avoid late fees. If you have already paid, please disregard this reminder.</p>
      `;

      const subject = `⏰ Reminder: Challan #${challan.challan_id} Due Tomorrow — ₹${fmt(fine)}`;
      const html = baseEmail('⏰ Payment Reminder — Due Tomorrow', '#d97706', body);
      await sendEmail(challan.owner_email, subject, html);
      // Audit per successful send — owner_user_id identifies who was notified
      logAudit(challan.owner_user_id, 'NOTIFICATION_SENT', 'challans', challan.challan_id);
      sent++;
    } catch (err) {
      console.error('[REMINDER] Failed for challan #' + challan.challan_id + ':', err.message);
      failed++;
    }
  }

  console.log(`[REMINDER] checked=${checked} sent=${sent} failed=${failed}`);
  return { checked, sent, failed };
}

module.exports = { sendDueDateReminders };
