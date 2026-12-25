const svc = require("../../services/daftar/customerFormService");

const getJenisCustomer = async (req, res) => {
  try {
    const data = await svc.getJenisCustomer();
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

const getGolonganCustomer = async (req, res) => {
  try {
    const data = await svc.getGolonganCustomer();
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

const getArea = async (req, res) => {
  try {
    const data = await svc.getArea();
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

const getContacts = async (req, res) => {
  try {
    const data = await svc.getContacts(req.query.search || "");
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

const getMarketing = async (req, res) => {
  try {
    const data = await svc.getMarketing(req.query.search || "");
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

const getDetailForm = async (req, res) => {
  try {
    const data = await svc.getDetailForm(decodeURIComponent(req.params.kode));
    res.json({ success: true, data });
  } catch (e) {
    res.status(404).json({ success: false, message: e.message });
  }
};

const saveData = async (req, res) => {
  try {
    const data = await svc.saveData(req.body, req.user);
    res.json({ success: true, data, message: "Customer berhasil disimpan." });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
};

const uploadDokumen = async (req, res) => {
  try {
    const data = await svc.uploadDokumen(
      decodeURIComponent(req.params.kode),
      req.params.field,
      req.body,
      req.user
    );
    res.json({ success: true, data, message: "Dokumen berhasil diunggah." });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
};

const getDokumen = async (req, res) => {
  try {
    const doc = await svc.getDokumen(
      decodeURIComponent(req.params.kode),
      req.params.field
    );
    res.setHeader("Content-Type", doc.mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "sandbox");
    res.setHeader("Content-Disposition", `inline; filename="${doc.filename}"`);
    res.send(doc.buffer);
  } catch (e) {
    res.status(404).json({ success: false, message: e.message });
  }
};

const deleteDokumen = async (req, res) => {
  try {
    const data = await svc.deleteDokumen(
      decodeURIComponent(req.params.kode),
      req.params.field,
      req.user
    );
    res.json({ success: true, data, message: "Dokumen berhasil dihapus." });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
};

module.exports = {
  getJenisCustomer,
  getGolonganCustomer,
  getArea,
  getContacts,
  getMarketing,
  getDetailForm,
  saveData,
  uploadDokumen,
  getDokumen,
  deleteDokumen,
};