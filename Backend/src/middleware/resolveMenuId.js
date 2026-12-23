// middleware/resolveMenuId.js
const db = require("../config/database");

/**
 * Middleware untuk resolve menuId otomatis dari route path.
 * Coba exact match dulu di tmenu.men_route, lalu potong segmen terakhir
 * hingga cocok (mis. /daftar/customer/form -> /daftar/customer).
 * Jika query DB gagal, fail-closed dengan HTTP 500.
 */
const resolveMenuId = async (req, res, next) => {
  try {
    const apiPath = req.baseUrl || req.originalUrl.split("?")[0];
    let routePath = apiPath.replace(/^\/api/, "").replace(/\/$/, "");

    if (!routePath) {
      req.menuId = null;
      return next();
    }

    // Exact match dulu, lalu potong segmen terakhir (mis. /form)
    let candidate = routePath;
    let foundMenuId = null;

    while (candidate) {
      const [rows] = await db.query(
        `SELECT MEN_ID FROM tmenu WHERE men_route = ? LIMIT 1`,
        [candidate]
      );
      if (rows.length > 0) {
        foundMenuId = rows[0].MEN_ID;
        break;
      }
      const idx = candidate.lastIndexOf("/");
      if (idx <= 0) break;
      candidate = candidate.slice(0, idx);
    }

    req.menuId = foundMenuId;
    next();
  } catch (error) {
    console.error("⚠️ Gagal resolve menuId:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Gagal memeriksa menu akses." });
  }
};

module.exports = { resolveMenuId };
