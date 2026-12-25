const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/daftar/customerFormController");
const { verifyToken, checkPermission } = require("../../middleware/authMiddleware");
const { resolveMenuId } = require("../../middleware/resolveMenuId");

// Auto-resolve menuId dari path /daftar/customer
router.use(resolveMenuId);

const rawUpload = (req, res, next) => {
  express.raw({ type: () => true, limit: "6mb" })(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: "Ukuran file terlalu besar. Maksimal 5 MB.",
      });
    }
    next();
  });
};

router.get("/jenis-customer", verifyToken, checkPermission("view"), ctrl.getJenisCustomer);
router.get("/golongan-customer", verifyToken, checkPermission("view"), ctrl.getGolonganCustomer);
router.get("/area", verifyToken, checkPermission("view"), ctrl.getArea);
router.get("/contacts", verifyToken, checkPermission("view"), ctrl.getContacts);
router.get("/marketing", verifyToken, checkPermission("view"), ctrl.getMarketing);
router.get("/:kode/dokumen/:field", verifyToken, checkPermission("view"), ctrl.getDokumen);
router.put("/:kode/dokumen/:field", verifyToken, checkPermission("insert"), rawUpload, ctrl.uploadDokumen);
router.delete("/:kode/dokumen/:field", verifyToken, checkPermission("insert"), ctrl.deleteDokumen);
router.get("/:kode", verifyToken, checkPermission("view"), ctrl.getDetailForm);
router.post("/save", verifyToken, checkPermission("insert"), ctrl.saveData);

module.exports = router;