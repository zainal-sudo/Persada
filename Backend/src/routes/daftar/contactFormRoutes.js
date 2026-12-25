// routes/daftar/contactFormRoutes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/daftar/contactFormController");
const { verifyToken, checkPermission } = require("../../middleware/authMiddleware");
const { resolveMenuId } = require("../../middleware/resolveMenuId");

router.use(verifyToken);
router.use(resolveMenuId);

router.get("/outlets", checkPermission("view"), ctrl.getOutlets);
router.get("/:id", checkPermission("view"), ctrl.getDetailForm);
router.post("/save", checkPermission("save"), ctrl.saveData);

module.exports = router;
