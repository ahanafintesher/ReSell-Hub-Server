const cors = require("cors");

const corsMiddleware = cors({
  origin: "*",
  credentials: false,
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "stripe-signature",
    "X-Requested-With",
    "Accept",
  ],
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
});

module.exports = {
  corsMiddleware,
};
