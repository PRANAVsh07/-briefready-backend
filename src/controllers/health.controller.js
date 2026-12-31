import mongoose from "mongoose";

export const getHealth = (req, res) => {
  const isDatabaseConnected = mongoose.connection.readyState === 1;

  res.status(isDatabaseConnected ? 200 : 503).json({
    success: isDatabaseConnected,
    message: isDatabaseConnected
      ? "BriefReady API and database are running"
      : "BriefReady API is running but the database is unavailable",
    timestamp: new Date().toISOString()
  });
};
