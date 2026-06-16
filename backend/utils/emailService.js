const nodemailer = require('nodemailer');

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
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
    ...(attachments.length > 0 && { attachments }),
  });
}

module.exports = { sendEmail };
