// Vercel serverless entry point. vercel.json sends every request here.
// Environment variables come from the Vercel project settings, not a .env file.
const app = require("../app");
const connectDB = require("../config/db");

module.exports = async (req, res) => {
  try {
    await connectDB();
  } catch {
    return res.status(503).json({ message: "Database unavailable, please try again" });
  }
  return app(req, res);
};
