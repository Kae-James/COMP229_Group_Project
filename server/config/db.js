const mongoose = require("mongoose");

// One shared connection. Locally it's opened once at startup; on Vercel each
// serverless call awaits it, and warm instances reuse the open connection.
let connection = null;

const connectDB = () => {
  if (!connection) {
    connection = mongoose
      .connect(process.env.MONGO_URI, { dbName: "ActiveEra" })
      .then((conn) => {
        console.log("MongoDB connected successfully!");
        return conn;
      })
      .catch((error) => {
        connection = null; // let the next request try again
        console.error("MongoDB connection failed:", error.message);
        throw error;
      });
  }
  return connection;
};

module.exports = connectDB;
