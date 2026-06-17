const nodemailer = require('nodemailer');

function baseEmail(title, accentColor, bodyContent) {
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#060d1a;font-family:Arial,sans-serif">
  <div style="max-width:600px;margin:20px auto;background:#0b1526;border-radius:12px;overflow:hidden">
    <div style="background:linear-gradient(135deg,#1d6ef5,#06b6d4);padding:28px 32px;text-align:center">
      <h1 style="color:#fff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px">&#128678; TrafficOS</h1>
      <p style="color:rgba(255,255,255,0.8);margin:4px 0 0;font-size:13px">Traffic Management System &#8212; Tamil Nadu</p>
    </div>
    <div style="background:${accentColor};padding:14px 32px">
      <h2 style="color:#fff;margin:0;font-size:16px;font-weight:700">${title}</h2>
    </div>
    <div style="padding:28px 32px">${bodyContent}</div>
    <div style="background:#060d1a;padding:20px 32px;text-align:center;border-top:1px solid #1e3354">
      <p style="color:#506080;font-size:11px;margin:0;line-height:1.8">
        This is an automated message from TrafficOS.<br>
        Do not reply to this email.<br>
        &#169; 2026 TrafficOS &#8212; Tamil Nadu Traffic Enforcement
      </p>
    </div>
  </div>
</body>
</html>`;
}

async function sendEmail(to, subject, html, attachments = []) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
    console.log('[EMAIL MOCK - no SMTP credentials configured]');
    console.log('  To         :', to);
    console.log('  Subject    :', subject);
    console.log('  Body       :', html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 300));
    attachments.forEach(a => console.log('  Attachment :', a.filename || a.path));
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    tls: { rejectUnauthorized: false },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
    ...(attachments.length > 0 && { attachments }),
  });
}

module.exports = { sendEmail, baseEmail };
