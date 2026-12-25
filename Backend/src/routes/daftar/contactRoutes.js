// routes/daftar/contactRoutes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/daftar/contactController");
const { verifyToken, checkPermission } = require("../../middleware/authMiddleware");
const { resolveMenuId } = require("../../middleware/resolveMenuId");

router.use(verifyToken);
router.use(resolveMenuId);

router.get("/", checkPermission("view"), ctrl.getBrowse);
router.delete("/:id", checkPermission("delete"), ctrl.deleteData);

module.exports = router;
