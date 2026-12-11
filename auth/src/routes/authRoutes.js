const express = require('express');

function createAuthRoutes(authHandler) {
  const router = express.Router();
  router.post('/signup', authHandler.signup);
  router.post('/login', authHandler.login);
  return router;
}

module.exports = createAuthRoutes;
