const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { loginUser } = require("../controllers/authController");

test("shared login endpoint authenticates only the requested role", async () => {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindOne = User.findOne;
  const originalCompare = bcrypt.compare;
  const user = {
    _id: "67a123456789012345678901",
    email: "citizen@example.invalid",
    password: "hashed-password",
    role: "user"
  };
  const admin = {
    _id: "67a123456789012345678902",
    email: "admin@example.invalid",
    password: "hashed-password",
    role: "admin"
  };
  process.env.JWT_SECRET = "test-role-login-secret";
  User.findOne = async ({ email }) => email === admin.email ? admin : user;
  bcrypt.compare = async () => true;

  const createResponse = () => ({
    status(status) {
      this.statusCode = status;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  });

  try {
    const citizenResponse = createResponse();
    await loginUser(
      { body: { email: user.email, password: "correct-password", role: "user" } },
      citizenResponse
    );
    assert.equal(citizenResponse.statusCode, 200);
    assert.equal(citizenResponse.body.user.role, "user");
    assert.ok(citizenResponse.body.token);
    assert.equal("password" in citizenResponse.body.user, false);

    const adminResponse = createResponse();
    await loginUser(
      { body: { email: user.email, password: "correct-password", role: "admin" } },
      adminResponse
    );
    assert.equal(adminResponse.statusCode, 403);
    assert.equal(adminResponse.body.message, "This account is not authorized for admin login.");
    assert.equal("token" in adminResponse.body, false);

    const authorizedAdminResponse = createResponse();
    await loginUser(
      { body: { email: admin.email, password: "correct-password", role: "admin" } },
      authorizedAdminResponse
    );
    assert.equal(authorizedAdminResponse.statusCode, 200);
    assert.equal(authorizedAdminResponse.body.user.role, "admin");

    const adminAsCitizenResponse = createResponse();
    await loginUser(
      { body: { email: admin.email, password: "correct-password", role: "user" } },
      adminAsCitizenResponse
    );
    assert.equal(adminAsCitizenResponse.statusCode, 403);
  } finally {
    User.findOne = originalFindOne;
    bcrypt.compare = originalCompare;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});
