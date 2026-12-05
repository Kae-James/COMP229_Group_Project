require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");

// Local entry point (npm start / npm run dev). On Vercel, api/index.js is used instead.
const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`API running at http://localhost:${PORT}/api`));
  })
  .catch(() => process.exit(1));
