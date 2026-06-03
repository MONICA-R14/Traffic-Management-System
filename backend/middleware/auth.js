const jwt = require('jsonwebtoken');

function extractToken(authorizationHeader) {
  if (!authorizationHeader || typeof authorizationHeader !== 'string') {
    return null;
  }

  const [scheme, token] = authorizationHeader.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return null;
  }

  return token;
}

function verifyToken(req, res, next) {
  const token = extractToken(req.headers.authorization);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authorization token is required',
      data: {},
    });
  }

  try {
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'JWT secret is not configured',
        data: {},
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;

    return next();
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: 'Invalid or expired token',
      data: {},
    });
  }
}

function requireRole(role) {
  return function requireRoleMiddleware(req, res, next) {
    const userRole = req.user && req.user.role;

    if (!userRole) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
        data: {},
      });
    }

    const allowedRoles = Array.isArray(role) ? role : [role];
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient role permissions',
        data: {},
      });
    }

    return next();
  };
}

module.exports = {
  verifyToken,
  requireRole,
};