import 'dotenv/config';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';

const PORT = Number(process.env.PORT || 5000);
const app = createApp();

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`AIMSS-Z Backend API listening on http://0.0.0.0:${PORT}`);
});

async function shutdown() {
  console.log('Shutting down server...');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
