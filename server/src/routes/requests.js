import crypto from 'node:crypto';
import express from 'express';
import { Donor, BLOOD_GROUPS } from '../models/Donor.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { RewardTransaction } from '../models/RewardTransaction.js';
import {
  buildBloodRequestEmail,
  buildDonorAcceptedEmail,
  buildEmailAuthOtpEmail,
  buildRewardCreditedEmail,
  sendEmail,
} from '../config/mailer.js';
import {
  createEmailOtpRecord,
  isValidEmail,
  OTP_TTL_SECONDS,
  requireEmailSession,
  signEmailSession,
  verifyEmailOtpRecord,
} from '../utils/emailAuth.js';

const router = express.Router();

function formatRequestForRequester(bloodRequest) {
  const donor = bloodRequest.donorId;
  const contactUnlocked = ['accepted', 'claim_pending', 'completed'].includes(bloodRequest.status);

  return {
    id: bloodRequest._id.toString(),
    requesterName: bloodRequest.requesterName,
    requesterEmail: bloodRequest.requesterEmail,
    bloodGroupNeeded: bloodRequest.bloodGroupNeeded,
    unitsNeeded: bloodRequest.unitsNeeded,
    urgency: bloodRequest.urgency,
    hospitalOrLocation: bloodRequest.hospitalOrLocation,
    message: bloodRequest.message,
    status: bloodRequest.status,
    rewardPointsAwarded: bloodRequest.rewardPointsAwarded || 0,
    potentialRewardPoints: bloodRequest.urgency === 'critical' ? 150 : 100,
    createdAt: bloodRequest.createdAt,
    respondedAt: bloodRequest.respondedAt,
    donationClaimedAt: bloodRequest.donationClaimedAt,
    completedAt: bloodRequest.completedAt,
    donor: donor ? donor.toPublicProfile() : null,
    donorContact:
      contactUnlocked && donor
        ? {
            name: donor.name,
            email: donor.email,
            phone: donor.phone || null,
            bloodGroup: donor.bloodGroup,
            city: donor.city,
            area: donor.area,
          }
        : null,
  };
}

/**
 * POST /api/requests
 * Requester contacts a donor. Emails the donor with the requester's details
 * and a unique Yes/No response link. Donor contact details remain hidden.
 */
router.post('/', async (req, res, next) => {
  try {
    const {
      donorId,
      requesterName,
      requesterEmail,
      requesterPhone = '',
      bloodGroupNeeded,
      unitsNeeded = 1,
      urgency = 'urgent',
      hospitalOrLocation,
      message = '',
    } = req.body;

    if (!donorId) {
      return res.status(400).json({ error: 'A target donor must be selected.' });
    }
    if (!requesterName || !requesterName.trim()) {
      return res.status(400).json({ error: 'Your name is required.' });
    }
    if (!isValidEmail(requesterEmail)) {
      return res.status(400).json({ error: 'A valid email address is required so the donor can reply.' });
    }
    if (!BLOOD_GROUPS.includes(bloodGroupNeeded)) {
      return res.status(400).json({ error: 'Please select a valid blood group needed.' });
    }
    if (!hospitalOrLocation || !hospitalOrLocation.trim()) {
      return res.status(400).json({ error: 'Hospital or location is required.' });
    }

    const donor = await Donor.findOne({ _id: donorId, isVerified: true });
    if (!donor) {
      return res.status(404).json({ error: 'Verified donor not found.' });
    }

    const normalizedRequesterEmail = requesterEmail.trim().toLowerCase();
    if (normalizedRequesterEmail === donor.email) {
      return res.status(400).json({
        error: 'You cannot send a blood request to your own donor email address.',
      });
    }

    const responseToken = crypto.randomBytes(24).toString('hex');
    const trackingToken = crypto.randomBytes(16).toString('hex');

    const bloodRequest = await BloodRequest.create({
      donorId: donor._id,
      requesterName: requesterName.trim(),
      requesterEmail: normalizedRequesterEmail,
      requesterPhone: requesterPhone ? requesterPhone.trim() : '',
      bloodGroupNeeded,
      unitsNeeded: Math.min(Math.max(Number(unitsNeeded) || 1, 1), 10),
      urgency: ['critical', 'urgent', 'standard'].includes(urgency) ? urgency : 'urgent',
      hospitalOrLocation: hospitalOrLocation.trim(),
      message: message ? message.trim() : '',
      status: 'pending',
      responseToken,
      trackingToken,
    });

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const respondUrl = `${clientUrl}/respond/${responseToken}`;
    const trackingUrl = `${clientUrl}/track`;

    const emailContent = buildBloodRequestEmail({
      donorName: donor.name,
      requesterName: bloodRequest.requesterName,
      requesterEmail: bloodRequest.requesterEmail,
      requesterPhone: bloodRequest.requesterPhone,
      bloodGroupNeeded: bloodRequest.bloodGroupNeeded,
      unitsNeeded: bloodRequest.unitsNeeded,
      urgency: bloodRequest.urgency,
      hospitalOrLocation: bloodRequest.hospitalOrLocation,
      message: bloodRequest.message,
      respondUrl,
    });

    const mailResult = await sendEmail({
      to: donor.email,
      ...emailContent,
      meta: {
        type: 'blood_request',
        donorName: donor.name,
        requesterName: bloodRequest.requesterName,
        respondUrl,
        actionUrl: respondUrl,
      },
    });

    return res.status(201).json({
      message: `Email notification sent to ${donor.name}. Track status anytime on Track Request using ${normalizedRequesterEmail}.`,
      request: {
        id: bloodRequest._id.toString(),
        status: bloodRequest.status,
        requesterEmail: normalizedRequesterEmail,
        trackingUrl,
        donor: donor.toPublicProfile(),
        createdAt: bloodRequest.createdAt,
      },
      mailMode: mailResult.mode,
      ...(mailResult.mode === 'demo' || mailResult.mode === 'ethereal'
        ? { demoRespondUrl: respondUrl }
        : {}),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/requests/respond/:responseToken
 * Lets the donor view the request details before saying Yes or No.
 */
router.get('/respond/:responseToken', async (req, res, next) => {
  try {
    const bloodRequest = await BloodRequest.findOne({
      responseToken: req.params.responseToken,
    }).populate('donorId', 'name bloodGroup city area availabilityStatus');

    if (!bloodRequest) {
      return res.status(404).json({ error: 'Blood request not found or link is invalid.' });
    }

    return res.json({
      request: {
        id: bloodRequest._id.toString(),
        requesterName: bloodRequest.requesterName,
        requesterEmail: bloodRequest.requesterEmail,
        requesterPhone: bloodRequest.requesterPhone,
        bloodGroupNeeded: bloodRequest.bloodGroupNeeded,
        unitsNeeded: bloodRequest.unitsNeeded,
        urgency: bloodRequest.urgency,
        hospitalOrLocation: bloodRequest.hospitalOrLocation,
        message: bloodRequest.message,
        status: bloodRequest.status,
        respondedAt: bloodRequest.respondedAt,
        createdAt: bloodRequest.createdAt,
        donorSummary: bloodRequest.donorId
          ? {
              name: bloodRequest.donorId.name,
              bloodGroup: bloodRequest.donorId.bloodGroup,
              city: bloodRequest.donorId.city,
              area: bloodRequest.donorId.area,
            }
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/requests/respond/:responseToken
 * Donor says Yes ('accepted') or No ('declined').
 * If Yes, emails the donor's contact details to the requester.
 */
router.post('/respond/:responseToken', async (req, res, next) => {
  try {
    const { decision } = req.body;
    if (!['accepted', 'declined'].includes(decision)) {
      return res.status(400).json({ error: "Decision must be 'accepted' or 'declined'." });
    }

    const bloodRequest = await BloodRequest.findOne({
      responseToken: req.params.responseToken,
    }).populate('donorId');

    if (!bloodRequest) {
      return res.status(404).json({ error: 'Blood request not found or link is invalid.' });
    }

    if (bloodRequest.status !== 'pending') {
      return res.status(409).json({
        error: `This request has already been marked as ${bloodRequest.status}.`,
        status: bloodRequest.status,
      });
    }

    bloodRequest.status = decision;
    bloodRequest.respondedAt = new Date();
    await bloodRequest.save();

    const donor = bloodRequest.donorId;
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const trackingUrl = `${clientUrl}/track`;

    if (decision === 'accepted' && donor) {
      const emailContent = buildDonorAcceptedEmail({
        requesterName: bloodRequest.requesterName,
        donorName: donor.name,
        donorEmail: donor.email,
        donorPhone: donor.phone,
        donorBloodGroup: donor.bloodGroup,
        donorCity: donor.city,
        donorArea: donor.area,
        hospitalOrLocation: bloodRequest.hospitalOrLocation,
        trackingUrl,
      });

      const mailResult = await sendEmail({
        to: bloodRequest.requesterEmail,
        ...emailContent,
        meta: {
          type: 'donor_accepted',
          donorName: donor.name,
          requesterName: bloodRequest.requesterName,
          trackingUrl,
          actionUrl: trackingUrl,
        },
      });

      return res.json({
        message: `Thank you! Your contact details have been emailed to ${bloodRequest.requesterName}.`,
        status: bloodRequest.status,
        mailMode: mailResult.mode,
      });
    }

    return res.json({
      message: 'Response recorded. Your contact details were NOT shared.',
      status: bloodRequest.status,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/requests/track/send-otp
 * Sends a 6-digit OTP (1-min expiry) so a requester can securely view their request list.
 */
router.post('/track/send-otp', async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const { email: normalizedEmail, otp, expiresAt } = await createEmailOtpRecord({
      email,
      purpose: 'track',
    });

    const emailContent = buildEmailAuthOtpEmail({
      purposeLabel: 'Request Tracking',
      otp,
      expiresInSeconds: OTP_TTL_SECONDS,
    });

    const mailResult = await sendEmail({
      to: normalizedEmail,
      ...emailContent,
      meta: {
        type: 'track_otp',
        otp,
      },
    });

    return res.json({
      message: `A 6-digit verification OTP was sent to ${normalizedEmail}.`,
      email: normalizedEmail,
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
 * POST /api/requests/track/verify-otp
 * Verifies the 6-digit OTP and returns a short-lived session token for /my-requests.
 */
router.post('/track/verify-otp', async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Valid email is required.' });
    }
    if (!otp || !/^\d{6}$/.test(String(otp).trim())) {
      return res.status(400).json({ error: 'Please enter the 6-digit OTP code.' });
    }

    const check = await verifyEmailOtpRecord({ email, purpose: 'track', otp });
    if (!check.ok) {
      return res.status(check.status).json({ error: check.error });
    }

    const sessionToken = signEmailSession({ email: check.email, scope: 'track' });
    return res.json({
      message: 'Email verified!',
      email: check.email,
      sessionToken,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/requests/my-requests
 * OTP-authenticated list of all blood requests sent by the verified requester email.
 */
router.get('/my-requests', requireEmailSession('track'), async (req, res, next) => {
  try {
    const requests = await BloodRequest.find({
      requesterEmail: req.verifiedEmail,
    })
      .populate('donorId')
      .sort({ createdAt: -1 });

    return res.json({
      email: req.verifiedEmail,
      count: requests.length,
      requests: requests.map(formatRequestForRequester),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/requests/:requestId/approve-donation
 * OTP-authenticated requester confirms blood was received and awards reward points to the donor.
 */
router.post('/:requestId/approve-donation', requireEmailSession('track'), async (req, res, next) => {
  try {
    const existing = await BloodRequest.findOne({
      _id: req.params.requestId,
      requesterEmail: req.verifiedEmail,
    });

    if (!existing) {
      return res.status(404).json({ error: 'Blood request not found for your email.' });
    }

    if (existing.status === 'completed') {
      return res.status(409).json({ error: 'This donation has already been confirmed and rewarded.' });
    }
    if (!['accepted', 'claim_pending'].includes(existing.status)) {
      return res.status(400).json({ error: 'Only accepted donations can be confirmed and rewarded.' });
    }

    const pointsToAward = existing.urgency === 'critical' ? 150 : 100;

    // Atomic transition so double-clicks cannot double-credit points
    const updatedRequest = await BloodRequest.findOneAndUpdate(
      {
        _id: existing._id,
        requesterEmail: req.verifiedEmail,
        status: { $in: ['accepted', 'claim_pending'] },
      },
      {
        $set: {
          status: 'completed',
          completedAt: new Date(),
          rewardPointsAwarded: pointsToAward,
        },
      },
      { new: true }
    );

    if (!updatedRequest) {
      return res.status(409).json({ error: 'This donation was already confirmed.' });
    }

    const donor = await Donor.findByIdAndUpdate(
      updatedRequest.donorId,
      {
        $inc: { rewardPoints: pointsToAward, totalDonations: 1 },
        $set: { lastDonated: new Date() },
      },
      { new: true }
    );

    if (donor) {
      await RewardTransaction.create({
        donorId: donor._id,
        donorEmail: donor.email,
        type: 'credit',
        category: 'donation_reward',
        title: `Blood donation for ${updatedRequest.requesterName} (${updatedRequest.bloodGroupNeeded})`,
        points: pointsToAward,
        rupeeValue: pointsToAward,
        requestId: updatedRequest._id,
      });

      const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
      const rewardsUrl = `${clientUrl}/rewards`;
      const emailContent = buildRewardCreditedEmail({
        donorName: donor.name,
        pointsAwarded: pointsToAward,
        totalPoints: donor.rewardPoints,
        requesterName: updatedRequest.requesterName,
        hospitalOrLocation: updatedRequest.hospitalOrLocation,
        rewardsUrl,
      });

      await sendEmail({
        to: donor.email,
        ...emailContent,
        meta: {
          type: 'reward_credited',
          donorName: donor.name,
          pointsAwarded: pointsToAward,
          actionUrl: rewardsUrl,
        },
      });
    }

    const populated = await BloodRequest.findById(updatedRequest._id).populate('donorId');
    return res.json({
      message: `Donation confirmed! ${donor ? donor.name : 'The donor'} received +${pointsToAward} reward points.`,
      pointsAwarded: pointsToAward,
      request: formatRequestForRequester(populated),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
