import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: 'shopkeeper' | 'owner';
}

const JWT_SECRET = process.env.JWT_SECRET || '';

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; role: 'shopkeeper' | 'owner' };
    req.userId = decoded.userId;
    req.userRole = decoded.role;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

export const requireOwner = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.userRole !== 'owner') {
    return res.status(403).json({ error: 'Owner access required' });
  }
  next();
};

export const requireShopkeeper = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.userRole !== 'shopkeeper') {
    return res.status(403).json({ error: 'Shopkeeper access required' });
  }
  next();
};
