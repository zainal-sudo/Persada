const express = require("express");
const router = express.Router();
const controller = require("../controllers/authController");
const { verifyToken } = require("../middleware/authMiddleware");

// Rate limiter sederhana in-memory (tanpa dependensi eksternal)
const createRateLimiter = ({ windowMs, max, message }) => {
  const hits = new Map();
  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || now > entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ success: false, message });
    }
    next();
  };
};

const loginLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 15,
  message: "Terlalu banyak percobaan login. Silakan coba lagi dalam 1 menit.",
});

const usersLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: "Terlalu banyak permintaan. Silakan coba lagi nanti.",
});

router.get("/cabang", controller.getCabang);
router.post("/login", loginLimiter, controller.login);
router.get("/users", usersLimiter, controller.getUsers);
router.get("/me", verifyToken, controller.me);
router.post("/change-password", verifyToken, controller.changePassword);

module.exports = router;
