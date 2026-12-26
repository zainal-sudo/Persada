// controllers/daftar/settingHargaController.js
const svc = require("../../services/daftar/settingHargaService");

const getBrowse = async (req, res) => {
  try {
    const data = await svc.getBrowse();
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

const createData = async (req, res) => {
  try {
    const data = await svc.createData(req.body || {}, req.user);
    res.json({ success: true, message: "Setting harga berhasil ditambahkan.", data });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
};

const deleteData = async (req, res) => {
  try {
    await svc.deleteData(req.params.id);
    res.json({ success: true, message: "Setting harga berhasil dihapus." });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
};

const getDetail = async (req, res) => {
  try {
    const data = await svc.getDetail(req.params.id);
    res.json({ success: true, data });
  } catch (e) {
    res.status(404).json({ success: false, message: e.message });
  }
};

const updateData = async (req, res) => {
  try {
    const data = await svc.updateData(req.params.id, req.body || {}, req.user);
    res.json({ success: true, message: "Setting harga berhasil diperbarui.", data });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
};

module.exports = { getBrowse, getDetail, createData, updateData, deleteData };
