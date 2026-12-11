require('dotenv').config();

function getEnv(name, fallback) {
  const value = process.env[name] || fallback;
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

module.exports = {
  port: Number(process.env.PORT || 3000),
  mongoUri: getEnv('MONGODB_URI', 'mongodb://127.0.0.1:27017'),
  mongoDb: getEnv('MONGODB_DB', 'auth_api'),
  jwtSecret: getEnv('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
};
