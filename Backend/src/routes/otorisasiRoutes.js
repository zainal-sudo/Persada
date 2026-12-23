// routes/otorisasiRoutes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/otorisasiController");
const { verifyToken } = require("../middleware/authMiddleware");

// Kasir membuka dialog → backend catat konteks + kasih kode
router.post("/request", verifyToken, ctrl.request);

// Rate limiter sederhana utk endpoint detail kode otorisasi mobile
const detailHits = new Map();
const otorisasiRateLimit = (req, res, next) => {
  const key = req.ip || req.socket?.remoteAddress || "unknown";
  const now = Date.now();
  let entry = detailHits.get(key);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + 60 * 1000 };
    detailHits.set(key, entry);
  }
  entry.count += 1;
  if (entry.count > 30) {
    return res.status(429).json({ success: false, message: "Terlalu banyak permintaan." });
  }
  next();
};

// Detail utk app mobile — publik (cabang ditemukan otomatis dari kode, dibatasi rate limit)
router.get("/:kode", otorisasiRateLimit, ctrl.getDetail);

// Kasir ketik password di dialog web → verifikasi + tandai DONE
router.post("/:kode/verify", verifyToken, ctrl.verify);

module.exports = router;