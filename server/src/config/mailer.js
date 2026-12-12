import nodemailer from 'nodemailer';

/**
 * Stores recent emails in memory when running without external SMTP credentials
 * so hackathon demos work immediately with an inspectable Demo Outbox.
 */
const demoOutbox = [];
const MAX_OUTBOX = 50;

let cachedTransporter = null;
let transportMode = 'demo';

async function createTransporter() {
  if (cachedTransporter) {
    return { transporter: cachedTransporter, mode: transportMode };
  }

  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');

  if (gmailUser && gmailPass) {
    cachedTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });
    transportMode = 'gmail';
    console.log(`[MAIL] Gmail SMTP active for: ${gmailUser}`);
    return { transporter: cachedTransporter, mode: transportMode };
  }

  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    transportMode = 'smtp';
    return { transporter: cachedTransporter, mode: transportMode };
  }

  // Try Nodemailer Ethereal test SMTP account when online and no SMTP creds are provided
  if (process.env.NODE_ENV !== 'test' && process.env.DISABLE_ETHEREAL !== 'true') {
    try {
      const testAccount = await nodemailer.createTestAccount();
      cachedTransporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      transportMode = 'ethereal';
      console.log(`[MAIL] Ethereal test SMTP active (${testAccount.user}). Set GMAIL_USER & GMAIL_APP_PASSWORD in server/.env for real inbox delivery.`);
      return { transporter: cachedTransporter, mode: transportMode };
    } catch {
      // Offline or Ethereal unreachable — fall back to local JSON transport + Demo Outbox
    }
  }

  // Fallback JSON transport for zero-config/offline hackathon testing
  cachedTransporter = nodemailer.createTransport({ jsonTransport: true });
  transportMode = 'demo';
  return { transporter: cachedTransporter, mode: transportMode };
}

export function getMailMode() {
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) return 'gmail';
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) return 'smtp';
  return transportMode;
}

export function getDemoOutbox() {
  return demoOutbox;
}

export function clearDemoOutbox() {
  demoOutbox.length = 0;
}

export async function sendEmail({ to, subject, html, text, meta = {} }) {
  const { transporter, mode } = await createTransporter();
  const from =
    process.env.EMAIL_FROM ||
    process.env.GMAIL_USER?.trim() ||
    'redBank <noreply@redbank.local>';

  const info = await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });

  const previewUrl = mode === 'ethereal' ? nodemailer.getTestMessageUrl(info) || null : null;

  if (mode === 'demo' || mode === 'ethereal' || process.env.ENABLE_EMAIL_PREVIEW === 'true') {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      to,
      from,
      subject,
      text,
      html,
      meta: {
        ...meta,
        ...(previewUrl ? { previewUrl } : {}),
      },
      mode,
      sentAt: new Date().toISOString(),
    };
    demoOutbox.unshift(entry);
    if (demoOutbox.length > MAX_OUTBOX) {
      demoOutbox.pop();
    }
    console.log(`[MAIL:${mode}] To=${to} | Subject="${subject}"`);
    if (previewUrl) {
      console.log(`[MAIL:${mode}] Ethereal Preview URL: ${previewUrl}`);
    }
    if (meta.actionUrl) {
      console.log(`[MAIL:${mode}] Action URL: ${meta.actionUrl}`);
    }
  }

  return { mode, messageId: info.messageId, previewUrl };
}

export function buildDonorVerificationEmail({ donorName, bloodGroup, otp, expiresInSeconds = 60 }) {
  const subject = `${otp} is your redBank Donor Verification Code`;
  const text = `Hi ${donorName},\n\nThank you for registering as a ${bloodGroup} blood donor on redBank.\n\nYour 6-digit verification OTP code is: ${otp}\nThis code expires in ${expiresInSeconds} seconds (1 minute).\n\nNote: Your email and contact details stay completely hidden until you accept a blood request.\n\n— redBank Team`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #f1d5d9; border-radius: 12px; background: #ffffff;">
      <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 16px;">
        <span style="display:inline-block; background:#d91e36; color:#fff; font-weight:700; padding:6px 12px; border-radius:8px;">redBank</span>
      </div>
      <h2 style="color: #111827; margin: 0 0 12px;">Verify your donor email</h2>
      <p style="color: #374151; line-height: 1.6;">
        Hi <strong>${escapeHtml(donorName)}</strong>, thank you for stepping up as a <strong>${escapeHtml(bloodGroup)}</strong> blood donor on redBank.
      </p>
      <p style="color: #374151; line-height: 1.6;">
        Enter this 6-digit OTP on the registration page to verify your donor profile. This code is valid for <strong>1 minute (${expiresInSeconds} seconds)</strong>:
      </p>
      <div style="margin: 22px 0; text-align: center;">
        <div style="display:inline-block; background:#fff0f2; border:2px dashed #d91e36; color:#d91e36; font-size:32px; font-weight:800; letter-spacing:8px; padding:14px 28px; border-radius:12px;">
          ${escapeHtml(otp)}
        </div>
      </div>
      <p style="color: #6b7280; font-size: 13px;">
        Your email and phone number stay completely hidden from requesters unless you say Yes to a blood request.
      </p>
    </div>
  `;
  return { subject, text, html };
}

export function buildBloodRequestEmail({
  donorName,
  requesterName,
  requesterEmail,
  requesterPhone,
  bloodGroupNeeded,
  unitsNeeded,
  urgency,
  hospitalOrLocation,
  message,
  respondUrl,
}) {
  const subject = `[${urgency.toUpperCase()}] ${bloodGroupNeeded} Blood Needed near ${hospitalOrLocation} — redBank`;
  const text = `Hi ${donorName},\n\n${requesterName} urgently needs ${bloodGroupNeeded} blood (${unitsNeeded} unit${unitsNeeded > 1 ? 's' : ''}).\nLocation/Hospital: ${hospitalOrLocation}\nUrgency: ${urgency}\nRequester Email: ${requesterEmail}${requesterPhone ? `\nRequester Phone: ${requesterPhone}` : ''}${message ? `\nNote: ${message}` : ''}\n\nYour contact details are currently HIDDEN from the requester.\nIf you can donate, click here to respond (Yes / No):\n${respondUrl}\n\n— redBank`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #f1d5d9; border-radius: 12px; background: #ffffff;">
      <div style="margin-bottom: 16px;">
        <span style="display:inline-block; background:#d91e36; color:#fff; font-weight:700; padding:6px 12px; border-radius:8px;">redBank</span>
        <span style="display:inline-block; margin-left:8px; background:#fef2f2; color:#b91c1c; font-weight:600; font-size:12px; padding:4px 10px; border-radius:999px; text-transform:uppercase;">${escapeHtml(urgency)} Request</span>
      </div>
      <h2 style="color:#111827; margin:0 0 10px;">Someone nearby needs ${escapeHtml(bloodGroupNeeded)} blood</h2>
      <p style="color:#374151; line-height:1.6;">Hi <strong>${escapeHtml(donorName)}</strong>, a patient/requester near you has requested your help.</p>
      <div style="background:#f9fafb; border:1px solid #e5e7eb; border-radius:10px; padding:16px; margin:16px 0;">
        <p style="margin:4px 0; color:#111827;"><strong>Requester:</strong> ${escapeHtml(requesterName)}</p>
        <p style="margin:4px 0; color:#111827;"><strong>Blood Group Needed:</strong> ${escapeHtml(bloodGroupNeeded)} (${unitsNeeded} unit${unitsNeeded > 1 ? 's' : ''})</p>
        <p style="margin:4px 0; color:#111827;"><strong>Hospital / Location:</strong> ${escapeHtml(hospitalOrLocation)}</p>
        <p style="margin:4px 0; color:#111827;"><strong>Requester Email:</strong> <a href="mailto:${escapeHtml(requesterEmail)}" style="color:#d91e36;">${escapeHtml(requesterEmail)}</a></p>
        ${requesterPhone ? `<p style="margin:4px 0; color:#111827;"><strong>Requester Phone:</strong> ${escapeHtml(requesterPhone)}</p>` : ''}
        ${message ? `<p style="margin:8px 0 0; color:#4b5563;"><strong>Message:</strong> "${escapeHtml(message)}"</p>` : ''}
      </div>
      <p style="color:#4b5563; font-size:14px;">
        🔒 <strong>Privacy Reminder:</strong> Your contact details are currently hidden. They will only be shared with ${escapeHtml(requesterName)} if you click <strong>Yes, I Can Donate</strong>.
      </p>
      <div style="margin: 24px 0;">
        <a href="${respondUrl}" style="display:inline-block; background:#16a34a; color:#ffffff; text-decoration:none; font-weight:600; padding:12px 22px; border-radius:8px; margin-right:10px;">
          Respond to Request (Yes / No)
        </a>
      </div>
      <p style="color:#6b7280; font-size:12px;">Link: <a href="${respondUrl}" style="color:#d91e36;">${respondUrl}</a></p>
    </div>
  `;
  return { subject, text, html };
}

export function buildDonorAcceptedEmail({
  requesterName,
  donorName,
  donorEmail,
  donorPhone,
  donorBloodGroup,
  donorCity,
  donorArea,
  hospitalOrLocation,
  trackingUrl,
}) {
  const locationLabel = donorArea ? `${donorArea}, ${donorCity}` : donorCity;
  const subject = `Good News! Donor ${donorName} (${donorBloodGroup}) accepted your blood request — redBank`;
  const text = `Hi ${requesterName},\n\n${donorName} (${donorBloodGroup}) has agreed to donate blood for your request at ${hospitalOrLocation}.\n\nDonor Contact Details:\n- Name: ${donorName}\n- Blood Group: ${donorBloodGroup}\n- Location: ${locationLabel}\n- Email: ${donorEmail}${donorPhone ? `\n- Phone: ${donorPhone}` : ''}\n\nTrack your request: ${trackingUrl}\n\n— redBank`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #bbf7d0; border-radius: 12px; background: #ffffff;">
      <div style="margin-bottom: 16px;">
        <span style="display:inline-block; background:#d91e36; color:#fff; font-weight:700; padding:6px 12px; border-radius:8px;">redBank</span>
        <span style="display:inline-block; margin-left:8px; background:#dcfce7; color:#15803d; font-weight:600; font-size:12px; padding:4px 10px; border-radius:999px;">Donor Accepted</span>
      </div>
      <h2 style="color:#111827; margin:0 0 10px;">A donor said Yes to your request!</h2>
      <p style="color:#374151; line-height:1.6;">
        Hi <strong>${escapeHtml(requesterName)}</strong>, <strong>${escapeHtml(donorName)}</strong> has confirmed they can donate <strong>${escapeHtml(donorBloodGroup)}</strong> blood for <strong>${escapeHtml(hospitalOrLocation)}</strong>.
      </p>
      <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:10px; padding:16px; margin:16px 0;">
        <p style="margin:4px 0; color:#111827;"><strong>Donor Name:</strong> ${escapeHtml(donorName)}</p>
        <p style="margin:4px 0; color:#111827;"><strong>Blood Group:</strong> ${escapeHtml(donorBloodGroup)}</p>
        <p style="margin:4px 0; color:#111827;"><strong>Area / City:</strong> ${escapeHtml(locationLabel)}</p>
        <p style="margin:4px 0; color:#111827;"><strong>Donor Email:</strong> <a href="mailto:${escapeHtml(donorEmail)}" style="color:#d91e36; font-weight:600;">${escapeHtml(donorEmail)}</a></p>
        ${donorPhone ? `<p style="margin:4px 0; color:#111827;"><strong>Donor Phone:</strong> ${escapeHtml(donorPhone)}</p>` : ''}
      </div>
      <p style="color:#4b5563; font-size:14px;">Please reach out directly via email to coordinate the donation. Once you receive blood, visit Track Request with your email to confirm &amp; reward the donor.</p>
      <p style="color:#6b7280; font-size:12px;">Track requests: <a href="${trackingUrl}" style="color:#d91e36;">${trackingUrl}</a></p>
    </div>
  `;
  return { subject, text, html };
}

export function buildEmailAuthOtpEmail({ purposeLabel, otp, expiresInSeconds = 60 }) {
  const subject = `${otp} is your redBank ${purposeLabel} Verification Code`;
  const text = `Hi,\n\nYour 6-digit OTP to access redBank ${purposeLabel} is: ${otp}\nThis code expires in ${expiresInSeconds} seconds (1 minute).\n\n— redBank`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #f1d5d9; border-radius: 12px; background: #ffffff;">
      <div style="margin-bottom: 16px;">
        <span style="display:inline-block; background:#e83d46; color:#fff; font-weight:700; padding:6px 12px; border-radius:8px;">redBank</span>
      </div>
      <h2 style="color: #111827; margin: 0 0 10px;">Verify your email for ${escapeHtml(purposeLabel)}</h2>
      <p style="color: #374151; line-height: 1.6;">
        Enter this 6-digit OTP on redBank. It expires in <strong>1 minute (${expiresInSeconds} seconds)</strong>:
      </p>
      <div style="margin: 22px 0; text-align: center;">
        <div style="display:inline-block; background:#fff3f2; border:2px dashed #e83d46; color:#e83d46; font-size:32px; font-weight:800; letter-spacing:8px; padding:14px 28px; border-radius:12px;">
          ${escapeHtml(otp)}
        </div>
      </div>
      <p style="color: #6b7280; font-size: 12px;">If you did not request this code, you can ignore this email.</p>
    </div>
  `;
  return { subject, text, html };
}

export function buildDonationClaimEmail({ requesterName, donorName, bloodGroup, hospitalOrLocation, trackUrl }) {
  const subject = `${donorName} marked your ${bloodGroup} blood donation complete — please approve points`;
  const text = `Hi ${requesterName},\n\n${donorName} (${bloodGroup}) has marked your blood request at ${hospitalOrLocation} as donated and requested reward approval.\n\nPlease open Track Request and verify with your email OTP to confirm you received blood and award their points:\n${trackUrl}\n\n— redBank`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #f1d5d9; border-radius: 12px; background: #ffffff;">
      <div style="margin-bottom: 16px;">
        <span style="display:inline-block; background:#e83d46; color:#fff; font-weight:700; padding:6px 12px; border-radius:8px;">redBank</span>
      </div>
      <h2 style="color:#111827; margin:0 0 10px;">Confirm blood received &amp; reward ${escapeHtml(donorName)}</h2>
      <p style="color:#374151; line-height:1.6;">
        Hi <strong>${escapeHtml(requesterName)}</strong>, donor <strong>${escapeHtml(donorName)}</strong> (${escapeHtml(bloodGroup)}) marked your request at <strong>${escapeHtml(hospitalOrLocation)}</strong> as donated.
      </p>
      <p style="color:#374151; line-height:1.6;">
        Open <strong>Track Request</strong> and confirm blood received so they receive their travel &amp; refreshment reward points:
      </p>
      <div style="margin: 22px 0;">
        <a href="${trackUrl}" style="display:inline-block; background:#e83d46; color:#fff; text-decoration:none; font-weight:600; padding:12px 22px; border-radius:8px;">
          Review &amp; Approve in Track Request
        </a>
      </div>
    </div>
  `;
  return { subject, text, html };
}

export function buildRewardCreditedEmail({ donorName, pointsAwarded, totalPoints, requesterName, hospitalOrLocation, rewardsUrl }) {
  const subject = `You earned +${pointsAwarded} redBank Reward Points!`;
  const text = `Hi ${donorName},\n\nThank you for saving a life! ${requesterName} confirmed receiving blood at ${hospitalOrLocation}.\n\nYou earned +${pointsAwarded} Reward Points (Total Balance: ${totalPoints} pts).\nRedeem your points for UPI travel/refreshment reimbursement or partner vouchers at:\n${rewardsUrl}\n\n— redBank`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #bbf7d0; border-radius: 12px; background: #ffffff;">
      <div style="margin-bottom: 16px;">
        <span style="display:inline-block; background:#e83d46; color:#fff; font-weight:700; padding:6px 12px; border-radius:8px;">redBank</span>
        <span style="display:inline-block; margin-left:8px; background:#dcfce7; color:#15803d; font-weight:600; font-size:12px; padding:4px 10px; border-radius:999px;">+${pointsAwarded} Points Credited</span>
      </div>
      <h2 style="color:#111827; margin:0 0 10px;">Thank you for donating blood, ${escapeHtml(donorName)}!</h2>
      <p style="color:#374151; line-height:1.6;">
        <strong>${escapeHtml(requesterName)}</strong> confirmed receiving your donation for <strong>${escapeHtml(hospitalOrLocation)}</strong>.
      </p>
      <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:10px; padding:16px; margin:16px 0;">
        <p style="margin:4px 0; color:#111827;"><strong>Points Earned:</strong> +${pointsAwarded} pts</p>
        <p style="margin:4px 0; color:#111827;"><strong>New Total Balance:</strong> ${totalPoints} pts</p>
      </div>
      <div style="margin: 20px 0;">
        <a href="${rewardsUrl}" style="display:inline-block; background:#16a34a; color:#fff; text-decoration:none; font-weight:600; padding:12px 22px; border-radius:8px;">
          Redeem Points in Donor Rewards
        </a>
      </div>
    </div>
  `;
  return { subject, text, html };
}

export function buildRewardRedeemedEmail({ donorName, itemTitle, pointsSpent, remainingPoints, referenceCode, category, payoutTarget }) {
  const subject = `redBank Reward Redeemed: ${itemTitle}`;
  const text = `Hi ${donorName},\n\nYou redeemed "${itemTitle}" for ${pointsSpent} pts.\nReference / Voucher Code: ${referenceCode}${payoutTarget ? `\nDestination: ${payoutTarget}` : ''}\nRemaining Balance: ${remainingPoints} pts.\n\n— redBank`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #f1d5d9; border-radius: 12px; background: #ffffff;">
      <div style="margin-bottom: 16px;">
        <span style="display:inline-block; background:#e83d46; color:#fff; font-weight:700; padding:6px 12px; border-radius:8px;">redBank</span>
      </div>
      <h2 style="color:#111827; margin:0 0 10px;">Reward Redemption Confirmed</h2>
      <p style="color:#374151; line-height:1.6;">Hi <strong>${escapeHtml(donorName)}</strong>, your redemption has been processed:</p>
      <div style="background:#fff3f2; border:1px solid #f7d2d3; border-radius:10px; padding:16px; margin:16px 0;">
        <p style="margin:4px 0;"><strong>Reward:</strong> ${escapeHtml(itemTitle)}</p>
        <p style="margin:4px 0;"><strong>Type:</strong> ${escapeHtml(category)}</p>
        <p style="margin:4px 0;"><strong>Points Used:</strong> ${pointsSpent} pts</p>
        ${payoutTarget ? `<p style="margin:4px 0;"><strong>Destination:</strong> ${escapeHtml(payoutTarget)}</p>` : ''}
        <p style="margin:4px 0;"><strong>Code / Reference:</strong> <code style="font-weight:700; color:#e83d46;">${escapeHtml(referenceCode)}</code></p>
        <p style="margin:4px 0;"><strong>Remaining Balance:</strong> ${remainingPoints} pts</p>
      </div>
    </div>
  `;
  return { subject, text, html };
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
