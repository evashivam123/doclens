const { getDatabase } = require('../db/mongo');

class UserRepository {
  collection() {
    return getDatabase().collection('users');
  }

  async findByEmail(email) {
    return this.collection().findOne({ email });
  }

  async create(user) {
    const result = await this.collection().insertOne({ ...user, createdAt: new Date() });
    return { _id: result.insertedId, ...user };
  }
}

module.exports = UserRepository;
