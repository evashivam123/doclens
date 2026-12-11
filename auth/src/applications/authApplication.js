const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

class AuthApplication {
  constructor(userRepository, { jwtSecret, jwtExpiresIn }) {
    this.userRepository = userRepository;
    this.jwtSecret = jwtSecret;
    this.jwtExpiresIn = jwtExpiresIn;
  }

  async signup({ name, email, password }) {
    if (typeof name !== 'string' || !name.trim()) throw httpError(400, 'Name is required');
    const normalizedEmail = normalizeEmail(email);
    validatePassword(password);
    if (await this.userRepository.findByEmail(normalizedEmail)) {
      throw httpError(409, 'An account with this email already exists');
    }
    const passwordHash = await bcrypt.hash(password, 12);
    try {
      const user = await this.userRepository.create({
        name: name.trim(), email: normalizedEmail, passwordHash,
      });
      return this.toAuthResponse(user);
    } catch (error) {
      if (error.code === 11000) throw httpError(409, 'An account with this email already exists');
      throw error;
    }
  }

  async login({ email, password }) {
    const normalizedEmail = normalizeEmail(email);
    if (typeof password !== 'string' || !password) throw httpError(400, 'Password is required');
    const user = await this.userRepository.findByEmail(normalizedEmail);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw httpError(401, 'Invalid email or password');
    }
    return this.toAuthResponse(user);
  }

  toAuthResponse(user) {
    const id = user._id.toString();
    const token = jwt.sign({ sub: id, email: user.email }, this.jwtSecret, {
      expiresIn: this.jwtExpiresIn,
    });
    return { token, user: { id, name: user.name, email: user.email } };
  }
}

function normalizeEmail(email) {
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw httpError(400, 'A valid email is required');
  }
  return email.trim().toLowerCase();
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw httpError(400, 'Password must be at least 8 characters');
  }
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

module.exports = AuthApplication;
