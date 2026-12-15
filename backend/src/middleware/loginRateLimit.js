const MINUTE = 60 * 1000;

/**
 * Throttles failed logins.
 *
 * Failures are counted per account (the submitted email, whether or not it exists, so the
 * response never reveals which emails are registered) and per client IP. After `maxAttempts`
 * failures within `windowMs` the key is blocked for `blockMs`; a successful login clears
 * the account's counter. The IP limit is higher so offices sharing one address are not
 * locked out by a single mistyped password, but one machine cannot spray many accounts.
 *
 * State is kept in memory, so it applies per server process.
 */
function createLoginLimiter({
  maxAttempts = 5,
  ipMaxAttempts = 20,
  windowMs = 15 * MINUTE,
  blockMs = 15 * MINUTE,
  now = Date.now,
} = {}) {
  const entries = new Map();

  const keysFor = (ip, email) => [
    { key: `email:${email}`, max: maxAttempts },
    { key: `ip:${ip}`, max: ipMaxAttempts },
  ];

  function live(key) {
    const entry = entries.get(key);
    if (!entry) return null;
    const t = now();
    const expired = entry.blockedUntil ? entry.blockedUntil <= t : t - entry.firstAt > windowMs;
    if (expired) {
      entries.delete(key);
      return null;
    }
    return entry;
  }

  function sweep() {
    if (entries.size < 5000) return;
    for (const key of [...entries.keys()]) live(key);
  }

  return {
    /** Seconds until the caller may try again, or 0 when they may attempt a login. */
    retryAfterSeconds(ip, email) {
      let wait = 0;
      for (const { key } of keysFor(ip, email)) {
        const entry = live(key);
        if (entry && entry.blockedUntil) {
          wait = Math.max(wait, Math.ceil((entry.blockedUntil - now()) / 1000));
        }
      }
      return wait;
    },

    recordFailure(ip, email) {
      sweep();
      for (const { key, max } of keysFor(ip, email)) {
        const entry = live(key) || { count: 0, firstAt: now(), blockedUntil: 0 };
        entry.count += 1;
        if (entry.count >= max) entry.blockedUntil = now() + blockMs;
        entries.set(key, entry);
      }
    },

    recordSuccess(email) {
      entries.delete(`email:${email}`);
    },
  };
}

module.exports = { createLoginLimiter };
