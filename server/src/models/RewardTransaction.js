import mongoose from 'mongoose';

const rewardTransactionSchema = new mongoose.Schema(
  {
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donor',
      required: true,
      index: true,
    },
    donorEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      enum: ['credit', 'redeem'],
    },
    category: {
      type: String,
      required: true,
      enum: ['donation_reward', 'upi_reimbursement', 'voucher', 'charity'],
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    points: {
      type: Number,
      required: true,
      min: 1,
    },
    rupeeValue: {
      type: Number,
      default: 0,
    },
    payoutTarget: {
      type: String,
      default: '',
      trim: true,
    },
    referenceCode: {
      type: String,
      default: '',
      trim: true,
    },
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
      default: null,
    },
  },
  { timestamps: true }
);

export const RewardTransaction = mongoose.model('RewardTransaction', rewardTransactionSchema);
