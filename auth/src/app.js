const express = require('express');
const UserRepository = require('./repositories/userRepository');
const AuthApplication = require('./applications/authApplication');
const AuthHandler = require('./handlers/authHandler');
const createAuthRoutes = require('./routes/authRoutes');
const errorHandler = require('./middleware/errorHandler');

function createApp(config) {
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  const authApplication = new AuthApplication(new UserRepository(), config);
  app.use('/api/auth', createAuthRoutes(new AuthHandler(authApplication)));
  app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
