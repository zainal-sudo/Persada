// routes/laporan/pencapaianFormasiRoutes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/laporan/pencapaianFormasiController");
const { verifyToken, checkPermission } = require("../../middleware/authMiddleware");
const { resolveMenuId } = require("../../middleware/resolveMenuId");

router.use(resolveMenuId);

router.get("/default-period", verifyToken, checkPermission("view"), ctrl.getDefaultPeriod);
router.get("/", verifyToken, checkPermission("view"), ctrl.getBrowse);

module.exports = router;
