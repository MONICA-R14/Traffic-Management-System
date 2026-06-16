const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const canvas = createCanvas(900, 650);
const ctx = canvas.getContext('2d');

// Background
ctx.fillStyle = '#FFFDE7';
ctx.fillRect(0, 0, 900, 650);

// Border
ctx.strokeStyle = '#1a237e';
ctx.lineWidth = 6;
ctx.strokeRect(10, 10, 880, 630);
ctx.strokeStyle = '#1a237e';
ctx.lineWidth = 2;
ctx.strokeRect(18, 18, 864, 614);

// Header background
ctx.fillStyle = '#1a237e';
ctx.fillRect(10, 10, 880, 70);

// Header text
ctx.fillStyle = '#FFFFFF';
ctx.font = 'bold 22px Arial';
ctx.textAlign = 'center';
ctx.fillText('GOVERNMENT OF INDIA', 450, 38);
ctx.font = 'bold 18px Arial';
ctx.fillText('REGISTRATION CERTIFICATE', 450, 62);

// Subheader
ctx.fillStyle = '#1a237e';
ctx.font = 'bold 14px Arial';
ctx.textAlign = 'center';
ctx.fillText('Tamil Nadu Motor Vehicles Department', 450, 100);

// Divider
ctx.strokeStyle = '#1a237e';
ctx.lineWidth = 1;
ctx.beginPath();
ctx.moveTo(30, 110);
ctx.lineTo(870, 110);
ctx.stroke();

// Fields
const fields = [
  ['Registration No', 'TN10AB9999'],
  ['Owner Name', 'Test Vehicle Owner'],
  ['Address', '123 Anna Nagar, Chennai - 600040'],
  ['Vehicle Class', 'Motor Car (LMV)'],
  ['Maker Name', 'Maruti Suzuki India Ltd'],
  ['Model', 'Swift Dzire VXI'],
  ['Body Type', 'Saloon'],
  ['Colour', 'White'],
  ['Fuel Type', 'Petrol'],
  ['Engine Number', 'K12MN9876543'],
  ['Chassis Number', 'MA3FJEB1S00123456'],
  ['Registration Date', '10-03-2021'],
  ['Valid Upto (Tax)', '09-03-2026'],
  ['Insurance Valid Upto', '09-03-2026'],
];

ctx.textAlign = 'left';
let y = 130;
fields.forEach(([label, value], i) => {
  // Alternate row background
  if (i % 2 === 0) {
    ctx.fillStyle = '#E8EAF6';
    ctx.fillRect(20, y - 16, 860, 24);
  }

  // Label
  ctx.fillStyle = '#37474F';
  ctx.font = '13px Arial';
  ctx.fillText(label + ' :', 30, y);

  // Value — chassis number gets special treatment (larger + bold)
  if (label === 'Chassis Number') {
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 15px Arial';
  } else {
    ctx.fillStyle = '#1a237e';
    ctx.font = 'bold 13px Arial';
  }
  ctx.fillText(value, 320, y);

  y += 28;
});

// Footer
ctx.fillStyle = '#37474F';
ctx.font = '11px Arial';
ctx.textAlign = 'center';
ctx.fillText(
  'This is a computer generated document — Chennai RTO',
  450, 610
);

// Save
const outDir = path.join(__dirname, '..', 'uploads', 'test-assets');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'test_rc_TN10AB9999.png');
const buffer = canvas.toBuffer('image/png');
fs.writeFileSync(outPath, buffer);
console.log('RC image saved to:', outPath);
console.log('File size:', buffer.length, 'bytes');
