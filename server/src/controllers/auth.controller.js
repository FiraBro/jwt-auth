import { authService } from '../services/auth.service.js';
import { env } from '../config/env.js';

export const authController = {
  async register(req, res, next) {
    try {
      const result = await authService.register(req.body);
      res.cookie('refreshToken', result.refreshToken, env.refreshCookie);
      delete result.refreshToken;
      res.status(201).json({ data: result });
    } catch (error) {
      next(error);
    }
  },
  async login(req, res, next) {
    try {
      const result = await authService.login(req.body);
      res.cookie('refreshToken', result.refreshToken, env.refreshCookie);
      delete result.refreshToken;
      res.status(200).json({ data: result });
    } catch (error) {
      next(error);
    }
  },
  async refresh(req, res, next) {
    try {
      const result = await authService.refresh(req.cookies?.refreshToken);
      res.cookie('refreshToken', result.refreshToken, env.refreshCookie);
      res.status(200).json({ data: { accessToken: result.accessToken } });
    } catch (error) {
      next(error);
    }
  },
  async logout(req, res, next) {
    const { maxAge: _maxAge, ...clearOptions } = env.refreshCookie;
    res.clearCookie('refreshToken', clearOptions);
    try {
      await authService.logout(req.cookies?.refreshToken);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  },
};
