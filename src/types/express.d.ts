import 'express';

declare global {
  namespace Express {
    interface Request {
      decoded?: {
        id: number;
        email: string;
        roles: string[];
        iat: number;
        exp: number;
      };
    }
  }
}
