// controllers/pembelian/generatePoBpbKonsinyasiController.js
const svc = require("../../services/pembelian/generatePoBpbKonsinyasiService");

const getBrowse = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const data = await svc.getBrowse({ startDate, endDate });
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

const getDetail = async (req, res) => {
  try {
    const data = await svc.getDetail(decodeURIComponent(req.params.nomor));
    res.json({ success: true, data });
  } catch (e) {
    res.status(404).json({ success: false, message: e.message });
  }
};

const getSuppliers = async (req, res) => {
  try {
    const data = await svc.getSupplierOptions(req.query.search || "");
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

const getGudang = async (req, res) => {
  try {
    const data = await svc.getGudangOptions();
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

const previewSales = async (req, res) => {
  try {
    const { startDate, endDate, supKode } = req.query;
    const data = await svc.previewSales({ startDate, endDate, supKode });
    res.json({ success: true, data });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
};

const saveGenerate = async (req, res) => {
  try {
    const data = await svc.saveGenerate(req.body, req.user);
    res.json({
      success: true,
      data,
      message: `Berhasil menyimpan PO ${data.poNomor} dan BPB ${data.bpbNomor}.`,
    });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
};

module.exports = {
  getBrowse,
  getDetail,
  getSuppliers,
  getGudang,
  previewSales,
  saveGenerate,
};
