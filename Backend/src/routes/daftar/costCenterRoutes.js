const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/daftar/costCenterController");
const {
  verifyToken,
  checkPermission,
} = require("../../middleware/authMiddleware");
const { resolveMenuId } = require("../../middleware/resolveMenuId");

router.use(verifyToken);
router.use(resolveMenuId);

router.get("/", checkPermission("view"), ctrl.getAll);
router.get("/:kode", checkPermission("view"), ctrl.getById);
router.post("/save", checkPermission("insert"), ctrl.saveData);
router.delete("/:kode", checkPermission("delete"), ctrl.deleteData);

module.exports = router;
