import mongoose from 'mongoose';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const donorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    bloodGroup: {
      type: String,
      required: true,
      enum: BLOOD_GROUPS,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    area: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        // GeoJSON order: [longitude, latitude]
        type: [Number],
        required: true,
      },
    },
    lastDonated: {
      type: Date,
      default: null,
    },
    availabilityStatus: {
      type: String,
      enum: ['available', 'busy', 'unavailable'],
      default: 'available',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    verificationOtpHash: {
      type: String,
      default: null,
    },
    verificationOtpExpires: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

donorSchema.index({ location: '2dsphere' });
donorSchema.index({ bloodGroup: 1, isVerified: 1, availabilityStatus: 1 });

/**
 * Returns strictly public donor fields.
 * Contact details (email, phone) are NEVER included here.
 */
donorSchema.methods.toPublicProfile = function toPublicProfile(distanceKm = null) {
  return {
    id: this._id.toString(),
    name: this.name,
    bloodGroup: this.bloodGroup,
    city: this.city,
    area: this.area,
    availabilityStatus: this.availabilityStatus,
    isVerified: this.isVerified,
    lastDonated: this.lastDonated,
    distanceKm: distanceKm !== null ? Number(distanceKm.toFixed(1)) : null,
    contactHidden: true,
  };
};

export const Donor = mongoose.model('Donor', donorSchema);
