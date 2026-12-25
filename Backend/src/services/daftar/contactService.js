// services/daftar/contactService.js
const db = require("../../config/database");

const getBrowse = async () => {
  const [rows] = await db.query(
    `SELECT
       c.cont_id AS Id,
       c.cont_nama AS Nama,
       IFNULL(c.cont_alamat, '') AS Alamat,
       (SELECT COUNT(*) FROM tcustomercontact cc WHERE cc.cc_cont_id = c.cont_id) AS Jml_Outlet
     FROM tcontact c
     ORDER BY c.cont_nama, c.cont_id`
  );
  return rows;
};

const deleteData = async (id) => {
  const contId = Number(id);
  if (!Number.isInteger(contId) || contId <= 0) {
    throw new Error("ID contact tidak valid.");
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(`DELETE FROM tcustomercontact WHERE cc_cont_id = ?`, [contId]);
    const [res] = await conn.query(`DELETE FROM tcontact WHERE cont_id = ?`, [contId]);
    if (res.affectedRows === 0) {
      throw new Error("Contact tidak ditemukan.");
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

module.exports = { getBrowse, deleteData };
