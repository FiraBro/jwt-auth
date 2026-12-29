import { userRepository } from '../repositories/user.repository.js';
import { AppError } from '../utils/AppError.js';

export async function getCurrentUser(req, res, next) {
  try {
    const user = await userRepository.findPublicById(req.auth.sub);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    res.json({ data: { user } });
  } catch (error) {
    next(error);
  }
}
