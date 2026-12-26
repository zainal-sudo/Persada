// routes/daftar/settingHargaRoutes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/daftar/settingHargaController");
const { verifyToken, checkPermission } = require("../../middleware/authMiddleware");
const { resolveMenuId } = require("../../middleware/resolveMenuId");

router.use(verifyToken);
router.use(resolveMenuId);

router.get("/", checkPermission("view"), ctrl.getBrowse);
router.get("/:id", checkPermission("view"), ctrl.getDetail);
router.post("/", checkPermission("insert"), ctrl.createData);
router.put("/:id", checkPermission("edit"), ctrl.updateData);
router.delete("/:id", checkPermission("delete"), ctrl.deleteData);

module.exports = router;
