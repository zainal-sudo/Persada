// controllers/laporan/trackingFakturController.js
const svc = require("../../services/laporan/trackingFakturService");

const getBrowse = async (req, res) => {
  try {
    const {
      startDate,
      endDate,
      statusPelunasan,
      spKembali,
      fakturKembali,
      pengajuanFinance,
      search,
    } = req.query;

    const data = await svc.getBrowse({
      startDate,
      endDate,
      statusPelunasan,
      spKembali,
      fakturKembali,
      pengajuanFinance,
      search,
    });
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

module.exports = {
  getBrowse,
};
