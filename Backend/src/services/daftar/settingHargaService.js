// services/daftar/settingHargaService.js
const db = require("../../config/database");

const getBrowse = async () => {
  const [rows] = await db.query(
    `SELECT
       s.sh_id AS Id,
       s.sh_kode AS Kode,
       s.sh_nama AS Nama,
       s.sh_operasi AS Operasi,
       s.sh_nilai AS Nilai,
       s.sh_pembulatan AS Pembulatan
     FROM tsettingharga s
     ORDER BY s.sh_id ASC`
  );
  return rows;
};

const createData = async (payload, user) => {
  const kode = String(payload.kode || "").trim().toUpperCase();
  const nama = String(payload.nama || "").trim();
  const operasi = String(payload.operasi || "KALI").trim().toUpperCase();
  const nilai = Number(payload.nilai);
  const pembulatan = Number(payload.pembulatan || 0);

  if (!kode) throw new Error("Kode setting harga wajib diisi.");
  if (kode.length > 20) throw new Error("Kode maksimal 20 karakter.");
  if (!nama) throw new Error("Nama setting harga wajib diisi.");
  if (nama.length > 50) throw new Error("Nama maksimal 50 karakter.");
  if (!["KALI", "BAGI"].includes(operasi)) {
    throw new Error("Operasi harus KALI atau BAGI.");
  }
  if (!Number.isFinite(nilai) || nilai <= 0) {
    throw new Error("Nilai/faktor harus berupa angka lebih dari 0.");
  }
  if (!Number.isInteger(pembulatan) || pembulatan < 0) {
    throw new Error("Pembulatan harus berupa bilangan bulat >= 0.");
  }

  const conn = await db.getConnection();
  await conn.beginTransaction();
  try {
    const [exists] = await conn.query(
      `SELECT sh_id FROM tsettingharga WHERE sh_kode = ? LIMIT 1`,
      [kode]
    );
    if (exists.length > 0) {
      throw new Error(`Kode "${kode}" sudah digunakan.`);
    }

    const [result] = await conn.query(
      `INSERT INTO tsettingharga
         (sh_kode, sh_nama, sh_operasi, sh_nilai, sh_pembulatan, date_create, user_create)
       VALUES (?, ?, ?, ?, ?, NOW(), ?)`,
      [kode, nama, operasi, nilai, pembulatan, user?.kode || ""]
    );

    await conn.commit();
    return { id: result.insertId };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
};

const deleteData = async (id) => {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new Error("ID setting harga tidak valid.");
  }

  const conn = await db.getConnection();
  await conn.beginTransaction();
  try {
    const [exists] = await conn.query(
      `SELECT sh_id FROM tsettingharga WHERE sh_id = ? LIMIT 1`,
      [numId]
    );
    if (!exists.length) {
      throw new Error("Data setting harga tidak ditemukan.");
    }

    await conn.query(`DELETE FROM tsettingharga WHERE sh_id = ?`, [numId]);

    await conn.commit();
    return { deleted: true };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
};

const getDetail = async (id) => {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new Error("ID setting harga tidak valid.");
  }
  const [rows] = await db.query(
    `SELECT
       sh_id AS id,
       sh_kode AS kode,
       sh_nama AS nama,
       sh_operasi AS operasi,
       sh_nilai AS nilai,
       sh_pembulatan AS pembulatan
     FROM tsettingharga
     WHERE sh_id = ?
     LIMIT 1`,
    [numId]
  );
  if (!rows.length) {
    throw new Error("Data setting harga tidak ditemukan.");
  }
  return rows[0];
};

const updateData = async (id, payload, user) => {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new Error("ID setting harga tidak valid.");
  }

  const kode = String(payload.kode || "").trim().toUpperCase();
  const nama = String(payload.nama || "").trim();
  const operasi = String(payload.operasi || "KALI").trim().toUpperCase();
  const nilai = Number(payload.nilai);
  const pembulatan = Number(payload.pembulatan || 0);

  if (!kode) throw new Error("Kode setting harga wajib diisi.");
  if (kode.length > 20) throw new Error("Kode maksimal 20 karakter.");
  if (!nama) throw new Error("Nama setting harga wajib diisi.");
  if (nama.length > 50) throw new Error("Nama maksimal 50 karakter.");
  if (!["KALI", "BAGI"].includes(operasi)) {
    throw new Error("Operasi harus KALI atau BAGI.");
  }
  if (!Number.isFinite(nilai) || nilai <= 0) {
    throw new Error("Nilai/faktor harus berupa angka lebih dari 0.");
  }
  if (!Number.isInteger(pembulatan) || pembulatan < 0) {
    throw new Error("Pembulatan harus berupa bilangan bulat >= 0.");
  }

  const conn = await db.getConnection();
  await conn.beginTransaction();
  try {
    const [exists] = await conn.query(
      `SELECT sh_id FROM tsettingharga WHERE sh_id = ? LIMIT 1`,
      [numId]
    );
    if (!exists.length) {
      throw new Error("Data setting harga tidak ditemukan.");
    }

    const [dup] = await conn.query(
      `SELECT sh_id FROM tsettingharga WHERE sh_kode = ? AND sh_id <> ? LIMIT 1`,
      [kode, numId]
    );
    if (dup.length > 0) {
      throw new Error(`Kode "${kode}" sudah digunakan.`);
    }

    await conn.query(
      `UPDATE tsettingharga
       SET sh_kode = ?, sh_nama = ?, sh_operasi = ?, sh_nilai = ?, sh_pembulatan = ?
       WHERE sh_id = ?`,
      [kode, nama, operasi, nilai, pembulatan, numId]
    );

    await conn.commit();
    return { id: numId };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
};

module.exports = { getBrowse, getDetail, createData, updateData, deleteData };
