const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/tools/masterUserController");
const {
  verifyToken,
  checkPermission,
} = require("../../middleware/authMiddleware");
const { resolveMenuId } = require("../../middleware/resolveMenuId");

router.use(verifyToken);
router.use(resolveMenuId);

router.get("/", checkPermission("view"), ctrl.getBrowse);
router.delete("/:kode", checkPermission("delete"), ctrl.deleteUser);

module.exports = router;
