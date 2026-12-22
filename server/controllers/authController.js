
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// User Registration
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Please fill in all fields."
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters."
      });
    }

    const existingUser = await User.findOne({
      email: email.toLowerCase()
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword
    });

    res.status(201).json({
      message: "Account created successfully!",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({
      message: "Registration failed.",
      error: error.message
    });
  }
};

// User Login
const loginUser = async (req, res) => {
  try {
    const { email, password, role: requestedRole } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        message: "Please enter email and password."
      });
    }

    if (requestedRole !== undefined && !["user", "admin"].includes(requestedRole)) {
      return res.status(400).json({
        message: "Select a valid login type."
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase()
    });

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    const isMatch = await bcrypt.compare(
      password,
      user.password
    );
    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    if (requestedRole && user.role !== requestedRole) {
      return res.status(403).json({
        message:
          requestedRole === "admin"
            ? "This account is not authorized for admin login."
            : "This account is not authorized for citizen login."
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.status(200).json({
      message: "Login successful!",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({
      message: "Login failed.",
      error: error.message
    });
  }
};

module.exports = {
  registerUser,
  loginUser
};
