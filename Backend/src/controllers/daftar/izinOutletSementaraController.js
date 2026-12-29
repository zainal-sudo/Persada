// controllers/daftar/izinOutletSementaraController.js
const svc = require("../../services/daftar/izinOutletSementaraService");

const getBrowse = async (req, res) => {
  try {
    const data = await svc.getBrowse(req.query.search || "");
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

const saveIzinSementara = async (req, res) => {
  try {
    const data = await svc.saveIzinSementara(req.body || {}, req.user);
    res.json({
      success: true,
      message: `Izin sementara berhasil disimpan untuk ${data.updated} outlet.`,
      data,
    });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
};

module.exports = { getBrowse, saveIzinSementara };
