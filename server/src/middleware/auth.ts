import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from './errorHandler';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';

export type Role = 'ADMIN' | 'HR' | 'RECRUITER' | 'VIEWER';

export const ROLES: Record<Role, Role> = {
  ADMIN: 'ADMIN',
  HR: 'HR',
  RECRUITER: 'RECRUITER',
  VIEWER: 'VIEWER',
};

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: Role;
  };
}

export const authenticate = (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return next(new AppError('未授权访问', 401));
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET) as {
      id: string;
      email: string;
      role: Role;
    };
    req.user = decoded;
    next();
  } catch {
    return next(new AppError('Token 无效或已过期', 401));
  }
};

export const authorize = (...roles: Role[]) => {
  return (req: AuthRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('未授权访问', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('权限不足', 403));
    }
    next();
  };
};
