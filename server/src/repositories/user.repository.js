import { User } from '../models/user.model.js';

const publicProjection = 'name email role createdAt';

function toPublicUser(user) {
  if (!user) return null;
  const { _id, name, email, role, createdAt } = user;
  return { id: String(_id), name, email, role, createdAt };
}

export const userRepository = {
  findByEmail: (email) => User.findOne({ email }).select('+password'),
  create: (data) => User.create(data),
  async findPublicById(id) {
    const user = await User.findById(id).select(publicProjection).lean();
    return toPublicUser(user);
  },
  async listPublic() {
    const users = await User.find({}).select(publicProjection).lean();
    return users.map(toPublicUser);
  },
};
