const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const adminRoutes = require("../routes/adminRoutes");
const reportRoutes = require("../routes/reportRoutes");
const authorityRoutes = require("../routes/localAuthorityRoutes");
const resourceRoutes = require("../routes/resourceRoutes");

test("JWT authentication and admin APIs reject unauthenticated users and normal users", async () => {
  const secretBeforeTest = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  const secret = "test-only-user-isolation-secret";
  const userId = "67a123456789012345678901";
  const user = {
    _id: userId,
    name: "Test User",
    email: "test@example.invalid",
    role: "user"
  };
  let selectedProjection;

  process.env.JWT_SECRET = secret;
  User.findById = (id) => ({
    async select(projection) {
      assert.equal(String(id), userId);
      selectedProjection = projection;
      return user;
    }
  });

  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRoutes);
  app.use("/api/reports", reportRoutes);
  app.use("/api/authorities", authorityRoutes);
  app.use("/api/resources", resourceRoutes);

  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.once("listening", resolve);
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const unauthenticatedResponse = await fetch(`${baseUrl}/api/admin/dashboard`);
    assert.equal(unauthenticatedResponse.status, 401);
    assert.match((await unauthenticatedResponse.json()).message, /login/i);

    const invalidTokenResponse = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Authorization: "Bearer invalid-token" }
    });
    assert.equal(invalidTokenResponse.status, 401);

    const token = jwt.sign({ id: userId }, secret);
    const adminEndpoints = [
      ["GET", "/api/admin/dashboard"],
      ["GET", "/api/reports/admin/all"],
      ["PUT", `/api/reports/admin/${userId}/status`],
      ["POST", `/api/reports/admin/${userId}/responses`],
      ["POST", `/api/reports/admin/${userId}/notes`],
      ["PUT", `/api/reports/admin/${userId}/municipality`],
      ["POST", `/api/reports/admin/${userId}/municipality-messages`],
      ["PUT", `/api/reports/admin/${userId}/schedule`],
      ["GET", "/api/authorities/admin"],
      ["PUT", `/api/authorities/admin/${userId}`],
      ["GET", "/api/resources/workers"],
      ["POST", "/api/resources/workers"],
      ["PUT", `/api/resources/workers/${userId}`],
      ["GET", "/api/resources/vehicles"],
      ["POST", "/api/resources/vehicles"],
      ["PUT", `/api/resources/vehicles/${userId}`]
    ];

    for (const [method, path] of adminEndpoints) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(method === "GET" ? {} : { "Content-Type": "application/json" })
        },
        ...(method === "GET" ? {} : { body: JSON.stringify({}) })
      });
      assert.equal(response.status, 403, `${method} ${path} should be admin-only`);
      assert.deepEqual(await response.json(), {
        message: "Access denied. Admin only."
      });
    }

    assert.equal(selectedProjection, "-password");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    User.findById = originalFindById;
    if (secretBeforeTest === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = secretBeforeTest;
    }
  }
});
