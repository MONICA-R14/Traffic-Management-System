const pool = require('../config/db');
const { logAudit } = require('../middleware/audit');
const { sendEmail } = require('../utils/emailService');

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
      u.email AS owner_email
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
      const lateWarning = Math.round(fine * 1.10 * 100) / 100;
      const dueDateStr = new Date(challan.due_date).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
      });

      const subject = `Reminder: Challan #${challan.challan_id} due tomorrow`;
      const html = `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e0e0e0;border-radius:6px;overflow:hidden;">
          <div style="background:#f57c00;padding:20px 24px;">
            <h2 style="color:#fff;margin:0;">Challan Payment Reminder</h2>
          </div>
          <div style="padding:24px;">
            <p style="margin:0 0 16px;">Your challan is due <strong>tomorrow</strong>. Please pay before the due date to avoid late fees.</p>
            <table style="width:100%;border-collapse:collapse;font-size:14px;">
              <tr style="background:#f5f5f5;"><td style="padding:8px 12px;font-weight:bold;">Challan ID</td><td style="padding:8px 12px;">#${challan.challan_id}</td></tr>
              <tr><td style="padding:8px 12px;font-weight:bold;">Vehicle Number</td><td style="padding:8px 12px;">${challan.vehicle_number}</td></tr>
              <tr style="background:#f5f5f5;"><td style="padding:8px 12px;font-weight:bold;">Violation</td><td style="padding:8px 12px;">${challan.violation_name}</td></tr>
              <tr><td style="padding:8px 12px;font-weight:bold;">Fine Amount</td><td style="padding:8px 12px;">&#8377;${fine.toFixed(2)}</td></tr>
              <tr style="background:#f5f5f5;"><td style="padding:8px 12px;font-weight:bold;">Due Date</td><td style="padding:8px 12px;">${dueDateStr}</td></tr>
            </table>
            <div style="margin:20px 0;padding:16px;background:#fff3e0;border-left:4px solid #f57c00;border-radius:0 4px 4px 0;">
              <strong style="color:#e65100;">&#9888; Late Fee Warning:</strong>
              <p style="margin:8px 0 0;color:#bf360c;">
                Pay before ${dueDateStr} to avoid a 10% late fee.
                If unpaid after the due date, the total will become <strong>&#8377;${lateWarning.toFixed(2)}</strong>.
              </p>
            </div>
          </div>
        </div>`;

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
