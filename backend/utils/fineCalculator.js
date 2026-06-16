function calculateLateFee(baseFine, dueDate, status) {
  if (status !== 'unpaid') return 0;

  const due = new Date(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);

  const daysOverdue = Math.floor((today - due) / (24 * 60 * 60 * 1000));

  if (daysOverdue <= 0) return 0;

  const base = Number(baseFine ?? 0);

  if (daysOverdue <= 7) return Math.round(base * 0.10 * 100) / 100;
  if (daysOverdue <= 14) return Math.round(base * 0.20 * 100) / 100;
  return Math.round(base * 0.30 * 100) / 100;
}

module.exports = { calculateLateFee };
