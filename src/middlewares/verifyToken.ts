import { Request, Response, NextFunction } from 'express';
import { createVerifier } from 'fast-jwt';
import config from '../config';

const verifyJwt = createVerifier({
  key: config.secret,
  algorithms: ['HS256', 'HS384', 'HS512'],
});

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
    req.decoded = verifyJwt(token) as DecodedToken;
    next();
  } catch {
    res.status(403).json({ status: 'Error', message: 'Failed to authenticate token.' });
  }
};
