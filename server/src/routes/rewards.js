import crypto from 'node:crypto';
import express from 'express';
import { Donor, getDonorTier } from '../models/Donor.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { RewardTransaction } from '../models/RewardTransaction.js';
import {
  buildDonationClaimEmail,
  buildEmailAuthOtpEmail,
  buildRewardRedeemedEmail,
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

export const REWARD_CATALOG = [
  {
    id: 'upi-travel-100',
    title: 'Travel & Refreshment Reimbursement (₹100)',
    description: 'Instant UPI reimbursement to cover local cab/metro travel and post-donation refreshments.',
    points: 100,
    rupeeValue: 100,
    category: 'upi_reimbursement',
    requiresUpi: true,
    badge: 'Popular',
  },
  {
    id: 'upi-travel-250',
    title: 'Travel & Refreshment Reimbursement (₹250)',
    description: 'Direct UPI reimbursement for longer hospital commutes and recovery meals.',
    points: 250,
    rupeeValue: 250,
    category: 'upi_reimbursement',
    requiresUpi: true,
    badge: 'Best Value',
  },
  {
    id: 'health-checkup-150',
    title: 'Preventive Health & Hemoglobin Checkup Voucher',
    description: 'Complimentary partner clinic wellness & CBC screening voucher.',
    points: 150,
    rupeeValue: 300,
    category: 'voucher',
    requiresUpi: false,
    badge: 'Wellness',
  },
  {
    id: 'pharmacy-100',
    title: 'Pharmacy & Nutrition Coupon (₹150)',
    description: 'Redeemable voucher for iron supplements, electrolytes, and pharmacy essentials.',
    points: 100,
    rupeeValue: 150,
    category: 'voucher',
    requiresUpi: false,
    badge: 'Partner Perk',
  },
  {
    id: 'charity-camp-100',
    title: 'Sponsor a Community Blood Camp Kit',
    description: 'Convert your points into a donation supporting local blood collection kits.',
    points: 100,
    rupeeValue: 100,
    category: 'charity',
    requiresUpi: false,
    badge: 'Give Back',
  },
];

function generateReferenceCode(category) {
  const prefix =
    category === 'upi_reimbursement' ? 'UPI-RB' : category === 'charity' ? 'CAMP-RB' : 'PERK-RB';
  return `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

/**
 * GET /api/rewards/catalog
 * Public list of redeemable reimbursements and partner perks.
 */
router.get('/catalog', (req, res) => {
  res.json({ catalog: REWARD_CATALOG });
});

/**
 * POST /api/rewards/send-otp
 * Sends a 6-digit OTP (1-min expiry) to a verified donor email to open their Rewards wallet.
 */
router.post('/send-otp', async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid donor email address.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const donor = await Donor.findOne({ email: normalizedEmail, isVerified: true });
    if (!donor) {
      return res.status(404).json({
        error: 'No verified donor profile found with this email. Register as a donor first.',
      });
    }

    const { otp, expiresAt } = await createEmailOtpRecord({
      email: normalizedEmail,
      purpose: 'rewards',
    });

    const emailContent = buildEmailAuthOtpEmail({
      purposeLabel: 'Donor Rewards Wallet',
      otp,
      expiresInSeconds: OTP_TTL_SECONDS,
    });

    const mailResult = await sendEmail({
      to: normalizedEmail,
      ...emailContent,
      meta: {
        type: 'rewards_otp',
        donorName: donor.name,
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
 * POST /api/rewards/verify-otp
 * Verifies the 6-digit OTP and returns a short-lived session token for Donor Rewards.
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

    const check = await verifyEmailOtpRecord({ email, purpose: 'rewards', otp });
    if (!check.ok) {
      return res.status(check.status).json({ error: check.error });
    }

    const sessionToken = signEmailSession({ email: check.email, scope: 'rewards' });
    return res.json({
      message: 'Donor email verified!',
      email: check.email,
      sessionToken,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/rewards/dashboard
 * OTP-authenticated donor wallet: points balance, donations list, and transaction history.
 */
router.get('/dashboard', requireEmailSession('rewards'), async (req, res, next) => {
  try {
    const donor = await Donor.findOne({ email: req.verifiedEmail, isVerified: true });
    if (!donor) {
      return res.status(404).json({ error: 'Verified donor profile not found.' });
    }

    const [donations, transactions] = await Promise.all([
      BloodRequest.find({
        donorId: donor._id,
        status: { $in: ['accepted', 'claim_pending', 'completed'] },
      }).sort({ updatedAt: -1 }),
      RewardTransaction.find({ donorId: donor._id }).sort({ createdAt: -1 }).limit(30),
    ]);

    return res.json({
      donor: {
        id: donor._id.toString(),
        name: donor.name,
        email: donor.email,
        bloodGroup: donor.bloodGroup,
        city: donor.city,
        area: donor.area,
        rewardPoints: donor.rewardPoints || 0,
        totalDonations: donor.totalDonations || 0,
        tier: getDonorTier(donor.totalDonations || 0),
      },
      catalog: REWARD_CATALOG,
      donations: donations.map((d) => ({
        id: d._id.toString(),
        requesterName: d.requesterName,
        bloodGroupNeeded: d.bloodGroupNeeded,
        hospitalOrLocation: d.hospitalOrLocation,
        urgency: d.urgency,
        status: d.status,
        potentialPoints: d.urgency === 'critical' ? 150 : 100,
        rewardPointsAwarded: d.rewardPointsAwarded || 0,
        respondedAt: d.respondedAt,
        donationClaimedAt: d.donationClaimedAt,
        completedAt: d.completedAt,
      })),
      transactions: transactions.map((t) => ({
        id: t._id.toString(),
        type: t.type,
        category: t.category,
        title: t.title,
        points: t.points,
        rupeeValue: t.rupeeValue,
        payoutTarget: t.payoutTarget,
        referenceCode: t.referenceCode,
        createdAt: t.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/rewards/claim-donation/:requestId
 * Donor marks an accepted donation as given and requests requester approval for points.
 */
router.post('/claim-donation/:requestId', requireEmailSession('rewards'), async (req, res, next) => {
  try {
    const donor = await Donor.findOne({ email: req.verifiedEmail, isVerified: true });
    if (!donor) {
      return res.status(404).json({ error: 'Verified donor not found.' });
    }

    const bloodRequest = await BloodRequest.findOneAndUpdate(
      {
        _id: req.params.requestId,
        donorId: donor._id,
        status: 'accepted',
      },
      {
        $set: {
          status: 'claim_pending',
          donationClaimedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!bloodRequest) {
      return res.status(400).json({
        error: 'Only accepted requests that have not yet been claimed or completed can be submitted for approval.',
      });
    }

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const trackUrl = `${clientUrl}/track`;
    const emailContent = buildDonationClaimEmail({
      requesterName: bloodRequest.requesterName,
      donorName: donor.name,
      bloodGroup: donor.bloodGroup,
      hospitalOrLocation: bloodRequest.hospitalOrLocation,
      trackUrl,
    });

    await sendEmail({
      to: bloodRequest.requesterEmail,
      ...emailContent,
      meta: {
        type: 'donation_claim',
        donorName: donor.name,
        requesterName: bloodRequest.requesterName,
        actionUrl: trackUrl,
      },
    });

    return res.json({
      message: `Approval request emailed to ${bloodRequest.requesterName}. Once they confirm blood received, your points will be credited.`,
      donation: {
        id: bloodRequest._id.toString(),
        status: bloodRequest.status,
        donationClaimedAt: bloodRequest.donationClaimedAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/rewards/redeem
 * OTP-authenticated donor redeems points for UPI travel/refreshment reimbursement or partner vouchers.
 */
router.post('/redeem', requireEmailSession('rewards'), async (req, res, next) => {
  try {
    const { catalogId, upiId = '' } = req.body;
    const item = REWARD_CATALOG.find((entry) => entry.id === catalogId);
    if (!item) {
      return res.status(400).json({ error: 'Selected reward option was not found.' });
    }

    const trimmedUpi = String(upiId || '').trim();
    if (item.requiresUpi && !/^[\w.\-]{2,}@[\w]{2,}$/.test(trimmedUpi)) {
      return res.status(400).json({
        error: 'Please enter a valid UPI ID (for example, name@okicici or 9876543210@ybl).',
      });
    }

    const donor = await Donor.findOneAndUpdate(
      {
        email: req.verifiedEmail,
        isVerified: true,
        rewardPoints: { $gte: item.points },
      },
      {
        $inc: { rewardPoints: -item.points },
      },
      { new: true }
    );

    if (!donor) {
      return res.status(400).json({
        error: `Insufficient reward points. You need ${item.points} pts to redeem "${item.title}".`,
      });
    }

    const referenceCode = generateReferenceCode(item.category);
    const tx = await RewardTransaction.create({
      donorId: donor._id,
      donorEmail: donor.email,
      type: 'redeem',
      category: item.category,
      title: item.title,
      points: item.points,
      rupeeValue: item.rupeeValue,
      payoutTarget: item.requiresUpi ? trimmedUpi : donor.email,
      referenceCode,
    });

    const emailContent = buildRewardRedeemedEmail({
      donorName: donor.name,
      itemTitle: item.title,
      pointsSpent: item.points,
      remainingPoints: donor.rewardPoints,
      referenceCode,
      category: item.category === 'upi_reimbursement' ? 'UPI Travel & Refreshment Reimbursement' : 'Partner Perk / Voucher',
      payoutTarget: item.requiresUpi ? trimmedUpi : donor.email,
    });

    await sendEmail({
      to: donor.email,
      ...emailContent,
      meta: {
        type: 'reward_redeemed',
        donorName: donor.name,
        referenceCode,
      },
    });

    return res.json({
      message: `Redeemed "${item.title}"! Reference code: ${referenceCode}`,
      remainingPoints: donor.rewardPoints,
      transaction: {
        id: tx._id.toString(),
        type: tx.type,
        category: tx.category,
        title: tx.title,
        points: tx.points,
        rupeeValue: tx.rupeeValue,
        payoutTarget: tx.payoutTarget,
        referenceCode: tx.referenceCode,
        createdAt: tx.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
