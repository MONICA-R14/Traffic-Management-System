const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const vehicles = [
  {
    plate: 'TN05MK7788',
    chassis: 'MA3FJEB1S00567890',
    owner: 'Arun Selvam',
    make: 'Hyundai i20 Asta',
    color: 'Pearl White',
    fuel: 'Petrol',
    engine: 'G4FG5678901',
    year: '2022',
    rto: 'Chennai Central RTO',
    address: '45 Anna Nagar West Chennai 600040',
    regDate: '15-06-2022',
    validUpto: '14-06-2037',
    type: 'Motor Car LMV',
    filename: 'rc_TN05MK7788.png'
  },
  {
    plate: 'TN22CD5599',
    chassis: 'ME4JF503NM8234567',
    owner: 'Priya Nair',
    make: 'Honda Activa 6G',
    color: 'Matte Blue',
    fuel: 'Petrol',
    engine: 'JF503NM8234',
    year: '2023',
    rto: 'Anna Nagar Zone RTO',
    address: '12 T Nagar Chennai 600017',
    regDate: '20-01-2023',
    validUpto: '19-01-2038',
    type: 'Motor Cycle 2W',
    filename: 'rc_TN22CD5599.png'
  },
  {
    plate: 'TN33AB1122',
    chassis: 'MBLFA8BAXND123456',
    owner: 'Suresh Kumar',
    make: 'Tata Nexon EV',
    color: 'Flame Red',
    fuel: 'Electric',
    engine: 'TM4EV1234567',
    year: '2023',
    rto: 'Coimbatore North RTO',
    address: '78 RS Puram Coimbatore 641002',
    regDate: '05-09-2023',
    validUpto: '04-09-2038',
    type: 'Motor Car LMV',
    filename: 'rc_TN33AB1122.png'
  }
];

function generateRC(v) {
  // Smaller canvas so 14px font reads as proportionally larger text
  const canvas = createCanvas(600, 480);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 600, 480);

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.strokeRect(3, 3, 594, 474);

  // All text in uniform 13-14px — Tesseract handles consistent sizes better
  // than mixed giant/small fonts
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';

  ctx.font = 'bold 14px Arial';
  ctx.fillText('GOVERNMENT OF INDIA', 300, 24);
  ctx.font = '12px Arial';
  ctx.fillText('Ministry of Road Transport and Highways', 300, 40);
  ctx.font = 'bold 14px Arial';
  ctx.fillText('REGISTRATION CERTIFICATE', 300, 58);

  ctx.beginPath();
  ctx.moveTo(10, 66);
  ctx.lineTo(590, 66);
  ctx.lineWidth = 1;
  ctx.stroke();

  // Registration number on same size as everything else
  ctx.font = 'bold 14px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('Registration Number: ' + v.plate, 16, 84);

  ctx.beginPath();
  ctx.moveTo(10, 92);
  ctx.lineTo(590, 92);
  ctx.stroke();

  // All fields as single-column plain text lines
  // Chassis FIRST — label and value inline on one line
  // This way partial regex finds "chassis" then immediately the 17-char value
  const lines = [
    'Chassis Number: ' + v.chassis,
    'Engine Number: ' + v.engine,
    'Owner Name: ' + v.owner,
    'Address: ' + v.address,
    'Vehicle Type: ' + v.type,
    'Make and Model: ' + v.make,
    'Year of Manufacture: ' + v.year,
    'Colour: ' + v.color,
    'Fuel Type: ' + v.fuel,
    'Registration Date: ' + v.regDate,
    'Valid Upto: ' + v.validUpto,
    'Issuing RTO: ' + v.rto,
  ];

  ctx.font = '13px Arial';
  let y = 112;
  lines.forEach(line => {
    ctx.fillText(line, 16, y);
    y += 28;
  });

  ctx.beginPath();
  ctx.moveTo(10, 464);
  ctx.lineTo(590, 464);
  ctx.stroke();

  ctx.font = '9px Arial';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#444444';
  ctx.fillText('Verify at parivahan.gov.in | Issued by ' + v.rto, 300, 476);

  return canvas.toBuffer('image/png');
}

const outDir = path.join(__dirname, '..', 'uploads', 'test-assets');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

vehicles.forEach(v => {
  const buffer = generateRC(v);
  const filePath = path.join(outDir, v.filename);
  fs.writeFileSync(filePath, buffer);
  console.log(`Generated: ${v.filename} (${buffer.length} bytes)`);
});

console.log('\nAll 3 RC images saved to backend/uploads/test-assets/');
console.log('\nUse these for OCR claim testing:');
vehicles.forEach(v => {
  console.log(`\n  Plate  : ${v.plate}`);
  console.log(`  Chassis: ${v.chassis}`);
  console.log(`  File   : backend/uploads/test-assets/${v.filename}`);
});
