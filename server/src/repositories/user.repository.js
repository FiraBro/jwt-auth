import { User } from '../models/user.model.js';

export const userRepository = {
  findByEmail: (email) => User.findOne({ email }).select('+password'),
  create: (data) => User.create(data),
  findPublicById: (id) => User.findById(id).select('name email role createdAt'),
};
