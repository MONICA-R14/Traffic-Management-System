/**
 * Comprehensive seed script — adds officers, users, vehicles, challans,
 * disputes, payments, and shifts to the traffic_management database.
 * Run once: node seed.js
 */
require('dotenv').config();
const pool = require('./config/db');

// bcryptjs hashes (cost 10)
const HASH_OFFICER = '$2b$10$65U2VfTUrwTP4MKrmJqDPOPcj4EEay.EGkGxbFkbIHARQxhG3PSYy'; // officer123
const HASH_USER    = '$2b$10$oF6ZOLUCMXK8.yht0Mr/5eM1kwxfwTinxlSNDP2HNcstG7AiJwAu6'; // user123

// ── helpers ────────────────────────────────────────────────────────────────
function daysAgo(n)  { const d = new Date(); d.setDate(d.getDate() - n); return d; }
function daysLater(n){ const d = new Date(); d.setDate(d.getDate() + n); return d; }
function rnd(a, b)   { return Math.floor(Math.random() * (b - a + 1)) + a; }
function pick(arr)   { return arr[Math.floor(Math.random() * arr.length)]; }

function txRef() {
  return 'TXN' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2,6).toUpperCase();
}

const LOCATIONS = [
  'Anna Nagar Signal', 'Mount Road Junction', 'Koyambedu Bus Stand',
  'Vadapalani Circle', 'T-Nagar Main Road', 'Coimbatore Junction',
  'Madurai Bypass', 'Egmore Station Road', 'Velachery Flyover',
  'OMR Toll Gate', 'Porur Signal', 'Tambaram Market',
  'Guindy Industrial Area', 'Adyar Bridge', 'Besant Nagar Beach Road',
  'Madurai Periyar Bus Stand', 'RS Puram Coimbatore', 'Gandhipuram Main',
];

async function run() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // ── 1. OFFICERS (5 new) ──────────────────────────────────────────────
    console.log('Seeding officers...');
    const officerRows = await conn.query(`
      INSERT INTO users
        (email, password_hash, role, name, phone, badge_number, jurisdiction_id, is_active, beat_area)
      VALUES
        ('officer3@traffic.gov', ?, 'officer', 'Priya Sharma',     '9500001111', 'TNP-2341', 2, 1, 'Anna Nagar West'),
        ('officer4@traffic.gov', ?, 'officer', 'Rajesh Babu',      '9500002222', 'TNP-4567', 1, 1, 'Central Market'),
        ('officer5@traffic.gov', ?, 'officer', 'Kavitha Nair',     '9500003333', 'TNP-6789', 4, 1, 'Madurai Market'),
        ('officer6@traffic.gov', ?, 'officer', 'Senthil Murugan',  '9500004444', 'TNP-3322', 2, 1, 'Anna Nagar East'),
        ('officer7@traffic.gov', ?, 'officer', 'Deepa Pillai',     '9500005555', 'TNP-9988', 3, 1, 'Coimbatore Bus Stand')
    `, [HASH_OFFICER, HASH_OFFICER, HASH_OFFICER, HASH_OFFICER, HASH_OFFICER]);

    // Get their IDs
    const firstOfficerId = officerRows[0].insertId;
    const officerIds = [firstOfficerId, firstOfficerId+1, firstOfficerId+2, firstOfficerId+3, firstOfficerId+4];
    const officerJurisdictions = [2, 1, 4, 2, 3];
    console.log('  New officer IDs:', officerIds);

    // ── 2. USERS (5 new) ─────────────────────────────────────────────────
    console.log('Seeding users...');
    const userRows = await conn.query(`
      INSERT INTO users
        (email, password_hash, role, name, phone, license_number, is_active)
      VALUES
        ('arjun@gmail.com',    ?, 'user', 'Arjun Mehta',       '9600001111', 'TN09 20230001', 1),
        ('lakshmi@gmail.com',  ?, 'user', 'Lakshmi Devi',      '9600002222', 'TN22 20221234', 1),
        ('suresh@gmail.com',   ?, 'user', 'Suresh Krishnan',   '9600003333', 'KA01 20191122', 1),
        ('preethi@gmail.com',  ?, 'user', 'Preethi Iyer',      '9600004444', 'TN10 20200567', 1),
        ('vijay@gmail.com',    ?, 'user', 'Vijay Anand',       '9600005555', 'MH12 20175544', 1)
    `, [HASH_USER, HASH_USER, HASH_USER, HASH_USER, HASH_USER]);

    const firstUserId = userRows[0].insertId;
    const userIds = [2, firstUserId, firstUserId+1, firstUserId+2, firstUserId+3, firstUserId+4];
    // userIds[0]=2 is the existing Test User
    console.log('  New user IDs:', userIds.slice(1));

    // ── 3. VEHICLES (14 new) ─────────────────────────────────────────────
    console.log('Seeding vehicles...');
    // Some will be claimed (linked to users), some unregistered
    const vehicleData = [
      // [vehicle_number, vehicle_type, status, owner_user_id, jurisdiction_id]
      ['TN22CD5678', '4-wheeler',  'claimed',      userIds[1], 2],
      ['TN22CD5679', '2-wheeler',  'claimed',      userIds[1], 2],
      ['TN09EF9001', '4-wheeler',  'claimed',      userIds[2], 1],
      ['KA01GH3344', 'commercial', 'claimed',      userIds[3], 4],
      ['TN10IJ7788', '2-wheeler',  'claimed',      userIds[4], 1],
      ['MH12KL5544', '4-wheeler',  'claimed',      userIds[5], 2],
      ['TN22MN1010', '2-wheeler',  'unregistered', null,        2],
      ['TN10OP2020', '4-wheeler',  'unregistered', null,        1],
      ['TN63QR3030', 'commercial', 'unregistered', null,        3],
      ['TN58ST4040', '2-wheeler',  'unregistered', null,        4],
      ['TN01UV5050', '4-wheeler',  'unregistered', null,        1],
      ['TN72WX6060', '2-wheeler',  'unregistered', null,        2],
      ['TN86YZ7070', '4-wheeler',  'unregistered', null,        3],
      ['MH04AA8080', 'commercial', 'unregistered', null,        4],
    ];

    const vehicleIds = [];
    for (const [num, type, status, owner, juris] of vehicleData) {
      const [r] = await conn.query(
        `INSERT INTO vehicles (vehicle_number, vehicle_type, status, owner_user_id, jurisdiction_id)
         VALUES (?, ?, ?, ?, ?)`,
        [num, type, status, owner, juris]
      );
      vehicleIds.push(r.insertId);
    }
    console.log('  New vehicle IDs:', vehicleIds);

    // ── 4. USER_VEHICLES links ────────────────────────────────────────────
    console.log('Seeding user_vehicles...');
    // Link each claimed vehicle to its owner (matching vehicleData above)
    const claimedLinks = [
      [userIds[1], vehicleIds[0]],
      [userIds[1], vehicleIds[1]],
      [userIds[2], vehicleIds[2]],
      [userIds[3], vehicleIds[3]],
      [userIds[4], vehicleIds[4]],
      [userIds[5], vehicleIds[5]],
    ];
    for (const [uid, vid] of claimedLinks) {
      await conn.query(
        'INSERT IGNORE INTO user_vehicles (user_id, vehicle_id) VALUES (?, ?)',
        [uid, vid]
      );
    }

    // ── 5. OFFICER SHIFTS ────────────────────────────────────────────────
    console.log('Seeding officer shifts...');
    const allOfficerIds = [5, 7, ...officerIds];
    const jurisMap = { 5: 1, 7: 3 };
    officerIds.forEach((id, i) => { jurisMap[id] = officerJurisdictions[i]; });

    const beatMap = {
      5: 'Anna Nagar', 7: 'Coimbatore Market',
      [officerIds[0]]: 'Anna Nagar West', [officerIds[1]]: 'Central Market',
      [officerIds[2]]: 'Madurai Market',  [officerIds[3]]: 'Anna Nagar East',
      [officerIds[4]]: 'Coimbatore Bus Stand',
    };

    const shiftInserts = [];
    for (const oid of allOfficerIds) {
      // 3 completed shifts per officer (past 30 days)
      for (let k = 0; k < 3; k++) {
        const startDay = rnd(2, 28);
        const startHr  = rnd(6, 14);
        const start = new Date(); start.setDate(start.getDate() - startDay); start.setHours(startHr, 0, 0);
        const end   = new Date(start); end.setHours(start.getHours() + rnd(6, 10));
        shiftInserts.push([oid, start, end, beatMap[oid] || 'Central Zone', jurisMap[oid] || 1, 'completed']);
      }
      // 1 active shift today for new officers
      if (officerIds.includes(oid)) {
        const start = new Date(); start.setHours(8, 0, 0);
        shiftInserts.push([oid, start, null, beatMap[oid], jurisMap[oid], 'active']);
      }
    }
    const [shiftResult] = await conn.query(
      `INSERT INTO officer_shifts (officer_id, shift_start, shift_end, beat_area, jurisdiction_id, status) VALUES ?`,
      [shiftInserts]
    );
    const firstShiftId = shiftResult.insertId;
    console.log(`  Inserted ${shiftInserts.length} shifts`);

    // ── 6. CHALLANS (60 new) ─────────────────────────────────────────────
    console.log('Seeding challans...');

    // All vehicle IDs available (old + new)
    const allVehicleIds = [1, 3, 8, 9, ...vehicleIds];
    const allOfficers   = allOfficerIds;
    const violationIds  = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const baseFines     = { 1:250, 2:500, 3:1000, 4:1500, 5:5000, 6:300, 7:1000, 8:2000, 9:500 };

    const statuses = [
      'paid','paid','paid','paid',       // ~40% paid
      'unpaid','unpaid','unpaid',        // ~30% unpaid
      'disputed',                        // ~10% disputed
      'cancelled',                       // ~10% cancelled
      'paid',                            // extras to make paid most common
    ];

    const challanInserts = [];
    for (let i = 0; i < 60; i++) {
      const vid     = pick(allVehicleIds);
      const oid     = pick(allOfficers);
      const violId  = pick(violationIds);
      const base    = baseFines[violId];
      const repeat  = rnd(0, 2);
      const mult    = repeat === 0 ? 1.00 : repeat === 1 ? 1.25 : 1.50;
      const fine    = Math.round(base * mult);
      const dayAgo  = rnd(1, 90);
      const chalDate = daysAgo(dayAgo);
      const dueDate  = new Date(chalDate); dueDate.setDate(dueDate.getDate() + 30);
      const status   = pick(statuses);
      const loc      = pick(LOCATIONS);
      const vtype    = pick(['2-wheeler','4-wheeler','commercial']);

      challanInserts.push([
        vid, violId, oid, loc, chalDate, dueDate,
        base, status, repeat, mult, fine,
        repeat > 0 ? `Repeat offender - count ${repeat}` : null,
      ]);
    }

    const [chalResult] = await conn.query(
      `INSERT INTO challans
         (vehicle_id, violation_id, officer_id, location, challan_date, due_date,
          base_fine, status, repeat_offense_count, fine_multiplier, fine_amount,
          notes)
       VALUES ?`,
      [challanInserts]
    );
    const firstChalId = chalResult.insertId;
    console.log(`  Inserted 60 challans, starting at ID ${firstChalId}`);

    // ── 7. PAYMENTS (for each paid challan we just created) ───────────────
    console.log('Seeding payments...');
    const [paidChallans] = await conn.query(
      `SELECT challan_id, fine_amount FROM challans
       WHERE challan_id >= ? AND status = 'paid'`,
      [firstChalId]
    );

    const paymentInserts = paidChallans.map(c => {
      const mode = pick(['online','cash','card']);
      const payDate = new Date(); payDate.setDate(payDate.getDate() - rnd(0, 20));
      return [c.challan_id, c.fine_amount || 500, mode, txRef(), payDate];
    });

    if (paymentInserts.length) {
      await conn.query(
        `INSERT INTO payments (challan_id, amount_paid, payment_mode, transaction_ref, payment_date) VALUES ?`,
        [paymentInserts]
      );
      console.log(`  Inserted ${paymentInserts.length} payments`);
    }

    // ── 8. DISPUTES (10 new) ─────────────────────────────────────────────
    console.log('Seeding disputes...');
    // Pick disputed challans from our new batch + some from old unpaid ones
    const [disputedChallans] = await conn.query(
      `SELECT challan_id FROM challans WHERE status = 'disputed' AND challan_id >= ? LIMIT 8`,
      [firstChalId]
    );

    const disputeReasons = [
      'I was not at this location at the time of challan issuance.',
      'The vehicle was parked legally in a designated area.',
      'Signal was green when I crossed — there was no signal jump.',
      'My helmet was on my head; the officer noted it incorrectly.',
      'The speed limit sign was missing at that stretch.',
      'I was not using my mobile; it was a hands-free kit.',
      'Vehicle was sold before the challan date — I am not the current owner.',
      'I dispute the fine amount — repeat count is incorrect.',
    ];

    const disputeStatuses = ['pending','pending','pending','accepted','accepted','rejected','pending','rejected'];
    const adminRemarks = [
      null, null, null,
      'Evidence reviewed — dispute upheld, challan cancelled.',
      'CCTV footage confirms officer observation — dispute accepted partially.',
      'Insufficient evidence provided — dispute rejected.',
      null,
      'Fine amount recalculated — original count confirmed, dispute rejected.',
    ];

    const disputeInserts = disputedChallans.map((c, i) => [
      c.challan_id, userIds[rnd(0, userIds.length - 1)],
      disputeReasons[i % disputeReasons.length],
      disputeStatuses[i % disputeStatuses.length],
      adminRemarks[i % adminRemarks.length],
      adminRemarks[i % adminRemarks.length] ? 4 : null,
      adminRemarks[i % adminRemarks.length] ? daysAgo(rnd(0, 5)) : null,
    ]);

    // Also add 2 disputes on old challans for existing user
    const [existingUnpaid] = await conn.query(
      `SELECT challan_id FROM challans WHERE status = 'unpaid' AND challan_id < ? LIMIT 2`,
      [firstChalId]
    );
    existingUnpaid.forEach(c => {
      disputeInserts.push([
        c.challan_id, 2,
        'The fine amount seems incorrect for my vehicle type.',
        'pending', null, null, null,
      ]);
    });

    if (disputeInserts.length) {
      await conn.query(
        `INSERT IGNORE INTO disputes
           (challan_id, user_id, reason, status, admin_remark, resolved_by, resolved_at)
         VALUES ?`,
        [disputeInserts]
      );
      console.log(`  Inserted ${disputeInserts.length} disputes`);
    }

    await conn.commit();

    // ── Summary ───────────────────────────────────────────────────────────
    const [counts] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE role='officer') AS officers,
        (SELECT COUNT(*) FROM users WHERE role='user')    AS users,
        (SELECT COUNT(*) FROM vehicles)                   AS vehicles,
        (SELECT COUNT(*) FROM challans)                   AS challans,
        (SELECT COUNT(*) FROM disputes)                   AS disputes,
        (SELECT COUNT(*) FROM payments)                   AS payments,
        (SELECT COUNT(*) FROM officer_shifts)             AS shifts,
        (SELECT COUNT(*) FROM user_vehicles)              AS user_vehicles
    `);
    console.log('\n✅  Seed complete. Final counts:');
    console.table(counts[0]);

    process.exit(0);
  } catch (err) {
    await conn.rollback();
    console.error('❌  Seed failed:', err.message);
    console.error(err);
    process.exit(1);
  } finally {
    conn.release();
  }
}

run();
