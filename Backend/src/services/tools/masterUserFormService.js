const bcrypt = require("bcryptjs");
const db = require("../../config/database");

// ── Daftar cabang (single-database krm) ───────────────────────────────
const getCabangList = async () => [process.env.DB_NAME || "krm"];

// ── Daftar menu (men_modul=1 = Finance) ──────────────────────────────
const getAllMenus = async () => {
  const [rows] = await db.query(
    `SELECT
       men_id         AS id,
       men_nama       AS kode,
       men_keterangan AS nama
     FROM tmenu
     WHERE men_modul = 1
     ORDER BY men_id`,
  );
  return rows;
};

// ── Detail user + hak akses ──────────────────────────────────────────
const getDetail = async (kode) => {
  const [[user]] = await db.query(
    `SELECT
       user_kode          AS kode,
       user_nama          AS nama,
       ''                 AS password,
       user_cabang        AS cabang,
       user_aktif         AS aktif,
       user_edit_report   AS editReport
     FROM tuser
     WHERE user_kode = ?`,
    [kode],
  );
  if (!user) return null;

  const [menus] = await db.query(
    `SELECT
       hak_men_id      AS menu_id,
       hak_men_insert  AS insert_,
       hak_men_edit    AS edit_,
       hak_men_delete  AS delete_
     FROM thakuser
     WHERE hak_user_kode = ?`,
    [kode],
  );

  return { ...user, menus };
};

// ── Simpan user + hak akses ──────────────────────────────────────────
const save = async (data, isEdit) => {
  const { kode, nama, password, cabang, aktif, editReport, menus } = data;

  if (!kode || !kode.trim()) throw new Error("Kode user wajib diisi.");
  if (!nama || !nama.trim()) throw new Error("Nama user wajib diisi.");

  if (isEdit) {
    if (password && String(password).trim() !== "") {
      const hashed = await bcrypt.hash(String(password), 10);
      await db.query(
        `UPDATE tuser SET
           user_nama         = ?,
           user_password     = ?,
           user_cabang       = ?,
           user_aktif        = ?,
           user_edit_report  = ?,
           date_modify       = NOW()
         WHERE user_kode = ?`,
        [nama, hashed, cabang, aktif, editReport ?? 0, kode],
      );
    } else {
      await db.query(
        `UPDATE tuser SET
           user_nama         = ?,
           user_cabang       = ?,
           user_aktif        = ?,
           user_edit_report  = ?,
           date_modify       = NOW()
         WHERE user_kode = ?`,
        [nama, cabang, aktif, editReport ?? 0, kode],
      );
    }
  } else {
    const [[existing]] = await db.query(
      `SELECT user_kode FROM tuser WHERE user_kode = ?`,
      [kode],
    );
    if (existing) throw new Error("Kode user sudah digunakan.");
    if (!password || String(password).trim().length < 6) {
      throw new Error("Password user baru minimal 6 karakter.");
    }
    const hashed = await bcrypt.hash(String(password), 10);

    await db.query(
      `INSERT INTO tuser
         (user_kode, user_nama, user_password, user_cabang,
          user_aktif, user_edit_report, date_create)
       VALUES (?, ?, ?, ?, ?, ?, NOW())`,
      [kode, nama, hashed, cabang, aktif, editReport ?? 0],
    );
  }

  // Hapus semua hak lama → insert yang punya minimal satu Y
  await db.query(`DELETE FROM thakuser WHERE hak_user_kode = ?`, [kode]);

  if (menus && menus.length > 0) {
    const filtered = menus.filter(
      (m) =>
        m.insert_ === "Y" ||
        m.edit_ === "Y" ||
        m.delete_ === "Y",
    );

    if (filtered.length > 0) {
      const values = filtered.map((m) => [
        kode,
        m.menu_id,
        m.insert_ || "N",
        m.edit_ || "N",
        m.delete_ || "N",
      ]);
      await db.query(
        `INSERT INTO thakuser
           (hak_user_kode, hak_men_id, hak_men_insert, hak_men_edit, hak_men_delete)
         VALUES ?`,
        [values],
      );
    }
  }

  return { kode };
};

module.exports = { getCabangList, getAllMenus, getDetail, save };
