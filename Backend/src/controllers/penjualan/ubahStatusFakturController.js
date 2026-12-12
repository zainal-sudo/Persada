// controllers/penjualan/ubahStatusFakturController.js
const svc = require("../../services/penjualan/ubahStatusFakturService");

const getList = async (req, res) => {
  try {
    const { startDate, endDate, spKembali, fakturKembali, search } = req.query;
    const data = await svc.getList({
      startDate,
      endDate,
      spKembali,
      fakturKembali,
      search,
    });
    res.json({ success: true, data });
  } catch (e) {
    const status = /tidak valid/i.test(e.message) ? 400 : 500;
    res.status(status).json({ success: false, message: e.message });
  }
};

const updateStatus = async (req, res) => {
  try {
    const payload = Array.isArray(req.body?.items) ? req.body.items : req.body;
    const data = await svc.updateStatus(payload, req.user?.kode);
    res.json({
      success: true,
      data,
      message: `${data.updatedCount} faktur berhasil diperbarui.`,
    });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
};

module.exports = {
  getList,
  updateStatus,
};
