// controllers/daftar/contactController.js
const svc = require("../../services/daftar/contactService");

const getBrowse = async (req, res) => {
  try {
    const data = await svc.getBrowse();
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

const deleteData = async (req, res) => {
  try {
    const data = await svc.deleteData(req.params.id);
    res.json({ success: true, data, message: "Contact berhasil dihapus." });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
};

module.exports = { getBrowse, deleteData };
