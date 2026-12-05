const User = require("../models/user.model");
const Workout = require("../models/workout.model");
const Sleep = require("../models/sleep.model");
const Meal = require("../models/meal.model");
const Goal = require("../models/goal.model");
const { requireUser } = require("./crud.factory");

// Requires req.user = { id, role }, set by protect in middleware/auth.middleware.js.
// Admin checks are repeated here so these routes stay closed even if
// adminOnly is ever removed from routes/user.routes.js.
const isAdmin = (req) => req.user.role === "admin";
const isSelfOrAdmin = (req) => req.user.id === req.params.id || isAdmin(req);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = ["user", "admin"];

// GET /api/users (admin)
exports.list = requireUser(async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ message: "Admin access required" });
  const users = await User.find().select("-password").sort({ createdAt: -1 });
  res.json(users);
});

// GET /api/users/:id (owner or admin)
exports.getOne = requireUser(async (req, res) => {
  if (!isSelfOrAdmin(req)) return res.status(403).json({ message: "Forbidden" });
  const user = await User.findById(req.params.id).select("-password");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
});

// PUT /api/users/:id (owner or admin)
// Only name and email can change here; only an admin may change role.
// Password changes belong to the auth flow so they get hashed.
exports.update = requireUser(async (req, res) => {
  if (!isSelfOrAdmin(req)) return res.status(403).json({ message: "Forbidden" });

  const { name, email, role } = req.body || {};
  if (role !== undefined && !isAdmin(req)) {
    return res.status(403).json({ message: "Only an admin can change roles" });
  }
  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    return res.status(400).json({ message: "Name cannot be empty" });
  }
  if (email !== undefined && (typeof email !== "string" || !EMAIL_PATTERN.test(email.trim()))) {
    return res.status(400).json({ message: "Enter a valid email address" });
  }
  if (role !== undefined && !ROLES.includes(role)) {
    return res.status(400).json({ message: "Role must be user or admin" });
  }

  const user = await User.findById(req.params.id).select("-password");
  if (!user) return res.status(404).json({ message: "User not found" });

  if (email !== undefined) {
    const normalizedEmail = email.trim().toLowerCase();
    // Same check as register; the unique index on email is the backstop.
    const taken = await User.exists({ email: normalizedEmail, _id: { $ne: user._id } });
    if (taken) return res.status(400).json({ message: "Email is already in use" });
    user.email = normalizedEmail;
  }
  if (name !== undefined) user.name = name.trim();
  if (role !== undefined) user.role = role;

  await user.save();
  res.json(user);
});

// DELETE /api/users/:id (admin)
// Also removes the user's own records so nothing is left without an owner.
exports.remove = requireUser(async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ message: "Admin access required" });
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  await Promise.all(
    [Workout, Sleep, Meal, Goal].map((Model) => Model.deleteMany({ owner: user._id }))
  );
  res.json({ message: "User deleted", id: user._id });
});
