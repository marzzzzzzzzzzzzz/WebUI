import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getConfig } from '../config';
import { findUserByUsername } from '../models/user';

const cfg = getConfig();

/**
 * Middleware to authenticate requests using the access token in the
 * Authorization header.  On success, attaches the user record to req.user.
 */
export async function authenticate(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing access token' });
  }
  const token = authHeader.substring('Bearer '.length);
  try {
    const payload = jwt.verify(token, cfg.jwt.signingKey) as { sub: string; username: string; role: string; jti: string; exp: number };
    // Optionally load user from DB if additional info is needed
    const user = await findUserByUsername(payload.username);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }
    (req as any).user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}