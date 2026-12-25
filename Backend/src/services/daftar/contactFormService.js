// services/daftar/contactFormService.js
const db = require("../../config/database");

const getOutlets = async (search = "") => {
  const like = `%${String(search || "").trim()}%`;
  const [rows] = await db.query(
    `SELECT
       Cus_kode AS kode,
       IFNULL(Cus_nama, '') AS nama,
       IFNULL(Cus_alamat, '') AS alamat,
       IFNULL(Cus_kota, '') AS kota
     FROM tcustomer
     WHERE Cus_kode LIKE ? OR Cus_nama LIKE ? OR IFNULL(Cus_kota, '') LIKE ?
     ORDER BY Cus_nama, Cus_kode
     LIMIT 50`,
    [like, like, like]
  );
  return rows;
};

const getDetailForm = async (id) => {
  const contId = Number(id);
  if (!Number.isInteger(contId) || contId <= 0) {
    throw new Error("ID contact tidak valid.");
  }

  const [[row]] = await db.query(
    `SELECT
       cont_id AS id,
       cont_nama AS nama,
       IFNULL(cont_alamat, '') AS alamat
     FROM tcontact
     WHERE cont_id = ?
     LIMIT 1`,
    [contId]
  );
  if (!row) throw new Error("Contact tidak ditemukan.");

  const [outlets] = await db.query(
    `SELECT
       c.Cus_kode AS kode,
       IFNULL(c.Cus_nama, '') AS nama,
       IFNULL(c.Cus_alamat, '') AS alamat,
       IFNULL(c.Cus_kota, '') AS kota
     FROM tcustomercontact cc
     INNER JOIN tcustomer c ON c.Cus_kode = cc.cc_cust_id
     WHERE cc.cc_cont_id = ?
     ORDER BY c.Cus_nama, c.Cus_kode`,
    [contId]
  );

  return { ...row, outlets };
};

const saveData = async (payload) => {
  const { isEdit, id, nama, alamat, outletKodes } = payload || {};
  const cleanNama = String(nama || "").trim().slice(0, 50);
  const cleanAlamat = String(alamat || "").trim().slice(0, 100);

  if (!cleanNama) {
    throw new Error("Nama contact wajib diisi.");
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    let contId = Number(id) || 0;

    if (isEdit) {
      if (contId <= 0) throw new Error("ID contact tidak valid.");
      const [res] = await conn.query(
        `UPDATE tcontact SET cont_nama = ?, cont_alamat = ? WHERE cont_id = ?`,
        [cleanNama, cleanAlamat, contId]
      );
      if (res.affectedRows === 0) {
        const [[exist]] = await conn.query(
          `SELECT cont_id FROM tcontact WHERE cont_id = ? LIMIT 1`,
          [contId]
        );
        if (!exist) throw new Error("Contact tidak ditemukan.");
      }
    } else {
      const [res] = await conn.query(
        `INSERT INTO tcontact (cont_nama, cont_alamat) VALUES (?, ?)`,
        [cleanNama, cleanAlamat]
      );
      contId = res.insertId;
    }

    if (Array.isArray(outletKodes)) {
      await conn.query(`DELETE FROM tcustomercontact WHERE cc_cont_id = ?`, [contId]);
      const uniqueOutlets = [
        ...new Set(outletKodes.map((k) => String(k || "").trim()).filter(Boolean)),
      ];
      for (const cusKode of uniqueOutlets) {
        await conn.query(
          `INSERT IGNORE INTO tcustomercontact (cc_cust_id, cc_cont_id) VALUES (?, ?)`,
          [cusKode, contId]
        );
      }
    }

    await conn.commit();
    return { id: contId };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
};

module.exports = {
  getOutlets,
  getDetailForm,
  saveData,
};
