// routes/daftar/izinOutletSementaraRoutes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/daftar/izinOutletSementaraController");
const { verifyToken, checkPermission } = require("../../middleware/authMiddleware");
const { resolveMenuId } = require("../../middleware/resolveMenuId");

router.use(verifyToken);
router.use(resolveMenuId);

router.get("/", checkPermission("view"), ctrl.getBrowse);
router.post("/save", checkPermission("edit"), ctrl.saveIzinSementara);

module.exports = router;
