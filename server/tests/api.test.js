import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { clearDemoOutbox, getDemoOutbox } from '../src/config/mailer.js';
import { Donor } from '../src/models/Donor.js';
import { BloodRequest } from '../src/models/BloodRequest.js';

let mongoServer;
let httpServer;
let baseUrl;

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.DISABLE_ETHEREAL = 'true';
  process.env.ALLOW_MEMORY_DB_FALLBACK = 'true';
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  const app = createApp();
  await new Promise((resolve) => {
    httpServer = app.listen(0, () => {
      const { port } = httpServer.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

test('Full redBank OTP verification (1-min expiry) & privacy-first blood request flow', async () => {
  await Donor.deleteMany({});
  await BloodRequest.deleteMany({});
  clearDemoOutbox();

  // 1. Register a new donor (unverified) — receives 6-digit OTP via Nodemailer
  const regRes = await fetch(`${baseUrl}/api/donors/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Donor',
      email: 'donor@test.com',
      phone: '+91 90000 12345',
      bloodGroup: 'O+',
      city: 'Bengaluru',
      area: 'Indiranagar',
      lat: 12.9784,
      lng: 77.6408,
    }),
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  assert.equal(regData.expiresInSeconds, 60);
  assert.match(regData.demoOtp, /^\d{6}$/);

  // Unverified donor must NOT appear in nearby search
  const preVerifySearch = await fetch(`${baseUrl}/api/donors/nearby?location=Bengaluru&bloodGroup=O%2B`);
  const preVerifyJson = await preVerifySearch.json();
  assert.equal(preVerifyJson.count, 0);

  // Wrong OTP must fail
  const wrongOtpRes = await fetch(`${baseUrl}/api/donors/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'donor@test.com', otp: '000000' }),
  });
  assert.equal(wrongOtpRes.status, 400);

  // Simulate 1-minute expiration and verify expired OTP is rejected with 410
  await Donor.updateOne(
    { email: 'donor@test.com' },
    { $set: { verificationOtpExpires: new Date(Date.now() - 1000) } }
  );
  const expiredRes = await fetch(`${baseUrl}/api/donors/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'donor@test.com', otp: regData.demoOtp }),
  });
  assert.equal(expiredRes.status, 410);

  // Resend OTP and verify with fresh 6-digit code
  const resendRes = await fetch(`${baseUrl}/api/donors/resend-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'donor@test.com' }),
  });
  assert.equal(resendRes.status, 200);
  const resendData = await resendRes.json();
  assert.equal(resendData.expiresInSeconds, 60);
  assert.match(resendData.demoOtp, /^\d{6}$/);

  const verifyRes = await fetch(`${baseUrl}/api/donors/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'donor@test.com', otp: resendData.demoOtp }),
  });
  assert.equal(verifyRes.status, 200);

  // 2. Nearby search now shows donor, WITHOUT contact details
  const searchRes = await fetch(`${baseUrl}/api/donors/nearby?location=Bengaluru&bloodGroup=O%2B`);
  assert.equal(searchRes.status, 200);
  const searchJson = await searchRes.json();
  assert.equal(searchJson.count, 1);

  const publicDonor = searchJson.donors[0];
  assert.equal(publicDonor.name, 'Test Donor');
  assert.equal(publicDonor.bloodGroup, 'O+');
  assert.equal(publicDonor.contactHidden, true);
  assert.equal(publicDonor.email, undefined, 'Donor email MUST NOT be exposed');
  assert.equal(publicDonor.phone, undefined, 'Donor phone MUST NOT be exposed');

  // 3. Requester contacts donor via email
  const reqRes = await fetch(`${baseUrl}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      donorId: publicDonor.id,
      requesterName: 'Riya Patient',
      requesterEmail: 'riya@test.com',
      requesterPhone: '+91 98888 77777',
      bloodGroupNeeded: 'O+',
      unitsNeeded: 2,
      urgency: 'critical',
      hospitalOrLocation: 'Manipal Hospital, Bengaluru',
      message: 'Needed before 6 PM',
    }),
  });
  assert.equal(reqRes.status, 201);
  const reqJson = await reqRes.json();
  const trackingToken = reqJson.request.trackingToken;
  const responseToken = reqJson.demoRespondUrl.split('/').pop();

  // While pending, tracking endpoint must keep donorContact === null
  const pendingTrackRes = await fetch(`${baseUrl}/api/requests/track/${trackingToken}`);
  const pendingTrackJson = await pendingTrackRes.json();
  assert.equal(pendingTrackJson.request.status, 'pending');
  assert.equal(pendingTrackJson.request.donorContact, null);

  // 4. Donor accepts request
  const acceptRes = await fetch(`${baseUrl}/api/requests/respond/${responseToken}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision: 'accepted' }),
  });
  assert.equal(acceptRes.status, 200);

  // Tracking endpoint now reveals donorContact
  const acceptedTrackRes = await fetch(`${baseUrl}/api/requests/track/${trackingToken}`);
  const acceptedTrackJson = await acceptedTrackRes.json();
  assert.equal(acceptedTrackJson.request.status, 'accepted');
  assert.equal(acceptedTrackJson.request.donorContact.email, 'donor@test.com');
  assert.equal(acceptedTrackJson.request.donorContact.phone, '+91 90000 12345');

  // Demo outbox should contain 4 emails: otp1, otp2(resend), blood_request, donor_accepted
  const outbox = getDemoOutbox();
  assert.equal(outbox.length, 4);
  assert.equal(outbox[0].meta.type, 'donor_accepted');
  assert.equal(outbox[0].to, 'riya@test.com');

  // 5. Reverse-geocode endpoint resolves coordinates into city/area
  const badGeoRes = await fetch(`${baseUrl}/api/donors/reverse-geocode?lat=abc&lng=73`);
  assert.equal(badGeoRes.status, 400);

  const goodGeoRes = await fetch(`${baseUrl}/api/donors/reverse-geocode?lat=18.9894&lng=73.1175`);
  assert.equal(goodGeoRes.status, 200);
  const goodGeoJson = await goodGeoRes.json();
  assert.equal(goodGeoJson.area, 'Panvel');
  assert.equal(goodGeoJson.city, 'Navi Mumbai');
});
