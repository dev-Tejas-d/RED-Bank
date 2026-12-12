import crypto from 'node:crypto';
import express from 'express';
import { Donor, BLOOD_GROUPS } from '../models/Donor.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { buildDonorVerificationEmail, sendEmail } from '../config/mailer.js';
import { haversineDistanceKm, resolveLocationToCoords, reverseGeocodeCoords } from '../utils/geo.js';
import { getAllowedDonorBloodGroups } from '../utils/bloodCompatibility.js';

const router = express.Router();

const OTP_TTL_SECONDS = 60;

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

function verifyOtpHash(inputOtp, storedHash) {
  if (!storedHash || !inputOtp) return false;
  const candidate = Buffer.from(hashOtp(inputOtp), 'hex');
  const expected = Buffer.from(storedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

async function issueAndSendDonorOtp(donor) {
  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000);

  donor.verificationOtpHash = hashOtp(otp);
  donor.verificationOtpExpires = expiresAt;
  await donor.save();

  const emailContent = buildDonorVerificationEmail({
    donorName: donor.name,
    bloodGroup: donor.bloodGroup,
    otp,
    expiresInSeconds: OTP_TTL_SECONDS,
  });

  const mailResult = await sendEmail({
    to: donor.email,
    ...emailContent,
    meta: {
      type: 'donor_otp',
      donorName: donor.name,
      otp,
    },
  });

  return { otp, expiresAt, mailResult };
}

/**
 * POST /api/donors/register
 * Registers a new donor (no login required) and sends a 6-digit OTP via Nodemailer (1-min expiry).
 */
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, phone = '', bloodGroup, city, area = '', lat, lng, lastDonated, availabilityStatus = 'available' } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Name is required.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }
    if (!BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({ error: `Blood group must be one of: ${BLOOD_GROUPS.join(', ')}` });
    }
    if (!city || !city.trim()) {
      return res.status(400).json({ error: 'City or location is required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await Donor.findOne({ email: normalizedEmail });

    if (existing && existing.isVerified) {
      return res.status(409).json({
        error: 'A verified donor with this email is already registered on redBank.',
      });
    }

    let resolvedLat = Number(lat);
    let resolvedLng = Number(lng);

    if (!Number.isFinite(resolvedLat) || !Number.isFinite(resolvedLng)) {
      const searchPlace = area ? `${area}, ${city}` : city;
      const geocoded = (await resolveLocationToCoords(searchPlace)) || (await resolveLocationToCoords(city));
      if (geocoded) {
        resolvedLat = geocoded.lat;
        resolvedLng = geocoded.lng;
      } else {
        // Fallback coordinates if city is completely unknown offline
        resolvedLat = 12.9716;
        resolvedLng = 77.5946;
      }
    }

    const donorPayload = {
      name: name.trim(),
      email: normalizedEmail,
      phone: phone ? phone.trim() : '',
      bloodGroup,
      city: city.trim(),
      area: area ? area.trim() : '',
      location: {
        type: 'Point',
        coordinates: [resolvedLng, resolvedLat],
      },
      lastDonated: lastDonated ? new Date(lastDonated) : null,
      availabilityStatus: ['available', 'busy', 'unavailable'].includes(availabilityStatus)
        ? availabilityStatus
        : 'available',
      isVerified: false,
    };

    let donor;
    if (existing) {
      Object.assign(existing, donorPayload);
      donor = await existing.save();
    } else {
      donor = await Donor.create(donorPayload);
    }

    const { otp, expiresAt, mailResult } = await issueAndSendDonorOtp(donor);

    return res.status(201).json({
      message: `A 6-digit verification OTP has been sent to ${donor.email}. It expires in 1 minute.`,
      email: donor.email,
      expiresInSeconds: OTP_TTL_SECONDS,
      expiresAt: expiresAt.toISOString(),
      donor: donor.toPublicProfile(),
      mailMode: mailResult.mode,
      ...(mailResult.previewUrl ? { etherealPreviewUrl: mailResult.previewUrl } : {}),
      ...(mailResult.mode === 'demo' || mailResult.mode === 'ethereal' ? { demoOtp: otp } : {}),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/donors/verify-otp
 * Verifies the 6-digit OTP sent to the donor's email within the 1-minute window.
 */
router.post('/verify-otp', async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Valid email is required.' });
    }
    if (!otp || !/^\d{6}$/.test(String(otp).trim())) {
      return res.status(400).json({ error: 'Please enter the 6-digit OTP code.' });
    }

    const donor = await Donor.findOne({ email: email.trim().toLowerCase() });
    if (!donor) {
      return res.status(404).json({ error: 'No donor registration found for this email.' });
    }
    if (donor.isVerified) {
      return res.json({
        message: 'Your donor profile is already verified!',
        donor: donor.toPublicProfile(),
      });
    }
    if (!donor.verificationOtpHash || !donor.verificationOtpExpires) {
      return res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
    }
    if (donor.verificationOtpExpires < new Date()) {
      return res.status(410).json({ error: 'OTP expired after 1 minute. Please click Resend OTP.' });
    }
    if (!verifyOtpHash(otp, donor.verificationOtpHash)) {
      return res.status(400).json({ error: 'Invalid OTP code. Please check your email and try again.' });
    }

    donor.isVerified = true;
    donor.verificationOtpHash = null;
    donor.verificationOtpExpires = null;
    await donor.save();

    return res.json({
      message: 'Email verified! Your donor profile is now active and you will receive email alerts when blood is needed nearby.',
      donor: donor.toPublicProfile(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/donors/resend-otp
 * Issues a fresh 6-digit OTP with a new 1-minute timer.
 */
router.post('/resend-otp', async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Valid email is required.' });
    }

    const donor = await Donor.findOne({ email: email.trim().toLowerCase() });
    if (!donor) {
      return res.status(404).json({ error: 'No donor registration found for this email.' });
    }
    if (donor.isVerified) {
      return res.status(409).json({ error: 'This donor profile is already verified.' });
    }

    const { otp, expiresAt, mailResult } = await issueAndSendDonorOtp(donor);

    return res.json({
      message: `A new 6-digit OTP has been sent to ${donor.email}.`,
      email: donor.email,
      expiresInSeconds: OTP_TTL_SECONDS,
      expiresAt: expiresAt.toISOString(),
      mailMode: mailResult.mode,
      ...(mailResult.previewUrl ? { etherealPreviewUrl: mailResult.previewUrl } : {}),
      ...(mailResult.mode === 'demo' || mailResult.mode === 'ethereal' ? { demoOtp: otp } : {}),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/donors/nearby
 * Returns nearest verified donors WITHOUT exposing contact details (email/phone).
 */
router.get('/nearby', async (req, res, next) => {
  try {
    const { location = '', lat, lng, bloodGroup = '', compatible = 'false', radiusKm = '50' } = req.query;

    const parsedRadius = Math.min(Math.max(Number(radiusKm) || 50, 1), 5000);
    const includeCompatible = compatible === 'true';

    const filter = {
      isVerified: true,
      availabilityStatus: { $ne: 'unavailable' },
    };

    if (bloodGroup && BLOOD_GROUPS.includes(bloodGroup)) {
      const allowedGroups = getAllowedDonorBloodGroups(bloodGroup, includeCompatible);
      filter.bloodGroup = { $in: allowedGroups };
    }

    let searchLat = lat !== undefined && lat !== '' ? Number(lat) : NaN;
    let searchLng = lng !== undefined && lng !== '' ? Number(lng) : NaN;
    let resolvedLabel = location ? String(location).trim() : '';

    if ((!Number.isFinite(searchLat) || !Number.isFinite(searchLng)) && resolvedLabel) {
      const geocoded = await resolveLocationToCoords(resolvedLabel);
      if (geocoded) {
        searchLat = geocoded.lat;
        searchLng = geocoded.lng;
        resolvedLabel = geocoded.label || resolvedLabel;
      }
    }

    // If we have coordinates, sort all matching verified donors by distance
    if (Number.isFinite(searchLat) && Number.isFinite(searchLng)) {
      const donors = await Donor.find(filter);

      const withDistances = donors
        .map((donor) => {
          const [donorLng, donorLat] = donor.location.coordinates;
          const dist = haversineDistanceKm(searchLat, searchLng, donorLat, donorLng);
          return { donor, dist };
        })
        .filter((item) => item.dist <= parsedRadius)
        .sort((a, b) => a.dist - b.dist);

      return res.json({
        searchCenter: {
          lat: searchLat,
          lng: searchLng,
          label: resolvedLabel || 'Your Location',
        },
        radiusKm: parsedRadius,
        count: withDistances.length,
        donors: withDistances.map(({ donor, dist }) => donor.toPublicProfile(dist)),
      });
    }

    // Fallback: text search on city / area if coordinates couldn't be resolved
    if (resolvedLabel) {
      const safePattern = resolvedLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(safePattern, 'i');
      filter.$or = [{ city: regex }, { area: regex }];
    }

    const donors = await Donor.find(filter).sort({ createdAt: -1 }).limit(50);

    return res.json({
      searchCenter: resolvedLabel ? { label: resolvedLabel } : null,
      radiusKm: parsedRadius,
      count: donors.length,
      donors: donors.map((d) => d.toPublicProfile(null)),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/donors/reverse-geocode?lat=...&lng=...
 * Converts GPS coordinates into readable city and neighborhood/area names.
 */
router.get('/reverse-geocode', async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
    }

    const result = await reverseGeocodeCoords(lat, lng);
    return res.json(result || { city: '', area: '', label: '' });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/donors/stats
 * Aggregate platform stats for the homepage.
 */
router.get('/stats', async (req, res, next) => {
  try {
    const [verifiedDonors, cities, acceptedRequests] = await Promise.all([
      Donor.countDocuments({ isVerified: true }),
      Donor.distinct('city', { isVerified: true }),
      BloodRequest.countDocuments({ status: 'accepted' }),
    ]);

    return res.json({
      verifiedDonors,
      citiesCovered: cities.length,
      livesConnected: acceptedRequests,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
