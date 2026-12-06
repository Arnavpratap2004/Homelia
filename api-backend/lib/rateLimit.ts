import type { NextApiRequest, NextApiResponse } from 'next';

/**
 * Small fixed-window limiter for sign-in style endpoints.
 *
 * Counters live in this server instance's memory. On Vercel several instances can run at once,
 * so this slows guessing rather than capping it exactly; pair it with a Vercel Firewall rate-limit
 * rule (or a shared store such as Upstash) for a hard limit.
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const MAX_KEYS = 10_000;

export function clientIp(req: NextApiRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim();
  return first || (req.headers['x-real-ip'] as string) || req.socket?.remoteAddress || 'unknown';
}

/** Returns false (and sends 429) once `key` has used `limit` attempts in the current window */
export function rateLimit(res: NextApiResponse, key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > MAX_KEYS) {
    for (const [k, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(k);
    if (buckets.size > MAX_KEYS) buckets.clear();
  }

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  bucket.count += 1;
  if (bucket.count <= limit) return true;

  const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
  res.setHeader('Retry-After', String(retryAfter));
  res.status(429).json({ success: false, message: `Too many attempts. Please wait ${Math.ceil(retryAfter / 60)} minute${retryAfter > 60 ? 's' : ''} and try again.` });
  return false;
}

/** Forget failed attempts after a successful sign-in */
export function resetRateLimit(key: string) {
  buckets.delete(key);
}
