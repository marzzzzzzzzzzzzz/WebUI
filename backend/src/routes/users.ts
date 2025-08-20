import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { getDecryptedEmail } from '../models/user';

export const usersRouter = Router();

// This route returns the current user's profile.  The authenticate middleware
// verifies the JWT and attaches req.user.
usersRouter.get('/me', authenticate, (req: Request, res: Response) => {
  const user: any = (req as any).user;
  if (!user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  // Only return non‑sensitive information.  Email is decrypted on demand.
  const email = getDecryptedEmail(user);
  return res.json({
    id: user.id,
    username: user.username,
    email,
    role: user.role,
    createdAt: user.created_at,
  });
});