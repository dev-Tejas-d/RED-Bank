import crypto from 'node:crypto';
import { EmailOtp } from '../models/EmailOtp.js';

export const OTP_TTL_SECONDS = 60;
const SESSION_TTL_SECONDS = 60 * 60; // 1 hour

export function getClientBaseUrl() {
  return (process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

function getSessionSecret() {
  return (
    process.env.SESSION_SECRET ||
    crypto
      .createHash('sha256')
      .update(process.env.MONGODB_URI || 'redbank-local-session-secret')
      .digest('hex')
  );
}

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

export function verifyOtpHash(inputOtp, storedHash) {
  if (!storedHash || !inputOtp) return false;
  const candidate = Buffer.from(hashOtp(inputOtp), 'hex');
  const expected = Buffer.from(storedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export async function createEmailOtpRecord({ email, purpose }) {
  const normalizedEmail = email.trim().toLowerCase();
  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000);

  await EmailOtp.findOneAndUpdate(
    { email: normalizedEmail, purpose },
    {
      email: normalizedEmail,
      purpose,
      otpHash: hashOtp(otp),
      expiresAt,
    },
    { upsert: true, new: true }
  );

  return { email: normalizedEmail, otp, expiresAt };
}

export async function verifyEmailOtpRecord({ email, purpose, otp }) {
  const normalizedEmail = email.trim().toLowerCase();
  const record = await EmailOtp.findOne({ email: normalizedEmail, purpose });

  if (!record) {
    return { ok: false, status: 400, error: 'No active OTP found. Please request a new OTP.' };
  }
  if (record.expiresAt < new Date()) {
    return { ok: false, status: 410, error: 'OTP expired after 1 minute. Please click Resend OTP.' };
  }
  if (!verifyOtpHash(otp, record.otpHash)) {
    return { ok: false, status: 400, error: 'Invalid OTP code. Please check your email and try again.' };
  }

  await EmailOtp.deleteOne({ _id: record._id });
  return { ok: true, email: normalizedEmail };
}

export function signEmailSession({ email, scope }) {
  const payload = {
    email: email.trim().toLowerCase(),
    scope,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyEmailSession(token, expectedScope) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.email || payload.scope !== expectedScope) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function requireEmailSession(scope) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const session = verifyEmailSession(token, scope);
    if (!session) {
      return res.status(401).json({ error: 'Email OTP verification required or session expired. Please verify again.' });
    }
    req.verifiedEmail = session.email;
    next();
  };
}
