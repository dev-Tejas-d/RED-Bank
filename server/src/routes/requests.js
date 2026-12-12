import crypto from 'node:crypto';
import express from 'express';
import { Donor, BLOOD_GROUPS } from '../models/Donor.js';
import { BloodRequest } from '../models/BloodRequest.js';
import {
  buildBloodRequestEmail,
  buildDonorAcceptedEmail,
  sendEmail,
} from '../config/mailer.js';

const router = express.Router();

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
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

    const responseToken = crypto.randomBytes(24).toString('hex');
    const trackingToken = crypto.randomBytes(16).toString('hex');

    const bloodRequest = await BloodRequest.create({
      donorId: donor._id,
      requesterName: requesterName.trim(),
      requesterEmail: requesterEmail.trim().toLowerCase(),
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
    const trackingUrl = `${clientUrl}/track/${trackingToken}`;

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
      message: `Email notification sent to ${donor.name}. Their contact details remain hidden until they accept.`,
      request: {
        id: bloodRequest._id.toString(),
        status: bloodRequest.status,
        trackingToken,
        trackingUrl,
        donor: donor.toPublicProfile(),
        createdAt: bloodRequest.createdAt,
      },
      mailMode: mailResult.mode,
      ...(mailResult.mode === 'demo' ? { demoRespondUrl: respondUrl } : {}),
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
    const trackingUrl = `${clientUrl}/track/${bloodRequest.trackingToken}`;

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
 * GET /api/requests/track/:trackingToken
 * Requester checks status without login.
 * Donor contact details (email, phone) are ONLY revealed if status === 'accepted'.
 */
router.get('/track/:trackingToken', async (req, res, next) => {
  try {
    const bloodRequest = await BloodRequest.findOne({
      trackingToken: req.params.trackingToken,
    }).populate('donorId');

    if (!bloodRequest) {
      return res.status(404).json({ error: 'Tracking ID not found.' });
    }

    const donor = bloodRequest.donorId;
    const isAccepted = bloodRequest.status === 'accepted';

    return res.json({
      request: {
        id: bloodRequest._id.toString(),
        trackingToken: bloodRequest.trackingToken,
        requesterName: bloodRequest.requesterName,
        bloodGroupNeeded: bloodRequest.bloodGroupNeeded,
        unitsNeeded: bloodRequest.unitsNeeded,
        urgency: bloodRequest.urgency,
        hospitalOrLocation: bloodRequest.hospitalOrLocation,
        status: bloodRequest.status,
        createdAt: bloodRequest.createdAt,
        respondedAt: bloodRequest.respondedAt,
        donor: donor ? donor.toPublicProfile() : null,
        donorContact:
          isAccepted && donor
            ? {
                name: donor.name,
                email: donor.email,
                phone: donor.phone || null,
                bloodGroup: donor.bloodGroup,
                city: donor.city,
                area: donor.area,
              }
            : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
