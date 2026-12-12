// routes/penjualan/ubahStatusFakturRoutes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/penjualan/ubahStatusFakturController");
const { verifyToken, checkPermission } = require("../../middleware/authMiddleware");
const { resolveMenuId } = require("../../middleware/resolveMenuId");

router.use(resolveMenuId);

router.get("/", verifyToken, checkPermission("view"), ctrl.getList);
router.put("/", verifyToken, checkPermission("edit"), ctrl.updateStatus);

module.exports = router;
