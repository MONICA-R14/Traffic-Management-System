const {
  Document, Packer, Paragraph, Table, TableRow, TableCell,
  TextRun, HeadingLevel, AlignmentType, WidthType, BorderStyle,
  PageBreak, TableOfContents, ShadingType, VerticalAlign,
  LevelFormat, convertInchesToTwip, PageNumber, NumberFormat,
} = require('docx');
const fs = require('fs');
const path = require('path');

// ── Helpers ────────────────────────────────────────────────────────────────

function h1(text) {
  return new Paragraph({
    text,
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 400, after: 200 },
  });
}

function h2(text) {
  return new Paragraph({
    text,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 300, after: 160 },
  });
}

function h3(text) {
  return new Paragraph({
    text,
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 200, after: 120 },
  });
}

function para(text, opts = {}) {
  return new Paragraph({
    children: [new TextRun({ text, size: 22, font: 'Calibri', ...opts })],
    spacing: { after: 120 },
  });
}

function bullet(text, level = 0) {
  return new Paragraph({
    children: [new TextRun({ text, size: 22, font: 'Calibri' })],
    bullet: { level },
    spacing: { after: 80 },
  });
}

function bold(text) {
  return new TextRun({ text, bold: true, size: 22, font: 'Calibri' });
}

function pageBreak() {
  return new Paragraph({ children: [new PageBreak()] });
}

function tableRow(cells, isHeader = false) {
  return new TableRow({
    tableHeader: isHeader,
    children: cells.map((text, i) =>
      new TableCell({
        shading: isHeader
          ? { fill: '1F4E79', type: ShadingType.CLEAR, color: 'FFFFFF' }
          : i % 2 === 0 ? { fill: 'EBF3FB', type: ShadingType.CLEAR } : undefined,
        verticalAlign: VerticalAlign.CENTER,
        children: [
          new Paragraph({
            children: [new TextRun({
              text: String(text ?? ''),
              bold: isHeader,
              color: isHeader ? 'FFFFFF' : '000000',
              size: 20,
              font: 'Calibri',
            })],
            spacing: { before: 60, after: 60 },
          }),
        ],
      })
    ),
  });
}

function makeTable(headers, rows, colWidths) {
  const total = 9000;
  const widths = colWidths || headers.map(() => Math.floor(total / headers.length));
  return new Table({
    width: { size: total, type: WidthType.DXA },
    rows: [
      tableRow(headers, true),
      ...rows.map(r => tableRow(r)),
    ],
    columnWidths: widths,
  });
}

function codeBlock(lines) {
  return lines.map(line =>
    new Paragraph({
      children: [new TextRun({ text: line, font: 'Courier New', size: 18, color: '1a1a2e' })],
      spacing: { after: 0 },
      shading: { fill: 'F2F2F2', type: ShadingType.CLEAR },
    })
  );
}

// ── Document sections ──────────────────────────────────────────────────────

function coverPage() {
  return [
    new Paragraph({ spacing: { after: 2000 } }),
    new Paragraph({
      children: [new TextRun({ text: 'TrafficOS', bold: true, size: 72, color: '1F4E79', font: 'Calibri' })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'Integrated Traffic Management System', size: 36, color: '2E74B5', font: 'Calibri' })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'Project Report', size: 30, color: '595959', font: 'Calibri' })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 800 },
    }),
    new Paragraph({
      children: [new TextRun({ text: '─────────────────────────────────────────', size: 22, color: 'BFBFBF', font: 'Calibri' })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'Submitted by', size: 22, color: '595959', font: 'Calibri' })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'Monica R', bold: true, size: 28, color: '1F4E79', font: 'Calibri' })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'B.E. Computer Science Engineering', size: 22, font: 'Calibri', color: '595959' })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'Madras Institute of Technology, Anna University', size: 22, font: 'Calibri', color: '595959' })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'GitHub: github.com/MONICA-R14', size: 22, font: 'Calibri', color: '2E74B5' })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [new TextRun({ text: '2026', size: 24, color: '595959', font: 'Calibri' })],
      alignment: AlignmentType.CENTER,
      spacing: { before: 400 },
    }),
    pageBreak(),
  ];
}

function overview() {
  return [
    h1('1. Project Overview'),
    para('TrafficOS is a full-stack Integrated Traffic Management System built for Tamil Nadu traffic enforcement. It provides a unified platform for Administrators, Traffic Officers, and Citizens to manage challans, vehicle ownership, payments, disputes, and analytics — all through a role-based web application.'),
    para('The system handles the complete lifecycle of a traffic violation: from a field officer issuing a challan with GPS coordinates and photo evidence, through citizen payment and dispute resolution, to administrative analytics and fraud detection.'),
    h2('1.1 Project Goals'),
    bullet('Digitise the end-to-end challan issuance and payment workflow'),
    bullet('Provide real-time analytics and fraud/anomaly detection for administrators'),
    bullet('Enable citizens to claim vehicle ownership via OCR document verification'),
    bullet('Automate late-fee calculation, due-date reminders, and email notifications'),
    bullet('Maintain a complete, tamper-evident audit trail of every state change'),
    h2('1.2 Technology Stack'),
    makeTable(
      ['Layer', 'Technology', 'Version / Notes'],
      [
        ['Frontend', 'React + Vite', '18 / Vite 5'],
        ['Routing', 'React Router', 'v6'],
        ['Charts', 'Recharts', 'Latest'],
        ['Maps', 'Leaflet.js + OpenStreetMap', 'No API key required'],
        ['Backend', 'Node.js + Express.js', '18+'],
        ['Database', 'MySQL', '8.0'],
        ['DB Driver', 'mysql2/promise', 'Connection pool'],
        ['Authentication', 'JWT (jsonwebtoken) + bcryptjs', '24-hour tokens, 10 salt rounds'],
        ['Email', 'Nodemailer (Gmail SMTP)', 'App Password auth'],
        ['PDF Generation', 'PDFKit', 'Payment receipts'],
        ['OCR', 'Tesseract.js', 'Auto-downloads eng.traineddata'],
        ['Task Scheduling', 'node-cron', '8 AM daily reminders'],
        ['File Upload', 'Multer', 'RC documents + evidence photos'],
        ['Canvas', 'node-canvas', 'Test RC image generation'],
      ],
      [2500, 3500, 3000]
    ),
    pageBreak(),
  ];
}

function features() {
  return [
    h1('2. Features'),
    h2('2.1 Admin Features'),
    makeTable(
      ['Feature', 'Description'],
      [
        ['Dashboard', 'Live stats: challan counts, revenue totals, officer summary, charts'],
        ['Challan Management', 'View all challans, filter by status/jurisdiction, mark paid, export'],
        ['Vehicle Registry', 'Full vehicle list, stolen flag toggle, pending ownership claims queue'],
        ['Officer Management', 'Add officers, activate/deactivate, assign jurisdictions'],
        ['Dispute Resolution', 'Accept or reject disputes with admin remark; auto-notifies citizen by email'],
        ['Risk Scoring', 'Weighted 0–100 fraud risk score per officer (anomalies, idle shifts, off-zone challans)'],
        ['Habitual Offenders', 'Top 50 repeat-offender vehicles ranked by offense count'],
        ['Violation Patterns', 'Detects 3+ same-violation type in 30 days per vehicle'],
        ['Jurisdiction Management', 'Create zones, set per-zone fine overrides per violation type'],
        ['Officer Activity Monitor', 'Shift history with anomaly feed (TIME_ANOMALY, LOCATION_ANOMALY)'],
        ['Court Referral Tracking', 'All critical-severity challans flagged for court referral'],
        ['Global Search', 'Searches challans, vehicles, officers, users across all tables'],
        ['Manual Reminder Trigger', 'Run due-date reminder email job on demand'],
      ],
      [3000, 6000]
    ),
    h2('2.2 Officer Features'),
    makeTable(
      ['Feature', 'Description'],
      [
        ['3-Step Challan Wizard', 'Vehicle lookup → GPS location + Leaflet map → Evidence upload + review'],
        ['Vehicle Autocomplete', 'Live plate search with stolen/insurance status alerts'],
        ['GPS Location Picker', 'Leaflet.js map with current position capture'],
        ['Evidence Upload', 'Drag-and-drop photo evidence stored server-side via Multer'],
        ['Repeat Offender Multiplier', 'Auto-calculated fine preview (×1.00 / ×1.25 / ×1.50)'],
        ['Jurisdiction Fine Override', 'Challan uses zone-specific fine amount if configured'],
        ['Challan Cancellation', 'Same-day cancellation within 24-hour window; reason required'],
        ['Shift Management', 'Start/end shifts with beat area; live duration counter'],
        ['Vehicle Lookup', 'Full challan history + ownership status per plate'],
        ['Anomaly Detection', 'Flags TIME_ANOMALY and LOCATION_ANOMALY at issuance time'],
      ],
      [3000, 6000]
    ),
    h2('2.3 Citizen Features'),
    makeTable(
      ['Feature', 'Description'],
      [
        ['Self-Registration', 'Register with driving licence number — no admin required'],
        ['Vehicle Linking', 'Watch-list up to 2 vehicles by plate number'],
        ['Claim — Path A (Chassis Match)', 'Instant ownership via chassis last-4 digit verification'],
        ['Claim — Path B (OCR)', 'RC document upload + Tesseract.js OCR; auto-approved if chassis matches; falls back to admin review if confidence is low'],
        ['Challan History', 'Full breakdown: base fine → multiplier → late fee → total due'],
        ['Pay Fines', 'Mock multi-challan payment with Luhn card number validation'],
        ['PDF Receipt', 'Downloadable payment receipt generated by PDFKit; emailed automatically'],
        ['Dispute Raising', 'Raise a dispute on any unpaid challan with written reason'],
        ['Notifications', 'In-app notification bell for challan, payment, and dispute events'],
        ['Email Alerts', 'Auto-email on: challan issued, payment confirmed, dispute resolved, due-date reminder'],
      ],
      [3000, 6000]
    ),
    h2('2.4 Public Features (No Login)'),
    makeTable(
      ['Feature', 'Description'],
      [
        ['Vehicle Fine Lookup', 'Enter any plate number → see pending challan count + total amount due'],
        ['Privacy-Safe', 'No PII exposed, no owner name, no violation details returned'],
      ],
      [3000, 6000]
    ),
    pageBreak(),
  ];
}

function businessRules() {
  return [
    h1('3. Business Rules'),
    h2('3.1 Late Fee Calculation'),
    para('Late fees are calculated on-the-fly at query time — never stored in the database. Applied on top of the final fine amount (base × multiplier).'),
    makeTable(
      ['Days Overdue', 'Late Fee Penalty'],
      [
        ['Not yet overdue', '+0%'],
        ['1 – 7 days', '+10%'],
        ['8 – 14 days', '+20%'],
        ['15+ days', '+30%'],
      ],
      [4500, 4500]
    ),
    h2('3.2 Repeat Offender Fine Multiplier'),
    para('Previous challans with status "cancelled" are excluded from the offense count.'),
    makeTable(
      ['Offense Count', 'Fine Multiplier'],
      [
        ['First offense', '×1.00 (no change)'],
        ['2nd – 3rd offense', '×1.25'],
        ['4th or more', '×1.50'],
      ],
      [4500, 4500]
    ),
    h2('3.3 Challan Status Transitions'),
    makeTable(
      ['From', 'Event', 'To'],
      [
        ['unpaid', 'Citizen pays fine', 'paid'],
        ['unpaid', 'Citizen raises dispute', 'disputed'],
        ['disputed', 'Admin accepts dispute', 'cancelled'],
        ['disputed', 'Admin rejects dispute', 'unpaid'],
        ['unpaid', 'Officer cancels (within 24 hrs)', 'cancelled'],
      ],
      [2500, 3500, 3000]
    ),
    h2('3.4 Severity → Due Date & Court Referral'),
    makeTable(
      ['Severity', 'Due Date from Challan Date', 'Court Referred'],
      [
        ['minor', '+7 days', 'No'],
        ['major', '+14 days', 'No'],
        ['critical', '+3 days', 'Yes (auto-flagged)'],
      ],
      [2500, 3500, 3000]
    ),
    h2('3.5 OCR Vehicle Claim Flow'),
    bullet('Citizen uploads RC document image (JPG or PNG)'),
    bullet('Tesseract.js runs OCR, extracts text from the image'),
    bullet('Regex scans for a 17-character alphanumeric chassis pattern'),
    bullet('If extracted chassis matches DB chassis (exact OR last-8-char partial) → auto-approved instantly'),
    bullet('If OCR fails or chassis does not match → claim sent to admin review queue'),
    h2('3.6 Anomaly Detection'),
    para('Anomalies are flagged at challan creation time and stored in challans.anomaly_flags:'),
    bullet('TIME_ANOMALY — challan created before the officer\'s shift start time'),
    bullet('LOCATION_ANOMALY — challan location text does not contain the officer\'s beat area'),
    pageBreak(),
  ];
}

function schemaSection() {
  const tables = [
    {
      name: 'users',
      description: 'All system users: admins, officers, and citizens. Stores hashed passwords, role, and optional badge/licence numbers.',
      pk: 'user_id',
      fk: [{ col: 'jurisdiction_id', ref: 'jurisdictions(jurisdiction_id)' }],
      columns: [
        ['user_id', 'INT', 'PK, AUTO_INCREMENT'],
        ['email', 'VARCHAR(100)', 'UNIQUE NOT NULL'],
        ['password_hash', 'VARCHAR(255)', 'bcrypt, NOT NULL'],
        ['role', "ENUM('admin','officer','user')", 'NOT NULL'],
        ['name', 'VARCHAR(100)', 'NOT NULL'],
        ['phone', 'VARCHAR(15)', 'Optional'],
        ['license_number', 'VARCHAR(50)', 'Citizens only'],
        ['badge_number', 'VARCHAR(50)', 'Officers only'],
        ['jurisdiction_id', 'INT', 'FK → jurisdictions'],
        ['beat_area', 'VARCHAR(100)', 'Officer default beat area'],
        ['is_active', 'TINYINT(1)', 'Default 1'],
        ['created_at', 'TIMESTAMP', 'Auto'],
      ],
    },
    {
      name: 'jurisdictions',
      description: 'Geographic zones. Each officer and vehicle can belong to one jurisdiction. Fine overrides are set per zone.',
      pk: 'jurisdiction_id',
      fk: [],
      columns: [
        ['jurisdiction_id', 'INT', 'PK, AUTO_INCREMENT'],
        ['name', 'VARCHAR(100)', 'UNIQUE NOT NULL'],
        ['city', 'VARCHAR(50)', ''],
        ['state', 'VARCHAR(50)', ''],
        ['created_at', 'TIMESTAMP', 'Auto'],
      ],
    },
    {
      name: 'violations',
      description: 'Violation catalog. Each violation has a severity level that controls due date and court referral.',
      pk: 'violation_id',
      fk: [{ col: 'jurisdiction_id', ref: 'jurisdictions(jurisdiction_id)' }],
      columns: [
        ['violation_id', 'INT', 'PK, AUTO_INCREMENT'],
        ['violation_code', 'VARCHAR(20)', 'UNIQUE (e.g. MV-001)'],
        ['violation_name', 'VARCHAR(100)', 'NOT NULL'],
        ['base_fine', 'DECIMAL(10,2)', 'Default fine amount'],
        ['severity', "ENUM('minor','major','critical')", 'Controls due date'],
        ['jurisdiction_id', 'INT', 'FK → jurisdictions (optional)'],
        ['is_active', 'TINYINT(1)', 'Soft delete flag'],
      ],
    },
    {
      name: 'jurisdiction_violation_fines',
      description: 'Many-to-many fine override table. When a challan is issued in a jurisdiction that has a custom fine for that violation, this override is used.',
      pk: 'id',
      fk: [
        { col: 'jurisdiction_id', ref: 'jurisdictions(jurisdiction_id)' },
        { col: 'violation_id', ref: 'violations(violation_id)' },
      ],
      columns: [
        ['id', 'INT', 'PK, AUTO_INCREMENT'],
        ['jurisdiction_id', 'INT', 'FK → jurisdictions'],
        ['violation_id', 'INT', 'FK → violations'],
        ['base_fine', 'DECIMAL(10,2)', 'Override fine amount'],
      ],
    },
    {
      name: 'vehicles',
      description: 'Created automatically on first challan issuance. Tracks ownership status from unregistered through to claimed or stolen.',
      pk: 'vehicle_id',
      fk: [
        { col: 'owner_user_id', ref: 'users(user_id)' },
        { col: 'jurisdiction_id', ref: 'jurisdictions(jurisdiction_id)' },
      ],
      columns: [
        ['vehicle_id', 'INT', 'PK, AUTO_INCREMENT'],
        ['vehicle_number', 'VARCHAR(20)', 'UNIQUE NOT NULL'],
        ['vehicle_type', "ENUM('2-wheeler','4-wheeler','commercial')", 'NOT NULL'],
        ['status', "ENUM('unregistered','pending_claim','claimed','stolen')", 'Default: unregistered'],
        ['owner_user_id', 'INT', 'FK → users (set on claim approval)'],
        ['chassis_number', 'VARCHAR(50)', 'Used for OCR chassis verification'],
        ['jurisdiction_id', 'INT', 'FK → jurisdictions'],
        ['created_at', 'TIMESTAMP', 'Auto'],
      ],
    },
    {
      name: 'officer_shifts',
      description: 'Records each officer shift. Challans reference the active shift at issuance time. Used for anomaly detection and risk scoring.',
      pk: 'shift_id',
      fk: [
        { col: 'officer_id', ref: 'users(user_id)' },
        { col: 'jurisdiction_id', ref: 'jurisdictions(jurisdiction_id)' },
      ],
      columns: [
        ['shift_id', 'INT', 'PK, AUTO_INCREMENT'],
        ['officer_id', 'INT', 'FK → users'],
        ['shift_start', 'DATETIME', 'NOT NULL'],
        ['shift_end', 'DATETIME', 'NULL while shift is active'],
        ['beat_area', 'VARCHAR(100)', 'Patrol zone text'],
        ['jurisdiction_id', 'INT', 'FK → jurisdictions'],
        ['status', "ENUM('active','completed')", 'Default: active'],
        ['created_at', 'TIMESTAMP', 'Auto'],
      ],
    },
    {
      name: 'challans',
      description: 'Core enforcement table. Links vehicle, officer, violation, and shift. Stores anomaly flags, fine multiplier, court referral flag, and cancellation metadata.',
      pk: 'challan_id',
      fk: [
        { col: 'vehicle_id', ref: 'vehicles(vehicle_id)' },
        { col: 'violation_id', ref: 'violations(violation_id)' },
        { col: 'officer_id', ref: 'users(user_id)' },
        { col: 'shift_id', ref: 'officer_shifts(shift_id)' },
        { col: 'cancelled_by', ref: 'users(user_id)' },
      ],
      columns: [
        ['challan_id', 'INT', 'PK, AUTO_INCREMENT'],
        ['vehicle_id', 'INT', 'FK → vehicles'],
        ['violation_id', 'INT', 'FK → violations'],
        ['officer_id', 'INT', 'FK → users'],
        ['shift_id', 'INT', 'FK → officer_shifts'],
        ['location', 'VARCHAR(200)', 'Text description of location'],
        ['challan_date', 'DATETIME', 'Default CURRENT_TIMESTAMP'],
        ['due_date', 'DATETIME', 'Computed from severity'],
        ['base_fine', 'DECIMAL(10,2)', 'Final fine after multiplier'],
        ['fine_multiplier', 'DECIMAL(3,2)', 'Repeat offender multiplier'],
        ['repeat_offense_count', 'INT', 'Count at time of issuance'],
        ['base_violation_fine', 'DECIMAL(10,2)', 'Fine before multiplier'],
        ['fine_amount', 'DECIMAL(10,2)', 'Alias for base_fine'],
        ['status', "ENUM('unpaid','paid','disputed','cancelled')", 'Default: unpaid'],
        ['court_referred', 'TINYINT(1)', '1 for critical violations'],
        ['anomaly_flags', 'VARCHAR(255)', 'Comma-separated: TIME_ANOMALY, LOCATION_ANOMALY'],
        ['notes', 'TEXT', 'Officer notes'],
        ['cancelled_reason', 'TEXT', 'Reason for cancellation'],
        ['cancelled_by', 'INT', 'FK → users'],
        ['cancelled_at', 'DATETIME', ''],
        ['challan_pdf_url', 'VARCHAR(255)', 'Future use'],
        ['created_at', 'TIMESTAMP', 'Auto'],
      ],
    },
    {
      name: 'payments',
      description: 'Payment records. One payment per challan. transaction_ref is unique. Receipt PDF path stored after generation.',
      pk: 'payment_id',
      fk: [{ col: 'challan_id', ref: 'challans(challan_id)' }],
      columns: [
        ['payment_id', 'INT', 'PK, AUTO_INCREMENT'],
        ['challan_id', 'INT', 'FK → challans'],
        ['amount_paid', 'DECIMAL(10,2)', 'Total paid including late fee'],
        ['payment_mode', "ENUM('online','cash','card')", 'NOT NULL'],
        ['transaction_ref', 'VARCHAR(100)', 'UNIQUE — mock transaction ID'],
        ['receipt_pdf_url', 'VARCHAR(255)', 'Server path to PDF receipt'],
        ['payment_date', 'DATETIME', 'Default CURRENT_TIMESTAMP'],
      ],
    },
    {
      name: 'disputes',
      description: 'One dispute allowed per challan (UNIQUE KEY on challan_id enforced at DB level). Tracks reason, admin remark, and resolution.',
      pk: 'dispute_id',
      fk: [
        { col: 'challan_id', ref: 'challans(challan_id)' },
        { col: 'user_id', ref: 'users(user_id)' },
        { col: 'resolved_by', ref: 'users(user_id)' },
      ],
      columns: [
        ['dispute_id', 'INT', 'PK, AUTO_INCREMENT'],
        ['challan_id', 'INT', 'FK → challans, UNIQUE'],
        ['user_id', 'INT', 'FK → users (citizen who raised it)'],
        ['reason', 'TEXT', 'NOT NULL'],
        ['status', "ENUM('pending','accepted','rejected')", 'Default: pending'],
        ['admin_remark', 'TEXT', 'Resolution note from admin'],
        ['resolved_by', 'INT', 'FK → users (admin)'],
        ['resolved_at', 'TIMESTAMP', 'NULL until resolved'],
        ['created_at', 'TIMESTAMP', 'Auto'],
      ],
    },
    {
      name: 'user_vehicles',
      description: 'Junction table: links users to vehicles they are watching or own. Source of truth for My Vehicles page. Max 2 per user enforced in application layer.',
      pk: 'link_id',
      fk: [
        { col: 'user_id', ref: 'users(user_id)' },
        { col: 'vehicle_id', ref: 'vehicles(vehicle_id)' },
      ],
      columns: [
        ['link_id', 'INT', 'PK, AUTO_INCREMENT'],
        ['user_id', 'INT', 'FK → users'],
        ['vehicle_id', 'INT', 'FK → vehicles'],
        ['linked_at', 'TIMESTAMP', 'Auto'],
      ],
    },
    {
      name: 'vehicle_claims',
      description: 'Ownership claim requests. Stores OCR result, confidence score, chassis match status, and auto_approved flag. Reviewed by admin if OCR fails or chassis does not match.',
      pk: 'id',
      fk: [
        { col: 'vehicle_id', ref: 'vehicles(vehicle_id)' },
        { col: 'user_id', ref: 'users(user_id)' },
        { col: 'reviewed_by', ref: 'users(user_id)' },
      ],
      columns: [
        ['id', 'INT', 'PK, AUTO_INCREMENT'],
        ['vehicle_id', 'INT', 'FK → vehicles'],
        ['user_id', 'INT', 'FK → users (claimant)'],
        ['claim_type', "ENUM('match','new')", 'match = chassis last-4; new = RC upload'],
        ['chassis_last4', 'VARCHAR(4)', 'For match-type claims'],
        ['rc_document_path', 'VARCHAR(255)', 'Uploaded RC file path'],
        ['status', "ENUM('pending','approved','rejected')", 'Default: pending'],
        ['admin_remark', 'TEXT', 'Resolution note'],
        ['reviewed_by', 'INT', 'FK → users (admin)'],
        ['reviewed_at', 'TIMESTAMP', 'NULL until reviewed'],
        ['ocr_extracted_chassis', 'VARCHAR(20)', 'Chassis found by Tesseract'],
        ['ocr_confidence', 'DECIMAL(5,2)', 'Tesseract confidence score 0–100'],
        ['ocr_raw_text', 'TEXT', 'First 500 chars of OCR output'],
        ['ocr_status', "ENUM('success','partial','failed')", ''],
        ['auto_approved', 'TINYINT(1)', '1 if OCR chassis matched and auto-approved'],
        ['created_at', 'TIMESTAMP', 'NOT NULL, Auto'],
      ],
    },
    {
      name: 'notifications',
      description: 'Per-user in-app notifications. Displayed in the notification bell. Marked read in bulk.',
      pk: 'notif_id',
      fk: [{ col: 'user_id', ref: 'users(user_id)' }],
      columns: [
        ['notif_id', 'INT', 'PK, AUTO_INCREMENT'],
        ['user_id', 'INT', 'FK → users'],
        ['type', "ENUM('payment','dispute','challan','system')", 'Default: system'],
        ['message', 'VARCHAR(255)', 'NOT NULL'],
        ['is_read', 'TINYINT(1)', 'Default 0'],
        ['created_at', 'TIMESTAMP', 'Auto'],
      ],
    },
    {
      name: 'audit_logs',
      description: 'Immutable audit trail. Every state-changing action logged: user ID, action name, table name, record ID, and optional JSON before/after values.',
      pk: 'log_id',
      fk: [{ col: 'user_id', ref: 'users(user_id)' }],
      columns: [
        ['log_id', 'INT', 'PK, AUTO_INCREMENT'],
        ['user_id', 'INT', 'FK → users (actor)'],
        ['action', 'VARCHAR(100)', 'e.g. CHALLAN_ISSUED, PAYMENT_MADE'],
        ['table_name', 'VARCHAR(50)', 'Target table name'],
        ['record_id', 'INT', 'PK of the affected row'],
        ['old_value', 'JSON', 'State before change'],
        ['new_value', 'JSON', 'State after change'],
        ['created_at', 'TIMESTAMP', 'Auto'],
      ],
    },
    {
      name: 'anomaly_logs',
      description: 'Additional table (discovered in DB) for storing officer anomaly events with FK back to challans and users.',
      pk: 'id (implied)',
      fk: [
        { col: 'challan_id', ref: 'challans(challan_id)' },
        { col: 'officer_id', ref: 'users(user_id)' },
        { col: 'resolved_by', ref: 'users(user_id)' },
      ],
      columns: [
        ['challan_id', 'INT', 'FK → challans'],
        ['officer_id', 'INT', 'FK → users'],
        ['resolved_by', 'INT', 'FK → users'],
      ],
    },
    {
      name: 'challan_evidence',
      description: 'Stores photo evidence files attached to challans.',
      pk: 'id (implied)',
      fk: [{ col: 'challan_id', ref: 'challans(challan_id)' }],
      columns: [
        ['challan_id', 'INT', 'FK → challans'],
      ],
    },
    {
      name: 'challan_violations',
      description: 'Junction table linking challans to violations (supports multiple violations per challan).',
      pk: 'id (implied)',
      fk: [
        { col: 'challan_id', ref: 'challans(challan_id)' },
        { col: 'violation_id', ref: 'violations(violation_id)' },
      ],
      columns: [
        ['challan_id', 'INT', 'FK → challans'],
        ['violation_id', 'INT', 'FK → violations'],
      ],
    },
  ];

  const result = [h1('4. Database Schema')];

  result.push(h2('4.1 Entity-Relationship Overview'));
  result.push(para('The database contains 16 tables. The central entity is challans, which links vehicles, violations, users (officers), and officer_shifts. All state changes are mirrored in audit_logs. Vehicle ownership flows through vehicle_claims into user_vehicles.'));

  result.push(h2('4.2 ER Diagram (Text Representation)'));
  result.push(...codeBlock([
    '  jurisdictions',
    '      │',
    '      ├─── users (jurisdiction_id)',
    '      │       │',
    '      │       ├─── challans (officer_id)',
    '      │       ├─── challans (cancelled_by)',
    '      │       ├─── officer_shifts (officer_id)',
    '      │       ├─── disputes (user_id, resolved_by)',
    '      │       ├─── vehicle_claims (user_id, reviewed_by)',
    '      │       ├─── user_vehicles (user_id)',
    '      │       ├─── notifications (user_id)',
    '      │       └─── audit_logs (user_id)',
    '      │',
    '      ├─── violations (jurisdiction_id)',
    '      │       │',
    '      │       ├─── challans (violation_id)',
    '      │       ├─── challan_violations (violation_id)',
    '      │       └─── jurisdiction_violation_fines (violation_id)',
    '      │',
    '      └─── vehicles (jurisdiction_id)',
    '              │',
    '              ├─── challans (vehicle_id)',
    '              ├─── user_vehicles (vehicle_id)',
    '              └─── vehicle_claims (vehicle_id)',
    '',
    '  officer_shifts ─── challans (shift_id)',
    '  challans ─── payments (challan_id)',
    '  challans ─── disputes (challan_id)',
    '  challans ─── challan_evidence (challan_id)',
    '  challans ─── challan_violations (challan_id)',
    '  challans ─── anomaly_logs (challan_id)',
  ]));
  result.push(new Paragraph({ spacing: { after: 200 } }));

  result.push(h2('4.3 Table Definitions'));

  for (const t of tables) {
    result.push(h3('Table: ' + t.name));
    result.push(para(t.description));

    result.push(new Paragraph({
      children: [
        bold('Primary Key: '),
        new TextRun({ text: t.pk, size: 22, font: 'Courier New', color: '1F4E79' }),
      ],
      spacing: { after: 80 },
    }));

    if (t.fk.length > 0) {
      result.push(new Paragraph({
        children: [bold('Foreign Keys: '), new TextRun({ text: t.fk.map(f => `${f.col} → ${f.ref}`).join('  |  '), size: 20, font: 'Courier New', color: '833C11' })],
        spacing: { after: 120 },
      }));
    }

    result.push(makeTable(
      ['Column', 'Data Type', 'Notes'],
      t.columns,
      [2400, 3200, 3400]
    ));
    result.push(new Paragraph({ spacing: { after: 240 } }));
  }

  result.push(pageBreak());
  return result;
}

function fkSummary() {
  return [
    h1('5. Foreign Key Relationships (Complete List)'),
    para('30 foreign key constraints across 16 tables, derived from INFORMATION_SCHEMA.KEY_COLUMN_USAGE:'),
    makeTable(
      ['Table', 'Column', 'References'],
      [
        ['anomaly_logs', 'challan_id', 'challans(challan_id)'],
        ['anomaly_logs', 'officer_id', 'users(user_id)'],
        ['anomaly_logs', 'resolved_by', 'users(user_id)'],
        ['audit_logs', 'user_id', 'users(user_id)'],
        ['challan_evidence', 'challan_id', 'challans(challan_id)'],
        ['challan_violations', 'challan_id', 'challans(challan_id)'],
        ['challan_violations', 'violation_id', 'violations(violation_id)'],
        ['challans', 'vehicle_id', 'vehicles(vehicle_id)'],
        ['challans', 'violation_id', 'violations(violation_id)'],
        ['challans', 'officer_id', 'users(user_id)'],
        ['challans', 'shift_id', 'officer_shifts(shift_id)'],
        ['challans', 'cancelled_by', 'users(user_id)'],
        ['disputes', 'resolved_by', 'users(user_id)'],
        ['disputes', 'challan_id', 'challans(challan_id)'],
        ['disputes', 'user_id', 'users(user_id)'],
        ['jurisdiction_violation_fines', 'jurisdiction_id', 'jurisdictions(jurisdiction_id)'],
        ['jurisdiction_violation_fines', 'violation_id', 'violations(violation_id)'],
        ['notifications', 'user_id', 'users(user_id)'],
        ['officer_shifts', 'officer_id', 'users(user_id)'],
        ['officer_shifts', 'jurisdiction_id', 'jurisdictions(jurisdiction_id)'],
        ['payments', 'challan_id', 'challans(challan_id)'],
        ['user_vehicles', 'user_id', 'users(user_id)'],
        ['user_vehicles', 'vehicle_id', 'vehicles(vehicle_id)'],
        ['users', 'jurisdiction_id', 'jurisdictions(jurisdiction_id)'],
        ['vehicle_claims', 'reviewed_by', 'users(user_id)'],
        ['vehicle_claims', 'user_id', 'users(user_id)'],
        ['vehicle_claims', 'vehicle_id', 'vehicles(vehicle_id)'],
        ['vehicles', 'owner_user_id', 'users(user_id)'],
        ['vehicles', 'jurisdiction_id', 'jurisdictions(jurisdiction_id)'],
        ['violations', 'jurisdiction_id', 'jurisdictions(jurisdiction_id)'],
      ],
      [2800, 2400, 3800]
    ),
    pageBreak(),
  ];
}

function apiSection() {
  return [
    h1('6. API Endpoints'),
    h2('6.1 Authentication (Public)'),
    makeTable(
      ['Method', 'Path', 'Description'],
      [
        ['POST', '/auth/register', 'Citizen self-registration'],
        ['POST', '/auth/login', 'Login for all roles — returns JWT'],
      ],
      [1000, 3000, 5000]
    ),
    h2('6.2 Admin Endpoints (/api/admin/)'),
    makeTable(
      ['Method', 'Path', 'Description'],
      [
        ['GET', '/api/admin/dashboard', 'Stats: challan counts, revenue, officer summary'],
        ['GET', '/api/admin/challans', 'All challans with filters'],
        ['PUT', '/api/admin/challans/:id/paid', 'Mark challan paid manually'],
        ['GET', '/api/admin/vehicles', 'Full vehicle registry'],
        ['PUT', '/api/admin/vehicles/:id/status', 'Update vehicle status'],
        ['GET/POST', '/api/admin/officers', 'List or create officers'],
        ['PUT', '/api/admin/officers/:id/status', 'Activate or deactivate officer'],
        ['PUT', '/api/admin/officers/:id/jurisdiction', 'Assign officer to jurisdiction'],
        ['GET', '/api/admin/disputes', 'Pending disputes queue'],
        ['PUT', '/api/admin/disputes/:id', 'Resolve dispute (accept/reject)'],
        ['GET', '/api/admin/disputes/resolved', 'Resolved disputes history'],
        ['GET', '/api/admin/vehicle-claims', 'Pending ownership claims'],
        ['PUT', '/api/admin/vehicle-claims/:id', 'Approve or reject claim'],
        ['GET/POST', '/api/admin/jurisdictions', 'List or create jurisdictions'],
        ['PUT', '/api/admin/jurisdictions/:id/fines', 'Set per-zone fine override'],
        ['GET/POST/PUT', '/api/admin/violations', 'Manage violation catalog'],
        ['GET', '/api/admin/analytics/officers', 'Officer risk scores'],
        ['GET', '/api/admin/analytics/habitual-offenders', 'Top 50 repeat-offender vehicles'],
        ['GET', '/api/admin/analytics/patterns', 'Violation pattern detection'],
        ['GET', '/api/admin/shifts', 'All shifts with filters'],
        ['GET', '/api/admin/anomalies', 'Challans with anomaly flags'],
        ['GET', '/api/admin/court-referrals', 'Critical-severity challans'],
        ['POST', '/api/admin/reminders/run-now', 'Manually trigger reminder emails'],
      ],
      [1200, 3500, 4300]
    ),
    h2('6.3 Officer Endpoints (/api/officer/)'),
    makeTable(
      ['Method', 'Path', 'Description'],
      [
        ['POST', '/api/officer/challans', 'Issue challan (auto-creates shift if none active)'],
        ['GET', '/api/officer/challans', 'Officer\'s own challan history'],
        ['PUT', '/api/officer/challans/:id/cancel', 'Cancel challan within 24-hr window'],
        ['GET', '/api/officer/violations', 'Available violation list'],
        ['GET', '/api/officer/vehicle/:number', 'Vehicle detail + challan history'],
        ['GET/POST', '/api/officer/shifts/start', 'Current shift or start new shift'],
        ['PUT', '/api/officer/shifts/end', 'End active shift'],
        ['GET', '/api/officer/shifts', 'Own shift history'],
        ['GET', '/api/officer/profile', 'Officer profile (badge, jurisdiction)'],
      ],
      [1200, 3500, 4300]
    ),
    h2('6.4 User Endpoints (/api/user/)'),
    makeTable(
      ['Method', 'Path', 'Description'],
      [
        ['GET', '/api/user/challans', 'Own challans with late fee calculation'],
        ['GET/POST/DELETE', '/api/user/vehicles', 'Manage linked vehicles'],
        ['POST', '/api/user/vehicle-claims/match', 'Claim by chassis last-4 digits'],
        ['POST', '/api/user/vehicle-claims/new', 'Claim with RC document + OCR'],
        ['POST', '/api/user/challans/:id/pay', 'Pay a challan'],
        ['GET', '/api/user/payments', 'Payment history'],
        ['GET', '/api/user/payments/:id/receipt', 'Download PDF receipt'],
        ['POST', '/api/user/disputes', 'Raise a dispute'],
        ['GET', '/api/user/disputes', 'Own disputes with status'],
        ['GET', '/api/user/notifications', 'In-app notifications'],
        ['PUT', '/api/user/notifications/read', 'Mark all notifications read'],
      ],
      [1200, 3500, 4300]
    ),
    h2('6.5 Public Endpoints (No Auth)'),
    makeTable(
      ['Method', 'Path', 'Description'],
      [
        ['GET', '/api/public/search?plate=XX', 'Vehicle fine lookup — count + total only, no PII'],
        ['GET', '/api/search?q=term', 'Global search across all tables (auth required)'],
      ],
      [1200, 3500, 4300]
    ),
    pageBreak(),
  ];
}

function securitySection() {
  return [
    h1('7. Security'),
    makeTable(
      ['Measure', 'Implementation'],
      [
        ['Authentication', 'JWT tokens with 24-hour expiry, signed with JWT_SECRET'],
        ['Password Storage', 'bcryptjs with 10 salt rounds — plaintext passwords never stored'],
        ['Authorisation', 'requireRole() middleware on every protected route — verified server-side'],
        ['SQL Injection', 'All queries use parameterised statements via pool.execute(sql, [params])'],
        ['Secrets Management', '.env is git-ignored; .env.example provided with placeholder values'],
        ['Audit Trail', 'Every state-changing action logged to audit_logs with user ID + timestamp'],
        ['Data Integrity', 'Challans are never deleted — status transitions only (unpaid → paid etc.)'],
        ['One Dispute Per Challan', 'UNIQUE KEY on disputes.challan_id enforced at database level'],
        ['File Uploads', 'Multer restricts file types; files stored outside web root in /uploads'],
        ['Email Failures', 'Email sending is always in try/catch — never blocks payment or challan creation'],
        ['TLS for SMTP', 'tls: { rejectUnauthorized: false } required for Gmail SMTP on Windows'],
      ],
      [3000, 6000]
    ),
    pageBreak(),
  ];
}

function demoSection() {
  return [
    h1('8. Demo Credentials & Test Data'),
    h2('8.1 Login Credentials'),
    para('The login form accepts email, name, badge number, or licence number — any unique identifier.'),
    makeTable(
      ['Role', 'Identifier', 'Password'],
      [
        ['Admin', 'admin@traffic.gov  or  ADMIN-001', 'admin123'],
        ['Officer', 'officer1@traffic.gov  or  TNP-5753', 'officer123'],
        ['Citizen', 'testuser@gmail.com  or  TN123456', 'test123'],
      ],
      [1500, 4500, 3000]
    ),
    h2('8.2 OCR Test RC Documents'),
    para('Three test RC images are generated by backend/scripts/generate_test_rcs.js. To test OCR auto-approval, register a NEW plate (not in the DB) and upload the matching RC image:'),
    makeTable(
      ['RC Image File', 'Chassis Number to Enter', 'Test Plate (use any new plate)'],
      [
        ['rc_TN33AB1122.png', 'MBLFA8BAXND123456', 'e.g. TN99XX0001'],
        ['rc_TN05MK7788.png', 'MA3FJEB1S00567890', 'e.g. TN99XX0002'],
        ['rc_TN22CD5599.png', 'ME4JF503NM8234567', 'e.g. TN99XX0003'],
      ],
      [3000, 3000, 3000]
    ),
    pageBreak(),
  ];
}

function limitations() {
  return [
    h1('9. Scope Limitations'),
    makeTable(
      ['Limitation', 'Reason'],
      [
        ['Mock payment only (no real gateway)', 'Real payment processing requires PCI-DSS compliance and a merchant account'],
        ['GPS location is officer-reported text', 'Verified GPS requires a mobile app with device location API'],
        ['OCR accuracy ~85–93% on clear images', 'Degrades on photographed or skewed documents; production would use server-side OCR with pre-processing'],
        ['No SMS notifications', 'Requires a telecom provider account such as Twilio or AWS SNS'],
        ['No RTO/VAHAN database integration', 'Government API access requires official approval'],
        ['No real vehicle ownership verification', 'Same as VAHAN — requires Ministry of Road Transport API'],
        ['Single-server deployment', 'No load balancing, clustering, or Redis session store'],
      ],
      [3500, 5500]
    ),
    h2('9.1 Future Enhancements'),
    makeTable(
      ['Enhancement', 'Description'],
      [
        ['Real Payment Gateway', 'Razorpay or Stripe integration with webhook callbacks for payment confirmation'],
        ['SMS Notifications', 'Twilio integration for challan issuance and due-date reminder SMS'],
        ['Mobile App', 'React Native app for citizens (real GPS) and officers (field use)'],
        ['RTO/VAHAN Integration', 'Official government API for vehicle and ownership data verification'],
        ['ML Risk Scoring', 'Trained model to replace the weighted formula for officer fraud detection'],
        ['Real-time Updates', 'WebSocket or Server-Sent Events for live challan and notification push'],
        ['ANPR Integration', 'Automatic Number Plate Recognition from traffic camera feeds'],
        ['Court Case Management', 'Track hearing dates and outcomes for court-referred challans'],
      ],
      [3000, 6000]
    ),
    pageBreak(),
  ];
}

function fileDescriptions() {
  function fileEntry(filePath, description) {
    return [
      new Paragraph({
        children: [new TextRun({ text: filePath, font: 'Courier New', bold: true, size: 20, color: '1F4E79' })],
        spacing: { before: 160, after: 40 },
      }),
      new Paragraph({
        children: [new TextRun({ text: description, size: 21, font: 'Calibri', color: '2D2D2D' })],
        spacing: { after: 100 },
        indent: { left: 360 },
      }),
    ];
  }

  return [
    h1('11. File-by-File Reference'),
    para('Every source file in the project — what it does and why it exists. Use this section to explain any file confidently in an interview.'),

    // ── BACKEND ──────────────────────────────────────────────────────────────
    h2('11.1 Backend Root'),
    ...fileEntry('backend/index.js',
      'Express app entry point. Registers all middleware (CORS, JSON parsing, static file serving for /uploads), mounts every route group at their URL prefixes, registers the node-cron job for daily reminders, and starts the HTTP server on port 5000.'),
    ...fileEntry('backend/seed.js',
      'One-time script that populates the database with realistic demo data — officers, citizens, vehicles, violations, challans, payments, and shifts. Run once with "node seed.js"; should never run in production.'),

    h2('11.2 config/'),
    ...fileEntry('backend/config/db.js',
      'Creates and exports a single mysql2/promise connection pool using credentials from .env. Every model imports this pool and calls pool.execute() — no model opens its own connection.'),

    h2('11.3 middleware/'),
    ...fileEntry('backend/middleware/auth.js',
      'Contains two middleware functions: verifyToken (decodes the JWT from the Authorization header and attaches the payload as req.user) and requireRole(role) (rejects the request with 403 if the token\'s role does not match). Every protected route uses both in sequence.'),
    ...fileEntry('backend/middleware/audit.js',
      'Exports logAudit(), a fire-and-forget function that inserts a row into audit_logs without awaiting the result or throwing errors. Also exports an audit() Express middleware variant. Called after every state-changing action so nothing in the system goes untracked.'),
    ...fileEntry('backend/middleware/upload.js',
      'Configures a Multer instance for RC document uploads. Files are saved to uploads/rc-documents/, named with the user ID and timestamp, restricted to PDF/JPG/PNG with a 5 MB size limit. Used in the vehicle claim routes.'),

    h2('11.4 models/'),
    ...fileEntry('backend/models/adminModel.js',
      'All SQL queries that only admins need: fetching full challan lists with filters, getting the vehicle registry, listing officers, marking challans paid, toggling vehicle/officer status, jurisdiction CRUD, and per-zone fine overrides. Returns raw rows — no business logic.'),
    ...fileEntry('backend/models/analyticsModel.js',
      'Heavy aggregation queries for the analytics dashboard: officer risk score calculations (weighted formula over anomalies, idle shifts, and off-zone challans), habitual offender rankings, violation pattern detection, and revenue summaries.'),
    ...fileEntry('backend/models/disputeModel.js',
      'Queries for the full dispute lifecycle: creating a dispute, fetching pending/resolved lists, resolving a dispute, and getDisputeWithDetails() which JOINs challans + violations + users to return everything an email needs in one query.'),
    ...fileEntry('backend/models/notificationModel.js',
      'Three functions: createNotification() inserts a new in-app notification, getNotifications() fetches them newest-first for a user, and markAllRead() bulk-updates is_read = 1. Called after every major event (challan issued, payment made, dispute resolved).'),
    ...fileEntry('backend/models/officerModel.js',
      'Queries for officer-specific operations: fetching the officer\'s own challan history, shift management (start/end/current), vehicle lookup by plate with full challan history, anomaly log retrieval, and getOwnerInfo() which returns the vehicle owner\'s email and name for email notifications.'),
    ...fileEntry('backend/models/publicModel.js',
      'Only two functions: look up a vehicle by plate number, and get its pending challans (count + total). Used by the public lookup endpoint — no user authentication required and no PII returned.'),
    ...fileEntry('backend/models/searchModel.js',
      'Four parallel search functions — searchVehicles, searchChallans, searchOfficers, searchUsers — each running a LIKE query against relevant columns. The controller calls all four and merges results. Sensitive fields like licence numbers are masked before returning.'),
    ...fileEntry('backend/models/userModel.js',
      'Queries for citizen-facing operations: fetching the user\'s own challans with late-fee fields, payment recording, fetching payment history with receipt paths, and finding a user by any unique identifier (email, name, badge, or licence number) — used at login.'),
    ...fileEntry('backend/models/userVehicleModel.js',
      'Manages the user_vehicles junction table: linking/unlinking a vehicle to a user account, fetching the user\'s linked vehicles list, and getUserInfo() which returns email + name for a given user ID (used when sending claim approval emails).'),
    ...fileEntry('backend/models/vehicleClaimModel.js',
      'All queries for the vehicle ownership claim flow: creating a claim record, updating it with OCR results (updateClaimOcr), fetching pending/resolved claims for admin review, getClaimWithDetails() for email data, setVehicleClaimed() which updates the vehicle\'s owner_user_id and status, and setVehicleUnregistered() for rejections.'),

    h2('11.5 controllers/'),
    ...fileEntry('backend/controllers/authController.js',
      'Handles /auth/login and /auth/register. Login accepts email, name, badge number, or licence number — whatever unique identifier the user provides — verifies the bcrypt hash, and returns a signed JWT. Register creates a new citizen user and returns a token immediately.'),
    ...fileEntry('backend/controllers/adminController.js',
      'The largest controller — handles all admin HTTP requests. Orchestrates dashboard stats, challan management, vehicle registry, officer management, jurisdiction and fine overrides, and the manual reminder trigger. Each handler calls the relevant model function, calls logAudit, and returns via sendResponse.'),
    ...fileEntry('backend/controllers/analyticsController.js',
      'Handles the four analytics endpoints: officer risk scores, habitual offenders, violation patterns, and revenue/fine summary. Kept separate from adminController because these are read-only, compute-heavy queries that call analyticsModel.'),
    ...fileEntry('backend/controllers/officerController.js',
      'Handles all officer actions: issuing a challan (calculates repeat offender count, applies fine multiplier, detects anomalies, sends email to vehicle owner), cancelling a challan (24-hour window check), shift start/end, and vehicle lookup. The most complex controller because challan creation touches 5+ tables.'),
    ...fileEntry('backend/controllers/disputeController.js',
      'Handles raising a dispute (citizen) and resolving it (admin). On resolution it updates the challan status, calls logAudit, and sends a conditional green/red email to the citizen based on whether the dispute was accepted or rejected.'),
    ...fileEntry('backend/controllers/userController.js',
      'Handles citizen-side actions: fetching challans with on-the-fly late fee calculation, paying a challan (generates a PDF receipt via PDFKit, sends a payment confirmation email, creates a notification), fetching payment history, and managing in-app notifications.'),
    ...fileEntry('backend/controllers/vehicleClaimController.js',
      'Handles both claim paths. claimByMatch verifies chassis last-4 and immediately sets the vehicle as claimed. claimNew saves the RC document, runs Tesseract.js OCR, compares the extracted chassis against the DB value using chassisMatches, and either auto-approves or queues for admin review — all without ever blocking on OCR failure.'),
    ...fileEntry('backend/controllers/publicController.js',
      'Single endpoint: looks up a vehicle by plate and returns pending challan count + total amount due. No authentication required. Deliberately returns no PII — just the numbers.'),
    ...fileEntry('backend/controllers/searchController.js',
      'Calls all four search model functions in parallel via Promise.all, merges the results into a single { vehicles, challans, officers, users } object, and returns it. Powers the global search bar in the Topbar.'),

    h2('11.6 routes/'),
    ...fileEntry('backend/routes/authRoutes.js',
      'Wires POST /auth/login and POST /auth/register to the auth controller. No auth middleware — these are public endpoints that issue tokens.'),
    ...fileEntry('backend/routes/adminRoutes.js',
      'All /api/admin/* routes. Every route applies verifyToken + requireRole("admin") before the controller. Mounts both adminController and analyticsController functions.'),
    ...fileEntry('backend/routes/officerRoutes.js',
      'All /api/officer/* routes with requireRole("officer"). The challan issue route also applies the Multer upload middleware for evidence photos.'),
    ...fileEntry('backend/routes/userRoutes.js',
      'All /api/user/* routes with requireRole("user"). The vehicle claim new route applies the Multer upload middleware for RC documents.'),
    ...fileEntry('backend/routes/disputeRoutes.js',
      'Dispute routes accessible to both users and admins. Applies verifyToken only — role is checked inside the controller based on the specific action.'),
    ...fileEntry('backend/routes/publicRoutes.js',
      'GET /api/public/search — no middleware at all, completely open. The only route in the entire API that requires no authentication.'),
    ...fileEntry('backend/routes/searchRoutes.js',
      'GET /api/search — applies verifyToken only (any logged-in role can use global search). Results are filtered to not expose sensitive data to lower-privilege roles.'),

    h2('11.7 utils/'),
    ...fileEntry('backend/utils/emailService.js',
      'Exports sendEmail() (sends via Nodemailer with Gmail SMTP) and baseEmail(title, accentColor, bodyContent) (returns a complete HTML email string with the TrafficOS dark glassmorphism header and footer). All 5 email types in the system build their body content and pass it to baseEmail.'),
    ...fileEntry('backend/utils/fineCalculator.js',
      'Single exported function: calculateLateFee(baseFine, dueDate, status). Returns 0%, 10%, 20%, or 30% of the base fine depending on how many days overdue the challan is. Called at query time — the result is never stored in the database.'),
    ...fileEntry('backend/utils/ocrService.js',
      'Exports extractChassisFromRC(imagePath) which runs Tesseract.js OCR on an uploaded image, then tries two regex patterns to find the chassis (full 17-char alphanumeric first, then a keyword-anchored partial match). Also exports chassisMatches(a, b) which does exact comparison first, then falls back to last-8-character match to tolerate OCR misreads.'),
    ...fileEntry('backend/utils/receiptGenerator.js',
      'Uses PDFKit to generate a formatted A4 payment receipt PDF and save it to uploads/receipts/. Called after a successful payment; the file path is stored in the payments table and the PDF is also attached in the confirmation email to the citizen.'),

    h2('11.8 jobs/'),
    ...fileEntry('backend/jobs/reminderJob.js',
      'Exports sendDueDateReminders(), which queries all unpaid challans due tomorrow whose vehicle is claimed, then sends an amber-themed warning email to each owner. Scheduled by index.js via node-cron at 8 AM daily. Can also be triggered manually from the admin Settings page.'),

    pageBreak(),

    // ── FRONTEND ─────────────────────────────────────────────────────────────
    h2('11.9 Frontend Core'),
    ...fileEntry('frontend/src/main.jsx',
      'The React entry point. Mounts the App component into #root inside React.StrictMode and imports the global theme CSS. This is the only file Vite uses as its build entry.'),
    ...fileEntry('frontend/src/App.jsx',
      'Defines the entire route tree using React Router v6. Wraps everything in four context providers (Auth, Toast, Modal, Confirm). The AppLayout inner component renders the Sidebar + Topbar shell for authenticated pages and redirects unauthenticated users to /login. Public routes (/login, /register, /lookup) live outside the shell.'),
    ...fileEntry('frontend/src/context/AuthContext.jsx',
      'Stores the logged-in user and JWT token in React state and localStorage. On first load it decodes the stored token and checks expiry — expired tokens are cleared automatically. Exports useAuth() hook used by every component that needs to know who is logged in or what role they have.'),
    ...fileEntry('frontend/src/services/api.js',
      'A pre-configured Axios instance pointed at the backend URL. A request interceptor automatically attaches the JWT as "Authorization: Bearer <token>" on every call. A response interceptor catches 401 errors and redirects to /login by clearing storage — handles session expiry globally for the entire app.'),
    ...fileEntry('frontend/src/utils/format.js',
      'Three helper functions used across all pages: fmtMoney(n) formats a number as Indian Rupees with en-IN locale, fmtDate(d) formats a date as "17 Jun 2026", and fmtDateTime(d) adds hours and minutes. Centralised so date and currency rendering is consistent everywhere.'),
    ...fileEntry('frontend/src/styles/theme.css',
      'The entire design system in one file. Defines CSS custom properties (--bg, --glass, --accent, --green, --red, etc.) for the dark glassmorphism theme, then utility classes for every reusable UI pattern: .card, .sc (stat card), .btn, .badge, .modal, .toast, .inp, .table-w, .alert-b, .empty. No component imports a separate CSS file — they all rely on these classes.'),
    ...fileEntry('frontend/src/styles/carousel.css',
      'Styles for the officer carousel on the admin dashboard. Handles the 3D card-flip perspective, the sliding window positioning, and responsive sizing. Kept separate from theme.css because it is specific to that one component.'),

    h2('11.10 Pages — Auth & Public'),
    ...fileEntry('frontend/src/pages/Login.jsx',
      'Login form with quick-login buttons for all three demo roles. Calls POST /auth/login, stores the returned JWT via AuthContext.login(), then redirects to the correct dashboard based on the decoded role.'),
    ...fileEntry('frontend/src/pages/Register.jsx',
      'Citizen self-registration form. Collects name, email, phone, driving licence number, and password. Calls POST /auth/register and logs the user in immediately on success by calling AuthContext.login() with the returned token.'),
    ...fileEntry('frontend/src/pages/PublicLookup.jsx',
      'The only page accessible without logging in (route /lookup). A single plate-number input that calls the public search API and shows either a red card with pending count and total due, or a green "no fines" card. No PII is displayed.'),

    h2('11.11 Pages — Admin'),
    ...fileEntry('frontend/src/pages/admin/AdminDashboard.jsx',
      'The admin home page. Shows four stat cards (total challans, revenue, active officers, pending disputes), a Recharts bar/line chart of recent activity, and the OfficerCarousel component showing all officers with their risk scores.'),
    ...fileEntry('frontend/src/pages/admin/AdminChallans.jsx',
      'Full challan management table with status and jurisdiction filters, pagination, and a "Mark Paid" action. Shows challan ID, vehicle, officer, violation, fine amount, status badge, and due date for every challan in the system.'),
    ...fileEntry('frontend/src/pages/admin/AdminVehicles.jsx',
      'Vehicle registry with search and status filter. Admin can toggle stolen status or view claim history for any vehicle. Also shows the ownership claim queue — pending claims appear here with OCR data (extracted chassis, confidence score) so the admin can approve or reject.'),
    ...fileEntry('frontend/src/pages/admin/AdminOfficers.jsx',
      'Officer management page. Lists all officers with badge number, jurisdiction, shift status, and active/inactive badge. Admin can add a new officer, toggle active status, or reassign jurisdiction from this page.'),
    ...fileEntry('frontend/src/pages/admin/AdminDisputes.jsx',
      'Shows pending disputes in a queue with the original challan details and the citizen\'s written reason. Admin resolves each dispute with a decision (accept/reject) and a mandatory remark — submission triggers an email notification to the citizen.'),
    ...fileEntry('frontend/src/pages/admin/AdminAnalytics.jsx',
      'Four analytics views in tabs: officer risk scores table, habitual offenders ranking, violation pattern alerts (vehicles with 3+ same violation in 30 days), and revenue/fine breakdown charts. All data comes from the /api/admin/analytics/* endpoints.'),
    ...fileEntry('frontend/src/pages/admin/AdminSettings.jsx',
      'System configuration page. Admin can manage the violations catalog (add/edit violation codes, names, fines, severity), create jurisdictions, set per-zone fine overrides, and manually trigger the due-date reminder email job.'),
    ...fileEntry('frontend/src/pages/admin/OfficerActivity.jsx',
      'Detailed officer monitoring page. Shows all shifts with durations, challans issued per shift, and the anomaly feed (TIME_ANOMALY, LOCATION_ANOMALY flags). Exists so admins can investigate unusual officer behaviour beyond the summary risk score on the analytics page.'),

    h2('11.12 Pages — Officer'),
    ...fileEntry('frontend/src/pages/officer/OfficerDashboard.jsx',
      'Officer home page showing today\'s stats (challans issued, fines collected, current shift status) and a recent challans table. Displays a live shift timer if a shift is active, with start/end shift controls.'),
    ...fileEntry('frontend/src/pages/officer/IssueChallan.jsx',
      'The 3-step challan wizard: Step 1 — plate number autocomplete with stolen/insurance alerts. Step 2 — GPS location picker using Leaflet.js map with current position capture. Step 3 — violation selection with real-time fine preview (base × multiplier), evidence photo upload, and a review summary before submitting.'),
    ...fileEntry('frontend/src/pages/officer/MyChallans.jsx',
      'The officer\'s own challan history with date and status filters. Each row shows vehicle, violation, location, fine amount, status badge, and a cancel button visible only within the 24-hour window, with a reason input field.'),
    ...fileEntry('frontend/src/pages/officer/VehicleLookup.jsx',
      'Search any plate number and see the vehicle\'s full profile: ownership status, chassis last-4, all past challans (paid/unpaid/disputed), and whether it is marked stolen. Used for field verification before or after issuing a challan.'),
    ...fileEntry('frontend/src/pages/officer/OfficerShifts.jsx',
      'Shift history list showing start/end times, beat area, duration, and challan count per shift. Also contains the start/end shift controls if no active shift page is shown from the dashboard.'),

    h2('11.13 Pages — Citizen (User)'),
    ...fileEntry('frontend/src/pages/user/UserDashboard.jsx',
      'Citizen home page. Shows a summary of linked vehicles, unpaid challan count, total amount due including late fees, and recent challan activity. Quick-action buttons navigate to Pay Fines and My Vehicles.'),
    ...fileEntry('frontend/src/pages/user/MyVehicles.jsx',
      'Manages the citizen\'s vehicle list (max 2). Has three separate action modals: Link Existing Vehicle (watch-list by plate), Claim by Chassis Match (Path A — last 4 digits), and Register New Claim (Path B — RC document upload with OCR). Shows each linked vehicle\'s status badge, chassis last-4, and linked date.'),
    ...fileEntry('frontend/src/pages/user/MyChallans.jsx',
      'Lists all challans for the citizen\'s linked vehicles. Shows the late fee calculation breakdown (base fine → +10%/20%/30% → total due) and highlights overdue challans in red. Pay and Dispute buttons link to those respective pages.'),
    ...fileEntry('frontend/src/pages/user/PayFines.jsx',
      'Multi-challan payment page. Citizen selects which unpaid challans to pay (totals update live including late fees), then enters card details with Luhn algorithm validation on the card number. On submit, calls the payment API for each selected challan and shows confirmation.'),
    ...fileEntry('frontend/src/pages/user/DisputeChallan.jsx',
      'Shows the citizen\'s unpaid challans and lets them raise a dispute on any one with a written reason. Checks the UNIQUE constraint response (one dispute per challan) and shows the existing dispute status if one already exists.'),
    ...fileEntry('frontend/src/pages/user/PaymentHistory.jsx',
      'Lists all past payments with transaction reference, amount paid, payment mode, and date. Each row has a "Download Receipt" button that fetches the PDF from /api/user/payments/:id/receipt and triggers a browser download.'),

    h2('11.14 Components'),
    ...fileEntry('frontend/src/components/Sidebar.jsx',
      'The left navigation panel. Renders a different nav menu for each role (admin, officer, user) using a NAV config object. Uses NavLink for active-state highlighting and includes the logout button which calls useAuth().logout() and redirects to /login.'),
    ...fileEntry('frontend/src/components/Topbar.jsx',
      'The top bar with the TrafficOS logo, the global search input, and the NotificationBell. The search input debounces keystrokes and hits GET /api/search, then renders results grouped by category (vehicles, challans, officers, users) in a dropdown with keyboard navigation.'),
    ...fileEntry('frontend/src/components/PrivateRoute.jsx',
      'A React Router guard component. Reads user and role from AuthContext — if not logged in, redirects to /login; if the role does not match allowedRole, also redirects. Renders an Outlet for child routes when access is allowed.'),
    ...fileEntry('frontend/src/components/NotificationBell.jsx',
      'The bell icon in the Topbar that shows an unread count badge. Clicking opens a dropdown of the user\'s notifications colour-coded by type (payment/dispute/challan/system) with relative timestamps. Also shows the active shift status for officers.'),
    ...fileEntry('frontend/src/components/OfficerCarousel.jsx',
      'The animated officer card carousel on the admin dashboard. Renders a sliding window of 9 officer cards centred on the selected officer. Each card shows the officer\'s name, badge, jurisdiction, challan count, and a risk-level badge (LOW/MEDIUM/HIGH mapped to green/yellow/red). Clicking a card centres it.'),

    h2('11.15 UI Components (components/ui/)'),
    ...fileEntry('frontend/src/components/ui/Badge.jsx',
      'A single-purpose status pill. Maps a status string (paid, unpaid, disputed, claimed, stolen, pending, etc.) to the correct CSS class from theme.css and renders a span. Used everywhere a status needs to be displayed consistently across all roles.'),
    ...fileEntry('frontend/src/components/ui/StatCard.jsx',
      'The small metric tile used on all three dashboards. Accepts icon, label, value, and trend props and renders them in the .sc card style from theme.css. Keeps dashboard stat displays visually consistent.'),
    ...fileEntry('frontend/src/components/ui/Toast.jsx',
      'A global toast notification system built with React Context and createPortal. ToastProvider wraps the app; any component calls useToast().showToast(msg, type) to trigger a timed popup. Types: success (green), error (red), warning (amber), info (blue).'),
    ...fileEntry('frontend/src/components/ui/Modal.jsx',
      'A stacked modal system via React Context. useModal().openModal({ title, body, footer }) renders a modal with an overlay; multiple modals stack and close in LIFO order. Used for confirm dialogs, detail views, and forms throughout the admin and officer pages.'),
    ...fileEntry('frontend/src/components/ui/ConfirmDialog.jsx',
      'A Promise-based confirmation dialog via React Context. useConfirm().confirm({ title, message, okLabel }) returns a Promise that resolves true (confirmed) or false (cancelled). Lets any component await confirm(...) inline instead of managing open/close state manually.'),
    ...fileEntry('frontend/src/components/ui/Autocomplete.jsx',
      'A reusable dropdown input with keyboard navigation (arrow keys, Enter, Escape). Accepts a pre-loaded items array, filters client-side by the typed value, and calls onSelect(item) on selection. Used for the vehicle plate search field in the challan wizard.'),
    ...fileEntry('frontend/src/components/ui/EvidenceUpload.jsx',
      'A drag-and-drop file upload zone for evidence photos in the challan wizard. Reads selected image files as base64 data URLs using FileReader and passes the results up via onFiles(results). Supports multi-file drop and shows filenames as confirmation text.'),
    ...fileEntry('frontend/src/components/ui/EvidenceGallery.jsx',
      'Displays uploaded evidence photos as a thumbnail grid. Clicking a thumbnail opens it full-size in a Modal. Exists so officers can review evidence before submitting a challan and so admins can view challan evidence in the detail view.'),

    pageBreak(),
  ];
}

function authorSection() {
  return [
    h1('10. Author'),
    new Paragraph({
      children: [new TextRun({ text: 'Monica R', bold: true, size: 36, color: '1F4E79', font: 'Calibri' })],
      spacing: { after: 120 },
    }),
    para('B.E. Computer Science Engineering'),
    para('Madras Institute of Technology, Anna University'),
    para('GitHub: github.com/MONICA-R14'),
    para('Email: moni142006@gmail.com'),
    new Paragraph({ spacing: { after: 400 } }),
    para('This project was built as a final-year academic project demonstrating full-stack web development, role-based access control, real-time data processing, OCR document verification, automated email notifications, and fraud detection analytics.'),
  ];
}

// ── Assemble and export ────────────────────────────────────────────────────

async function main() {
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: 'Calibri', size: 22 },
        },
        heading1: {
          run: { bold: true, size: 36, color: '1F4E79', font: 'Calibri' },
          paragraph: { spacing: { before: 480, after: 240 } },
        },
        heading2: {
          run: { bold: true, size: 28, color: '2E74B5', font: 'Calibri' },
          paragraph: { spacing: { before: 320, after: 160 } },
        },
        heading3: {
          run: { bold: true, size: 24, color: '833C11', font: 'Calibri' },
          paragraph: { spacing: { before: 240, after: 120 } },
        },
      },
    },
    sections: [
      {
        children: [
          ...coverPage(),
          ...overview(),
          ...features(),
          ...businessRules(),
          ...schemaSection(),
          ...fkSummary(),
          ...apiSection(),
          ...securitySection(),
          ...demoSection(),
          ...limitations(),
          ...fileDescriptions(),
          ...authorSection(),
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  const outPath = path.join(__dirname, '..', '..', 'TrafficOS_Project_Report.docx');
  fs.writeFileSync(outPath, buffer);
  console.log('Report saved to: ' + outPath);
  console.log('Size: ' + (buffer.length / 1024).toFixed(1) + ' KB');
}

main().catch(e => { console.error(e); process.exit(1); });
