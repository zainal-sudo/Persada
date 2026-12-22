// routes/pembelian/generatePoBpbKonsinyasiRoutes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/pembelian/generatePoBpbKonsinyasiController");
const { verifyToken, checkPermission } = require("../../middleware/authMiddleware");
const { resolveMenuId } = require("../../middleware/resolveMenuId");

router.use(resolveMenuId);

router.get("/", verifyToken, checkPermission("view"), ctrl.getBrowse);
router.get("/suppliers", verifyToken, checkPermission("view"), ctrl.getSuppliers);
router.get("/gudang", verifyToken, checkPermission("view"), ctrl.getGudang);
router.get("/preview", verifyToken, checkPermission("view"), ctrl.previewSales);
router.get("/:nomor", verifyToken, checkPermission("view"), ctrl.getDetail);
router.post("/save", verifyToken, checkPermission("insert"), ctrl.saveGenerate);

module.exports = router;
