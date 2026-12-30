export const getHealth = (req, res) => {
  res.status(200).json({
    success: true,
    message: "BriefReady API is running",
    timestamp: new Date().toISOString()
  });
};
