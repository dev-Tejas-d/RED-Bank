import mongoose from 'mongoose';
import { BLOOD_GROUPS } from './Donor.js';

const bloodRequestSchema = new mongoose.Schema(
  {
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donor',
      required: true,
      index: true,
    },
    requesterName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    requesterEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    requesterPhone: {
      type: String,
      trim: true,
      default: '',
    },
    bloodGroupNeeded: {
      type: String,
      required: true,
      enum: BLOOD_GROUPS,
    },
    unitsNeeded: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
    },
    urgency: {
      type: String,
      enum: ['critical', 'urgent', 'standard'],
      default: 'urgent',
    },
    hospitalOrLocation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'claim_pending', 'completed'],
      default: 'pending',
      index: true,
    },
    responseToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    trackingToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    donationClaimedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    rewardPointsAwarded: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

export const BloodRequest = mongoose.model('BloodRequest', bloodRequestSchema);
