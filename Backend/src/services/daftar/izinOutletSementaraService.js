// services/daftar/izinOutletSementaraService.js
const db = require("../../config/database");

const getBrowse = async (search = "") => {
  const q = `%${String(search || "").trim()}%`;
  const [rows] = await db.query(
    `SELECT
       c.Cus_kode AS Kode,
       c.Cus_nama AS Nama,
       IFNULL(c.Cus_kota, '') AS Kota,
       IFNULL(DATE_FORMAT(c.cus_masa_sia, '%Y-%m-%d'), '') AS Masa_SIA,
       IFNULL(DATE_FORMAT(c.cus_masa_sipa, '%Y-%m-%d'), '') AS Masa_SIPA,
       IFNULL(DATE_FORMAT(c.cus_masa_sementara, '%Y-%m-%d'), '') AS Masa_Sementara,
       IFNULL(c.cus_alasan_perpanjangan, '') AS Alasan_Perpanjangan
     FROM tcustomer c
     WHERE (? = '' OR c.Cus_kode LIKE ? OR c.Cus_nama LIKE ? OR IFNULL(c.Cus_kota, '') LIKE ?)
     ORDER BY
       (CASE WHEN c.cus_masa_sementara IS NOT NULL AND c.cus_masa_sementara >= CURDATE() THEN 0 ELSE 1 END),
       c.Cus_nama ASC`,
    [String(search || "").trim(), q, q, q]
  );
  return rows;
};

const saveIzinSementara = async ({ kodes, masaSementara, alasan }, user) => {
  if (!Array.isArray(kodes) || kodes.length === 0) {
    throw new Error("Pilih minimal satu outlet terlebih dahulu.");
  }
  const cleanKodes = [...new Set(kodes.map((k) => String(k || "").trim()).filter(Boolean))];
  if (cleanKodes.length === 0) {
    throw new Error("Kode outlet tidak valid.");
  }
  const tgl = String(masaSementara || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) {
    throw new Error("Tanggal 'Diizinkan sampai' wajib diisi (YYYY-MM-DD).");
  }
  const alasanClean = String(alasan || "").trim().slice(0, 100);
  if (!alasanClean) {
    throw new Error("Alasan perpanjangan wajib diisi.");
  }

  const conn = await db.getConnection();
  await conn.beginTransaction();
  try {
    const placeholders = cleanKodes.map(() => "?").join(", ");
    const [res] = await conn.query(
      `UPDATE tcustomer
       SET cus_masa_sementara = ?,
           cus_alasan_perpanjangan = ?,
           date_modified = NOW(),
           user_modified = ?
       WHERE Cus_kode IN (${placeholders})`,
      [tgl, alasanClean, user?.kode || "", ...cleanKodes]
    );
    await conn.commit();
    return { updated: res.affectedRows };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
};

module.exports = { getBrowse, saveIzinSementara };
