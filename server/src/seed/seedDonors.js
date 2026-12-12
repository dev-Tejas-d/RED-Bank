import { Donor } from '../models/Donor.js';

export const SAMPLE_DONORS = [
  {
    name: 'Aarav Sharma',
    email: 'aarav.donor@redbank.demo',
    phone: '+91 98765 11001',
    bloodGroup: 'O+',
    city: 'Bengaluru',
    area: 'Indiranagar',
    location: { type: 'Point', coordinates: [77.6408, 12.9784] },
    availabilityStatus: 'available',
    isVerified: true,
    lastDonated: new Date('2026-07-15'),
  },
  {
    name: 'Priya Nair',
    email: 'priya.donor@redbank.demo',
    phone: '+91 98765 11002',
    bloodGroup: 'A+',
    city: 'Bengaluru',
    area: 'Koramangala',
    location: { type: 'Point', coordinates: [77.6245, 12.9352] },
    availabilityStatus: 'available',
    isVerified: true,
    lastDonated: new Date('2026-05-10'),
  },
  {
    name: 'Rohan Verma',
    email: 'rohan.donor@redbank.demo',
    phone: '+91 98765 11003',
    bloodGroup: 'O-',
    city: 'Bengaluru',
    area: 'Whitefield',
    location: { type: 'Point', coordinates: [77.75, 12.9698] },
    availabilityStatus: 'available',
    isVerified: true,
    lastDonated: null,
  },
  {
    name: 'Meera Iyer',
    email: 'meera.donor@redbank.demo',
    phone: '+91 98765 11004',
    bloodGroup: 'B+',
    city: 'Bengaluru',
    area: 'MG Road',
    location: { type: 'Point', coordinates: [77.6066, 12.9756] },
    availabilityStatus: 'busy',
    isVerified: true,
    lastDonated: new Date('2026-08-22'),
  },
  {
    name: 'Kabir Mehta',
    email: 'kabir.donor@redbank.demo',
    phone: '+91 98201 22001',
    bloodGroup: 'AB+',
    city: 'Mumbai',
    area: 'Bandra West',
    location: { type: 'Point', coordinates: [72.8295, 19.0596] },
    availabilityStatus: 'available',
    isVerified: true,
    lastDonated: new Date('2026-06-01'),
  },
  {
    name: 'Ananya Deshmukh',
    email: 'ananya.donor@redbank.demo',
    phone: '+91 98201 22002',
    bloodGroup: 'O+',
    city: 'Mumbai',
    area: 'Andheri East',
    location: { type: 'Point', coordinates: [72.8697, 19.1136] },
    availabilityStatus: 'available',
    isVerified: true,
    lastDonated: null,
  },
  {
    name: 'Vikram Singh',
    email: 'vikram.donor@redbank.demo',
    phone: '+91 98111 33001',
    bloodGroup: 'B-',
    city: 'New Delhi',
    area: 'Connaught Place',
    location: { type: 'Point', coordinates: [77.2167, 28.6315] },
    availabilityStatus: 'available',
    isVerified: true,
    lastDonated: new Date('2026-04-18'),
  },
  {
    name: 'Sneha Reddy',
    email: 'sneha.donor@redbank.demo',
    phone: '+91 98490 44001',
    bloodGroup: 'A-',
    city: 'Hyderabad',
    area: 'Banjara Hills',
    location: { type: 'Point', coordinates: [78.4347, 17.4156] },
    availabilityStatus: 'available',
    isVerified: true,
    lastDonated: null,
  },
];

export async function seedIfEmpty() {
  const count = await Donor.countDocuments();
  if (count === 0) {
    await Donor.insertMany(SAMPLE_DONORS);
    console.log(`[SEED] Inserted ${SAMPLE_DONORS.length} sample verified donors.`);
  }
}

// Allow running standalone: `npm run seed`
if (import.meta.url === `file://${process.argv[1]}`) {
  const dotenv = await import('dotenv');
  dotenv.config();
  const { connectDatabase, disconnectDatabase } = await import('../config/db.js');
  await connectDatabase();
  await seedIfEmpty();
  await disconnectDatabase();
  process.exit(0);
}
