import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getConfig } from '../config';
import { createUser, findUserByUsername, checkPassword } from '../models/user';
import { v4 as uuidv4 } from 'uuid';

const cfg = getConfig();
export const authRouter = Router();

/**
 * Registration endpoint.  Expects { username, email, password } in the body.
 */
authRouter.post('/register', async (req: Request, res: Response) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  // Basic validation (can be extended) and normalization
  try {
    const id = await createUser(username, email, password);
    return res.status(201).json({ id, message: 'User registered successfully' });
  } catch (err: any) {
    if (err.code === '23505') {
      // Unique violation
      return res.status(409).json({ error: 'Username or email already exists' });
    }
    console.error('Registration error', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Login endpoint.  Expects { username, password }.  Returns a JWT and sets a
 * refresh token cookie.
 */
authRouter.post('/login', async (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Missing username or password' });
  }
  const user = await findUserByUsername(username);
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const valid = await checkPassword(user, password);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  // Generate JWT and refresh token
  const tokenId = uuidv4();
  const accessToken = jwt.sign({ sub: user.id, username: user.username, role: user.role, jti: tokenId }, cfg.jwt.signingKey, { expiresIn: cfg.jwt.accessTokenTTL });
  // For demonstration, the refresh token is a random UUID; in production it should be a secure random string hashed in DB
  const refreshToken = uuidv4();
  // TODO: Store hashed refresh token in DB
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    sameSite: 'strict',
    secure: true,
    maxAge: parseDuration(cfg.jwt.refreshTokenTTL),
  });
  return res.json({ accessToken });
});

// Helper to parse durations like '15m', '7d'.  This simple parser supports m (minutes), h (hours), d (days).
function parseDuration(duration: string): number {
  const match = /^([0-9]+)([mhd])$/.exec(duration);
  if (!match) {
    // Default to one day
    return 24 * 60 * 60 * 1000;
  }
  const value = parseInt(match[1], 10);
  const unit = match[2];
  switch (unit) {
    case 'm':
      return value * 60 * 1000;
    case 'h':
      return value * 60 * 60 * 1000;
    case 'd':
      return value * 24 * 60 * 60 * 1000;
    default:
      return 24 * 60 * 60 * 1000;
  }
}