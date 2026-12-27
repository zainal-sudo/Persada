const db = require("../../config/database");

const getDetailForm = async (prc_kode) => {
  const [[row]] = await db.query(
    `SELECT
       prc_kode AS kode,
       IFNULL(prc_nama, '') AS nama,
       IFNULL(prc_prefix, '') AS prefix,
       IFNULL(prc_isdefault, 0) AS isDefault
     FROM tprincipal
     WHERE prc_kode = ?`,
    [prc_kode]
  );

  if (!row) throw new Error("Principal tidak ditemukan.");
  return { ...row, isDefault: Number(row.isDefault) === 1 };
};

const saveData = async (payload) => {
  const { isEdit, kode, nama, prefix, isDefault } = payload;
  const isDefaultVal =
    isDefault === true || isDefault === 1 || isDefault === "1" || isDefault === "true" ? 1 : 0;

  if (!kode || !String(kode).trim()) {
    throw new Error("Kode principal harus diisi.");
  }
  if (!nama || !String(nama).trim()) {
    throw new Error("Nama principal harus diisi.");
  }

  const conn = await db.getConnection();
  await conn.beginTransaction();

  try {
    if (isDefaultVal === 1) {
      await conn.query(`UPDATE tprincipal SET prc_isdefault = 0 WHERE prc_kode <> ?`, [kode]);
    }

    if (isEdit) {
      await conn.query(
        `UPDATE tprincipal SET prc_nama = ?, prc_prefix = ?, prc_isdefault = ? WHERE prc_kode = ?`,
        [nama, prefix || "", isDefaultVal, kode]
      );
    } else {
      const [[exist]] = await conn.query(
        `SELECT prc_kode FROM tprincipal WHERE prc_kode = ?`,
        [kode]
      );
      if (exist) {
        throw new Error(`Kode principal '${kode}' sudah terdaftar.`);
      }

      await conn.query(
        `INSERT INTO tprincipal (prc_kode, prc_nama, prc_prefix, prc_isdefault) VALUES (?, ?, ?, ?)`,
        [kode, nama, prefix || "", isDefaultVal]
      );
    }

    await conn.commit();
    conn.release();
    return { kode };
  } catch (e) {
    await conn.rollback();
    conn.release();
    throw e;
  }
};

module.exports = {
  getDetailForm,
  saveData,
};
