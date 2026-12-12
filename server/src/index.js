import 'dotenv/config';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { seedIfEmpty } from './seed/seedDonors.js';
import { getMailMode } from './config/mailer.js';

const PORT = Number(process.env.PORT || 5001);

async function start() {
  await connectDatabase();

  if (process.env.AUTO_SEED !== 'false') {
    await seedIfEmpty();
  }

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`[redBank] Server running at http://localhost:${PORT}`);
    console.log(`[redBank] Mail mode: ${getMailMode()}`);
  });
}

start().catch((err) => {
  console.error('Failed to start redBank server:', err);
  process.exit(1);
});
