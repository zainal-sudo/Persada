// services/daftar/formasiFormService.js
const db = require("../../config/database");

const getOptions = async (search = "") => {
  const [rows] = await db.query(
    `SELECT f.tf_id AS id,
            f.tf_nama AS nama,
            IFNULL(f.tf_type, '') AS type,
            f.tf_parent_id AS parentId
       FROM tformasi f
       LEFT JOIN ttype t ON t.tt_kode = f.tf_type
      WHERE (? = '' OR f.tf_nama LIKE ?)
      ORDER BY IFNULL(t.tt_level, 999), f.tf_nama`,
    [search, `%${search}%`]
  );
  return rows;
};

const getTypeOptions = async (search = "") => {
  const [rows] = await db.query(
    `SELECT tt_kode AS kode,
            IFNULL(tt_keterrangan, '') AS keterangan,
            IFNULL(tt_level, 0) AS level
       FROM ttype
      WHERE (? = '' OR tt_kode LIKE ? OR IFNULL(tt_keterrangan, '') LIKE ?)
      ORDER BY IFNULL(tt_level, 999), tt_kode`,
    [search, `%${search}%`, `%${search}%`]
  );
  return rows;
};

const getDivisiOptions = async (search = "") => {
  const [rows] = await db.query(
    `SELECT prc_kode AS kode,
            IFNULL(prc_nama, '') AS nama
       FROM tprincipal
      WHERE (? = '' OR prc_kode LIKE ? OR IFNULL(prc_nama, '') LIKE ?)
      ORDER BY prc_kode`,
    [search, `%${search}%`, `%${search}%`]
  );
  return rows;
};

const getDetailForm = async (id) => {
  const [[row]] = await db.query(
    `SELECT
       f.tf_id AS id,
       f.tf_nama AS nama,
       IFNULL(f.tf_principal, '') AS divisi,
       IFNULL(f.tf_type, '') AS type,
       f.tf_parent_id AS parentId
     FROM tformasi f
     WHERE f.tf_id = ?`,
    [id]
  );
  if (!row) throw new Error("Formasi tidak ditemukan.");

  const [areas] = await db.query(
    `SELECT sls_kode AS kode, sls_nama AS nama
       FROM tsalesman
      WHERE sls_formasi_id = ?
      ORDER BY sls_kode`,
    [id]
  );

  return { ...row, areas };
};

/**
 * Target bulanan formasi untuk 1 tahun.
 * tbulan (1..12) LEFT JOIN tformasitarget pada bulan yang sama.
 */
const getTargetBulanan = async (id, tahun) => {
  const [rows] = await db.query(
    `SELECT
       b.id AS periode,
       b.nama AS nama,
       IFNULL(t.tft_target, 0) AS target,
       IFNULL(t.tft_target_jenis, '') AS targetJenis,
       IFNULL(t.tft_additional_target_produk, '') AS additionalTargetProduk
     FROM tbulan b
     LEFT JOIN tformasitarget t
       ON t.tft_tf_id = ?
      AND YEAR(t.tft_bulan) = ?
      AND MONTH(t.tft_bulan) = b.id
     ORDER BY b.id`,
    [id, tahun]
  );
  return rows;
};

const toJsonText = (v) => {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "string") return v;
  try {
    return JSON.stringify(v);
  } catch {
    return null;
  }
};

const saveData = async (payload, user) => {
  const {
    isEdit,
    id,
    nama,
    divisi,
    type,
    parentId,
    tahun,
    target,
  } = payload;

  if (!nama || !String(nama).trim())
    throw new Error("Nama formasi wajib diisi.");

  const normalizedParentId = parentId ? Number(parentId) : null;

  const conn = await db.getConnection();
  await conn.beginTransaction();

  try {
    let actualId = id;

    if (isEdit) {
      const [[exist]] = await conn.query(
        `SELECT tf_id FROM tformasi WHERE tf_id = ?`,
        [id]
      );
      if (!exist) throw new Error("Formasi tidak ditemukan.");

      if (normalizedParentId && normalizedParentId === Number(id)) {
        throw new Error("Formasi tidak boleh menjadi induk bagi dirinya sendiri.");
      }
      if (normalizedParentId) {
        const [allRows] = await conn.query(
          `SELECT tf_id, tf_parent_id FROM tformasi`
        );
        const parentMap = new Map(
          allRows.map((r) => [
            Number(r.tf_id),
            r.tf_parent_id ? Number(r.tf_parent_id) : null,
          ])
        );
        let cur = normalizedParentId;
        const seen = new Set([Number(id)]);
        while (cur) {
          if (seen.has(cur)) {
            throw new Error("Relasi induk formasi tidak boleh membentuk siklus.");
          }
          seen.add(cur);
          cur = parentMap.get(cur) || null;
        }
      }

      await conn.query(
        `UPDATE tformasi SET
           tf_nama = ?, tf_principal = ?, tf_type = ?, tf_parent_id = ?,
           date_modified = NOW(), user_modified = ?
         WHERE tf_id = ?`,
        [
          String(nama).trim(),
          String(divisi || "").trim(),
          String(type || "").trim(),
          normalizedParentId,
          user.kode,
          id,
        ]
      );
    } else {
      const [ins] = await conn.query(
        `INSERT INTO tformasi
           (tf_nama, tf_principal, tf_type, tf_parent_id,
            date_create, user_create)
         VALUES (?, ?, ?, ?, NOW(), ?)`,
        [
          String(nama).trim(),
          String(divisi || "").trim(),
          String(type || "").trim(),
          normalizedParentId,
          user.kode,
        ]
      );
      actualId = ins.insertId;
    }

    // Target bulanan (full replace untuk tahun yang dikirim).
    if (tahun && Array.isArray(target)) {
      await conn.query(
        `DELETE FROM tformasitarget
          WHERE tft_tf_id = ? AND YEAR(tft_bulan) = ?`,
        [actualId, tahun]
      );

      for (const t of target) {
        const targetVal = Number(t.target) || 0;
        const jenisText = toJsonText(t.targetJenis);
        const addText = toJsonText(t.additionalTargetProduk);
        if (targetVal === 0 && !jenisText && !addText) continue;

        const bulan = `${tahun}-${String(t.periode).padStart(2, "0")}-01`;
        await conn.query(
          `INSERT INTO tformasitarget
             (tft_tf_id, tft_bulan, tft_target, tft_target_jenis,
              tft_additional_target_produk, tft_last_edited_at,
              date_create, user_create)
           VALUES (?, ?, ?, ?, ?, NOW(), NOW(), ?)
           ON DUPLICATE KEY UPDATE
             tft_target = VALUES(tft_target),
             tft_target_jenis = VALUES(tft_target_jenis),
             tft_additional_target_produk = VALUES(tft_additional_target_produk),
             tft_last_edited_at = NOW(),
             date_modified = NOW(),
             user_modified = ?`,
          [actualId, bulan, targetVal, jenisText, addText, user.kode, user.kode]
        );
      }
    }

    await conn.commit();
    return { id: actualId };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
};

module.exports = {
  getOptions,
  getTypeOptions,
  getDivisiOptions,
  getDetailForm,
  getTargetBulanan,
  saveData,
};
