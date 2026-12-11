class AuthHandler {
  constructor(authApplication) {
    this.authApplication = authApplication;
  }

  signup = async (req, res, next) => {
    try {
      const result = await this.authApplication.signup(req.body || {});
      res.status(201).json(result);
    } catch (error) { next(error); }
  };

  login = async (req, res, next) => {
    try {
      const result = await this.authApplication.login(req.body || {});
      res.status(200).json(result);
    } catch (error) { next(error); }
  };
}

module.exports = AuthHandler;
