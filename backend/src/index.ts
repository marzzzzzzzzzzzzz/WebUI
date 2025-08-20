import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { getConfig } from './config';
import { authRouter } from './routes/auth';
import { usersRouter } from './routes/users';

const cfg = getConfig();
const app = express();

// Security headers
app.use(helmet());

// Enable CORS with strict settings; adjust origins as needed.
app.use(cors({ origin: false }));

// Parse JSON bodies (enforces Content‑Type: application/json)
app.use(express.json());

// Routes
app.use('/auth', authRouter);
app.use('/users', usersRouter);

// Health check
app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

app.listen(cfg.port, () => {
  console.log(`Forum backend listening on port ${cfg.port}`);
});