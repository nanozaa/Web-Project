import 'dotenv/config';
import http from 'http';
import { Server } from 'socket.io';
import cron from 'node-cron';
import { createApp, prisma, setSocketServer } from './app';

const port = Number(process.env.PORT) || 4000;
const app = createApp();
export default app;

if (!process.env.VERCEL) {
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true },
  });
  setSocketServer(io);

  io.on('connection', socket => {
    socket.on('join-order', (orderId: string) => socket.join(`order:${orderId}`));
  });

  cron.schedule('0 9 * * *', async () => {
    console.log('Daily sales summary job: checking qualifying orders');
    await prisma.order.count({ where: { createdAt: { gte: new Date(Date.now() - 86400000) } } });
  });

  server.listen(port, () => console.log(`Savoria API listening on http://localhost:${port}`));
}
