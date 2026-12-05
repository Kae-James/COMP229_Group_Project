const express = require("express");
const cors = require("cors");

// The Express app on its own, with no database connection or listen().
// server.js starts it locally; tests import it directly.
const app = express();

// CLIENT_URL can list several addresses, comma-separated
// (e.g. the deployed site and localhost for development).
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

// Public health check
app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/users", require("./routes/user.routes"));
app.use("/api/workouts", require("./routes/workout.routes"));
app.use("/api/sleep", require("./routes/sleep.routes"));
app.use("/api/meals", require("./routes/meal.routes"));
app.use("/api/goals", require("./routes/goal.routes"));

// Unknown route
app.use((req, res) => res.status(404).json({ message: "Route not found" }));

// Central error handler (Express 5 forwards async errors here)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.name === "ValidationError") {
    return res.status(400).json({ message: err.message });
  }
  if (err.name === "CastError") {
    return res.status(400).json({ message: `Invalid ${err.path}: ${err.value}` });
  }
  if (err.code === 11000) {
    return res.status(400).json({ message: "Email is already in use" });
  }
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Server error" });
});

module.exports = app;
