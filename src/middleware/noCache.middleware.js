/**
 * Prevents browsers, CDNs, and reverse proxies from caching dynamic
 * authenticated JSON responses (ensuring manual reload always hits live DB).
 */
export const noCache = (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  next();
};
