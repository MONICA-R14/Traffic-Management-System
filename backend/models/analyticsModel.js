const pool = require('../config/db');

async function getOfficerAnalytics(jurisdiction_id = null) {
  let sql = `
    SELECT
      u.user_id,
      u.name AS officer_name,
      u.badge_number,
      u.jurisdiction_id,
      COUNT(c.challan_id) AS total_challans,
      SUM(CASE WHEN c.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_count,
      COUNT(DISTINCT d.dispute_id) AS disputes_received,
      SUM(CASE WHEN d.status = 'accepted' THEN 1 ELSE 0 END) AS disputes_accepted,
      SUM(CASE WHEN c.anomaly_flags IS NOT NULL THEN 1 ELSE 0 END) AS anomaly_count,
      COALESCE((
        SELECT SUM(p2.amount_paid)
        FROM payments p2
        INNER JOIN challans c2 ON p2.challan_id = c2.challan_id
        WHERE c2.officer_id = u.user_id AND c2.status = 'paid'
      ), 0) AS revenue_collected
    FROM users u
    LEFT JOIN challans c ON c.officer_id = u.user_id
    LEFT JOIN disputes d ON d.challan_id = c.challan_id
    WHERE u.role = 'officer'
  `;
  const values = [];
  if (jurisdiction_id !== null && jurisdiction_id !== undefined) {
    sql += ' AND u.jurisdiction_id = ?';
    values.push(jurisdiction_id);
  }
  sql += ' GROUP BY u.user_id, u.name, u.badge_number, u.jurisdiction_id';

  const [rows] = await pool.execute(sql, values);

  return rows.map(o => {
    const total = Number(o.total_challans);
    const cancelled = Number(o.cancelled_count);
    const dispReceived = Number(o.disputes_received);
    const dispAccepted = Number(o.disputes_accepted);
    const anomaly = Number(o.anomaly_count);

    const cancellationRate = total > 0 ? cancelled / total : 0;
    const disputeAcceptanceRate = dispReceived > 0 ? dispAccepted / dispReceived : 0;
    const anomalyRate = total > 0 ? Math.min(anomaly / total, 1) : 0;

    const riskScore = Math.round(
      (cancellationRate * 30 + disputeAcceptanceRate * 40 + anomalyRate * 30) * 100
    ) / 100;
    const riskLevel = riskScore < 20 ? 'LOW' : riskScore < 50 ? 'MEDIUM' : 'HIGH';

    return {
      user_id: o.user_id,
      officer_name: o.officer_name,
      badge_number: o.badge_number,
      jurisdiction_id: o.jurisdiction_id,
      total_challans: total,
      cancelled_count: cancelled,
      cancellation_rate: Math.round(cancellationRate * 10000) / 10000,
      disputes_received: dispReceived,
      disputes_accepted: dispAccepted,
      dispute_acceptance_rate: Math.round(disputeAcceptanceRate * 10000) / 10000,
      anomaly_count: anomaly,
      revenue_collected: Number(o.revenue_collected),
      risk_score: riskScore,
      risk_level: riskLevel,
    };
  }).sort((a, b) => b.risk_score - a.risk_score);
}

async function getHabitualOffenders({ jurisdiction_id = null, limit = 50 } = {}) {
  let sql = `
    SELECT
      v.vehicle_id,
      v.vehicle_number,
      v.jurisdiction_id AS vehicle_jurisdiction_id,
      COALESCE(u.name, 'Unclaimed') AS owner_name,
      v.status AS vehicle_status,
      COUNT(c.challan_id) AS total_offenses
    FROM vehicles v
    LEFT JOIN users u ON v.owner_user_id = u.user_id
    INNER JOIN challans c ON c.vehicle_id = v.vehicle_id
    WHERE c.status IN ('paid', 'unpaid', 'disputed')
  `;
  const values = [];
  if (jurisdiction_id !== null && jurisdiction_id !== undefined) {
    sql += ' AND v.jurisdiction_id = ?';
    values.push(jurisdiction_id);
  }
  const safeLimit = Math.max(1, Math.floor(Number(limit)));
  sql += `
    GROUP BY v.vehicle_id, v.vehicle_number, v.jurisdiction_id, u.name, v.status
    HAVING COUNT(c.challan_id) >= 2
    ORDER BY total_offenses DESC
    LIMIT ${safeLimit}
  `;

  const [vehicles] = await pool.execute(sql, values);
  if (vehicles.length === 0) return [];

  const vehicleIds = vehicles.map(v => v.vehicle_id);
  const placeholders = vehicleIds.map(() => '?').join(',');
  // pool.query (not execute) for dynamic IN list
  const [breakdown] = await pool.query(`
    SELECT
      c.vehicle_id,
      vl.violation_name,
      COUNT(*) AS count
    FROM challans c
    INNER JOIN violations vl ON c.violation_id = vl.violation_id
    WHERE c.status IN ('paid', 'unpaid', 'disputed')
      AND c.vehicle_id IN (${placeholders})
    GROUP BY c.vehicle_id, vl.violation_name
    ORDER BY c.vehicle_id ASC, count DESC
  `, vehicleIds);

  const breakdownMap = {};
  for (const row of breakdown) {
    if (!breakdownMap[row.vehicle_id]) breakdownMap[row.vehicle_id] = [];
    breakdownMap[row.vehicle_id].push({ violation_name: row.violation_name, count: Number(row.count) });
  }

  return vehicles.map(v => {
    const total = Number(v.total_offenses);
    const violationBreakdown = breakdownMap[v.vehicle_id] ?? [];
    const mostFrequent = violationBreakdown.length > 0 ? violationBreakdown[0].violation_name : null;
    const riskLevel = total >= 5 ? 'CRITICAL' : total >= 3 ? 'HIGH' : 'MEDIUM';

    return {
      vehicle_id: v.vehicle_id,
      vehicle_number: v.vehicle_number,
      vehicle_jurisdiction_id: v.vehicle_jurisdiction_id,
      owner_name: v.owner_name,
      vehicle_status: v.vehicle_status,
      total_offenses: total,
      violation_breakdown: violationBreakdown,
      most_frequent_violation: mostFrequent,
      risk_level: riskLevel,
    };
  });
}

async function getViolationPatterns(jurisdiction_id = null) {
  let sql = `
    SELECT
      v.vehicle_id,
      v.vehicle_number,
      v.jurisdiction_id AS vehicle_jurisdiction_id,
      vl.violation_name,
      COUNT(c.challan_id) AS occurrence_count,
      GROUP_CONCAT(c.challan_date ORDER BY c.challan_date SEPARATOR '|') AS occurrence_dates_raw,
      DATEDIFF(MAX(c.challan_date), MIN(c.challan_date)) AS days_span
    FROM challans c
    INNER JOIN vehicles v ON c.vehicle_id = v.vehicle_id
    INNER JOIN violations vl ON c.violation_id = vl.violation_id
    WHERE c.status NOT IN ('cancelled')
      AND c.challan_date >= DATE_SUB(NOW(), INTERVAL 30 DAY)
  `;
  const values = [];
  if (jurisdiction_id !== null && jurisdiction_id !== undefined) {
    sql += ' AND v.jurisdiction_id = ?';
    values.push(jurisdiction_id);
  }
  sql += `
    GROUP BY c.vehicle_id, c.violation_id
    HAVING COUNT(c.challan_id) >= 3
    ORDER BY occurrence_count DESC, v.vehicle_number
  `;

  const [rows] = await pool.execute(sql, values);

  return rows.map(r => ({
    vehicle_id: r.vehicle_id,
    vehicle_number: r.vehicle_number,
    vehicle_jurisdiction_id: r.vehicle_jurisdiction_id,
    violation_name: r.violation_name,
    occurrence_count: Number(r.occurrence_count),
    occurrence_dates: r.occurrence_dates_raw
      ? r.occurrence_dates_raw.split('|').map(d => new Date(d).toISOString().slice(0, 10))
      : [],
    days_span: Number(r.days_span ?? 0),
    recommendation: `Targeted Driver Awareness Notice - ${r.violation_name}`,
  }));
}

module.exports = { getOfficerAnalytics, getHabitualOffenders, getViolationPatterns };
