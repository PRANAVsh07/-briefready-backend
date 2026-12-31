import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error("JWT_SECRET must be at least 32 characters long");
    }

    await connectDatabase();

    app.listen(PORT, () => {
      console.log(`BriefReady API listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start BriefReady API:", error.message);
    process.exit(1);
  }
};

startServer();
