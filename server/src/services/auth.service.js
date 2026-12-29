import bcrypt from 'bcryptjs';
import { AppError } from '../utils/AppError.js';
import { userRepository } from '../repositories/user.repository.js';
import { tokenService } from './token.service.js';

export const authService = {
  async register({ name, email, password }) {
    if (await userRepository.findByEmail(email)) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_IN_USE');
    }
    const passwordHash = await bcrypt.hash(password, 12);
    let user;
    try {
      user = await userRepository.create({ name, email, password: passwordHash });
    } catch (error) {
      if (error?.code === 11000) throw new AppError('An account with this email already exists', 409, 'EMAIL_IN_USE');
      throw error;
    }
    const accessToken = tokenService.signAccessToken(user);
    return {
      accessToken,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  },
};
