import express from 'express';
import { clearDemoOutbox, getDemoOutbox, getMailMode } from '../config/mailer.js';

const router = express.Router();

function isPreviewMode() {
  const mode = getMailMode();
  return mode === 'demo' || mode === 'ethereal' || process.env.ENABLE_EMAIL_PREVIEW === 'true';
}

router.get('/status', (req, res) => {
  res.json({
    mailMode: getMailMode(),
    demoOutboxEnabled: isPreviewMode(),
  });
});

router.get('/outbox', (req, res) => {
  if (!isPreviewMode()) {
    return res.status(403).json({ error: 'Demo outbox is only available when SMTP is not configured.' });
  }
  return res.json({
    mailMode: getMailMode(),
    emails: getDemoOutbox(),
  });
});

router.delete('/outbox', (req, res) => {
  clearDemoOutbox();
  return res.json({ cleared: true });
});

export default router;
