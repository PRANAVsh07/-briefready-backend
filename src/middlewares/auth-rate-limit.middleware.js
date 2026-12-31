const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attemptsByIp = new Map();

export const authRateLimit = (req, res, next) => {
  const now = Date.now();

  for (const [ip, record] of attemptsByIp) {
    if (record.resetAt <= now) {
      attemptsByIp.delete(ip);
    }
  }

  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const record = attemptsByIp.get(ip);

  if (!record || record.resetAt <= now) {
    attemptsByIp.set(ip, {
      count: 1,
      resetAt: now + WINDOW_MS
    });
    return next();
  }

  if (record.count >= MAX_ATTEMPTS) {
    res.set("Retry-After", String(Math.ceil((record.resetAt - now) / 1000)));
    return res.status(429).json({
      success: false,
      message: "Too many authentication attempts. Please try again later."
    });
  }

  record.count += 1;
  return next();
};
