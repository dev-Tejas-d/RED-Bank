import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { clearDemoOutbox, getDemoOutbox } from '../src/config/mailer.js';
import { Donor } from '../src/models/Donor.js';
import { BloodRequest } from '../src/models/BloodRequest.js';
import { EmailOtp } from '../src/models/EmailOtp.js';
import { RewardTransaction } from '../src/models/RewardTransaction.js';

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

test('Full redBank OTP verification, OTP-protected tracking, donation approval & rewards redemption', async () => {
  await Donor.deleteMany({});
  await BloodRequest.deleteMany({});
  await EmailOtp.deleteMany({});
  await RewardTransaction.deleteMany({});
  clearDemoOutbox();

  // 1. Register a new donor — receives 6-digit OTP via Nodemailer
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

  // Resend OTP and verify
  const resendRes = await fetch(`${baseUrl}/api/donors/resend-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'donor@test.com' }),
  });
  assert.equal(resendRes.status, 200);
  const resendData = await resendRes.json();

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
  assert.equal(publicDonor.email, undefined, 'Donor email MUST NOT be exposed');
  assert.equal(publicDonor.phone, undefined, 'Donor phone MUST NOT be exposed');

  // Self-request must be blocked to prevent points farming
  const selfReqRes = await fetch(`${baseUrl}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      donorId: publicDonor.id,
      requesterName: 'Self',
      requesterEmail: 'donor@test.com',
      bloodGroupNeeded: 'O+',
      hospitalOrLocation: 'Manipal Hospital',
    }),
  });
  assert.equal(selfReqRes.status, 400);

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
  const requestId = reqJson.request.id;
  const responseToken = reqJson.demoRespondUrl.split('/').pop();

  // 4. Unauthenticated access to my-requests must fail with 401
  const unauthTrackRes = await fetch(`${baseUrl}/api/requests/my-requests`);
  assert.equal(unauthTrackRes.status, 401);

  // Requester verifies email via Track OTP
  const trackOtpRes = await fetch(`${baseUrl}/api/requests/track/send-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'riya@test.com' }),
  });
  assert.equal(trackOtpRes.status, 200);
  const trackOtpJson = await trackOtpRes.json();

  const trackVerifyRes = await fetch(`${baseUrl}/api/requests/track/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'riya@test.com', otp: trackOtpJson.demoOtp }),
  });
  assert.equal(trackVerifyRes.status, 200);
  const { sessionToken: trackToken } = await trackVerifyRes.json();

  // While pending, my-requests must keep donorContact === null
  const pendingListRes = await fetch(`${baseUrl}/api/requests/my-requests`, {
    headers: { Authorization: `Bearer ${trackToken}` },
  });
  const pendingListJson = await pendingListRes.json();
  assert.equal(pendingListJson.count, 1);
  assert.equal(pendingListJson.requests[0].status, 'pending');
  assert.equal(pendingListJson.requests[0].donorContact, null);

  // 5. Donor accepts request
  const acceptRes = await fetch(`${baseUrl}/api/requests/respond/${responseToken}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision: 'accepted' }),
  });
  assert.equal(acceptRes.status, 200);

  // Requester's OTP-protected tracking list now reveals donorContact
  const acceptedListRes = await fetch(`${baseUrl}/api/requests/my-requests`, {
    headers: { Authorization: `Bearer ${trackToken}` },
  });
  const acceptedListJson = await acceptedListRes.json();
  assert.equal(acceptedListJson.requests[0].status, 'accepted');
  assert.equal(acceptedListJson.requests[0].donorContact.email, 'donor@test.com');

  // 6. Donor opens Rewards wallet via Email + OTP and requests approval after donating
  const rewardsOtpRes = await fetch(`${baseUrl}/api/rewards/send-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'donor@test.com' }),
  });
  assert.equal(rewardsOtpRes.status, 200);
  const rewardsOtpJson = await rewardsOtpRes.json();

  const rewardsVerifyRes = await fetch(`${baseUrl}/api/rewards/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'donor@test.com', otp: rewardsOtpJson.demoOtp }),
  });
  assert.equal(rewardsVerifyRes.status, 200);
  const { sessionToken: rewardsToken } = await rewardsVerifyRes.json();

  const claimRes = await fetch(`${baseUrl}/api/rewards/claim-donation/${requestId}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${rewardsToken}` },
  });
  assert.equal(claimRes.status, 200);
  const claimJson = await claimRes.json();
  assert.equal(claimJson.donation.status, 'claim_pending');

  // 7. Requester approves blood received -> donor gets +150 pts (critical urgency)
  const approveRes = await fetch(`${baseUrl}/api/requests/${requestId}/approve-donation`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${trackToken}` },
  });
  assert.equal(approveRes.status, 200);
  const approveJson = await approveRes.json();
  assert.equal(approveJson.pointsAwarded, 150);
  assert.equal(approveJson.request.status, 'completed');

  // Duplicate approval must be rejected with 409
  const dupApproveRes = await fetch(`${baseUrl}/api/requests/${requestId}/approve-donation`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${trackToken}` },
  });
  assert.equal(dupApproveRes.status, 409);

  // 8. Donor checks dashboard and redeems 100 pts UPI travel/refreshment reimbursement
  const dashRes = await fetch(`${baseUrl}/api/rewards/dashboard`, {
    headers: { Authorization: `Bearer ${rewardsToken}` },
  });
  const dashJson = await dashRes.json();
  assert.equal(dashJson.donor.rewardPoints, 150);
  assert.equal(dashJson.donor.totalDonations, 1);

  const redeemRes = await fetch(`${baseUrl}/api/rewards/redeem`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${rewardsToken}`,
    },
    body: JSON.stringify({ catalogId: 'upi-travel-100', upiId: 'donor@okicici' }),
  });
  assert.equal(redeemRes.status, 200);
  const redeemJson = await redeemRes.json();
  assert.equal(redeemJson.remainingPoints, 50);
  assert.match(redeemJson.transaction.referenceCode, /^UPI-RB-/);

  // Insufficient balance check
  const overRedeemRes = await fetch(`${baseUrl}/api/rewards/redeem`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${rewardsToken}`,
    },
    body: JSON.stringify({ catalogId: 'upi-travel-250', upiId: 'donor@okicici' }),
  });
  assert.equal(overRedeemRes.status, 400);

  // Reverse-geocode check
  const goodGeoRes = await fetch(`${baseUrl}/api/donors/reverse-geocode?lat=18.9894&lng=73.1175`);
  assert.equal(goodGeoRes.status, 200);
  const goodGeoJson = await goodGeoRes.json();
  assert.equal(goodGeoJson.area, 'Panvel');
  assert.equal(goodGeoJson.city, 'Navi Mumbai');

  assert.ok(getDemoOutbox().length >= 8);
});
