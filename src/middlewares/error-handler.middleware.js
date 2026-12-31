export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const isMalformedJson =
    error instanceof SyntaxError &&
    error.status === 400 &&
    error.type === "entity.parse.failed";

  const statusCode = isMalformedJson ? 400 : error.statusCode || 500;
  const message = isMalformedJson
    ? "Invalid JSON payload"
    : statusCode >= 500
      ? "Internal server error"
      : error.message || "Request failed";

  res.status(statusCode).json({
    success: false,
    message
  });
};
