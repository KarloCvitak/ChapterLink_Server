import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../config';

export interface DecodedToken {
  id: number;
  email: string;
  roles: string[];
  iat: number;
  exp: number;
}

export interface AuthRequest extends Request {
  decoded?: DecodedToken;
}

export const verifyToken = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader?.split(' ')[1];

  if (!token) {
    res.status(403).json({ status: 'Error', message: 'No token provided.' });
    return;
  }

  try {
    req.decoded = jwt.verify(token, config.secret) as DecodedToken;
    next();
  } catch {
    res.status(403).json({ status: 'Error', message: 'Failed to authenticate token.' });
  }
};
