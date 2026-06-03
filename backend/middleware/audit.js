const pool = require('../config/db');

function logAudit({
  userId = null,
  action,
  entity = null,
  entityId = null,
  details = null,
  status = 'success',
  ipAddress = null,
  userAgent = null,
} = {}) {
  const sql = `
    INSERT INTO audit_logs
      (user_id, action, entity, entity_id, details, status, ip_address, user_agent, created_at)
    VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, NOW())
  `;

  void pool.execute(sql, [
    userId,
    action,
    entity,
    entityId,
    details ? JSON.stringify(details) : null,
    status,
    ipAddress,
    userAgent,
  ]).catch(() => {});
}

function audit(action, detailsFactory = null) {
  return function auditMiddleware(req, res, next) {
    res.on('finish', () => {
      if (res.statusCode >= 400) {
        return;
      }

      logAudit({
        userId: req.user ? req.user.id : null,
        action,
        entity: req.baseUrl || req.originalUrl || null,
        details: typeof detailsFactory === 'function' ? detailsFactory(req, res) : null,
        status: 'success',
        ipAddress: req.ip || null,
        userAgent: req.headers['user-agent'] || null,
      });
    });

    return next();
  };
}

module.exports = {
  logAudit,
  audit,
};