const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser
} = require("../controllers/authController");

// Register new account
router.post("/register", registerUser);

// Login existing account
router.post("/login", loginUser);

module.exports = router;