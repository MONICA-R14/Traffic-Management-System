const PDFDocument = require('pdfkit');
const fs = require('fs');

async function generateReceiptPdf(filePath, details) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const stream = fs.createWriteStream(filePath);

    doc.pipe(stream);

    // Header
    doc.fontSize(18).font('Helvetica-Bold')
      .text('Traffic Management System', { align: 'center' });
    doc.fontSize(13).font('Helvetica')
      .text('Official Payment Receipt', { align: 'center' });
    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(1);

    // Receipt fields
    const row = (label, value) => {
      doc.fontSize(11).font('Helvetica-Bold').text(label, { continued: true, width: 180 });
      doc.font('Helvetica').text(String(value ?? ''));
    };

    row('Transaction Ref :', details.transaction_ref);
    row('Challan ID      :', `#${details.challan_id}`);
    row('Vehicle Number  :', details.vehicle_number);
    row('Violation       :', details.violation_name);
    doc.moveDown(0.3);
    row('Fine Amount     :', `Rs. ${Number(details.fine_amount).toFixed(2)}`);
    row('Late Fee        :', `Rs. ${Number(details.late_fee).toFixed(2)}`);
    doc.moveDown(0.3);
    doc.fontSize(12).font('Helvetica-Bold');
    row('Total Paid      :', `Rs. ${Number(details.total_paid).toFixed(2)}`);
    doc.fontSize(11).font('Helvetica');
    doc.moveDown(0.3);
    row('Payment Mode    :', details.payment_mode);
    row('Paid At         :', new Date(details.paid_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
    doc.moveDown(1);

    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(0.5);
    doc.fontSize(10).font('Helvetica').fillColor('#555555')
      .text('Thank you for your payment. Receipt attached.', { align: 'center' });

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

module.exports = { generateReceiptPdf };
