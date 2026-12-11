// services/penjualan/ubahStatusFakturService.js
const db = require("../../config/database");

/**
 * Normalisasi input status menjadi 0 (Belum) atau 1 (Sudah).
 * Mengembalikan undefined jika nilai tidak dikirim (untuk partial update).
 */
function normalizeFlag(value, fieldLabel) {
  if (value === undefined) return undefined;
  if (value === 1 || value === "1" || value === true) return 1;
  if (value === 0 || value === "0" || value === false) return 0;

  if (typeof value === "string") {
    const cleaned = value.trim().toLowerCase();
    if (cleaned === "sudah") return 1;
    if (cleaned === "belum") return 0;
  }

  throw new Error(`Nilai ${fieldLabel} tidak valid. Gunakan 1 (Sudah) atau 0 (Belum).`);
}

/**
 * Mengambil daftar faktur penjualan (tfp_hdr) beserta status fp_sp_kembali & fp_faktur_kembali.
 */
async function getList({ startDate, endDate, spKembali, fakturKembali, search } = {}) {
  const conditions = [];
  const params = [];

  if (startDate && endDate) {
    conditions.push("DATE(h.FP_tanggal) BETWEEN ? AND ?");
    params.push(startDate, endDate);
  } else if (startDate) {
    conditions.push("DATE(h.FP_tanggal) >= ?");
    params.push(startDate);
  } else if (endDate) {
    conditions.push("DATE(h.FP_tanggal) <= ?");
    params.push(endDate);
  }

  const spFilter = normalizeFlag(
    spKembali === "" || spKembali === null ? undefined : spKembali,
    "filter SP Kembali"
  );
  if (spFilter !== undefined) {
    conditions.push("IF(IFNULL(h.fp_sp_kembali, 0) = 1, 1, 0) = ?");
    params.push(spFilter);
  }

  const fakturFilter = normalizeFlag(
    fakturKembali === "" || fakturKembali === null ? undefined : fakturKembali,
    "filter Faktur Kembali"
  );
  if (fakturFilter !== undefined) {
    conditions.push("IF(IFNULL(h.fp_faktur_kembali, 0) = 1, 1, 0) = ?");
    params.push(fakturFilter);
  }

  if (search && String(search).trim()) {
    const like = `%${String(search).trim()}%`;
    conditions.push(
      "(h.FP_nomor LIKE ? OR IFNULL(c.Cus_nama, '') LIKE ? OR IFNULL(s.sla_nama, '') LIKE ? OR IFNULL(h.FP_DO_nomor, '') LIKE ?)"
    );
    params.push(like, like, like, like);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rows] = await db.query(
    `
    SELECT
      h.FP_nomor AS Nomor,
      DATE_FORMAT(h.FP_tanggal, '%Y-%m-%d') AS Tanggal,
      DATE_FORMAT(h.FP_jthtempo, '%Y-%m-%d') AS JthTempo,
      IFNULL(h.FP_DO_nomor, '') AS No_DO,
      IFNULL(c.Cus_nama, IFNULL(h.FP_cus_kode, '')) AS Customer,
      IFNULL(c.Cus_kota, '') AS Kota,
      IFNULL(s.sla_nama, '') AS Salesman,
      IFNULL(h.FP_amount, 0) AS Total,
      IF(IFNULL(h.FP_isbayar, 0) = 1, 'Sudah', 'Belum') AS Status_Bayar,
      IFNULL(h.fp_status_faktur, '') AS Status_Faktur,
      IF(IFNULL(h.fp_sp_kembali, 0) = 1, 1, 0) AS fp_sp_kembali,
      IF(IFNULL(h.fp_faktur_kembali, 0) = 1, 1, 0) AS fp_faktur_kembali
    FROM tfp_hdr h
    LEFT JOIN tcustomer c ON c.Cus_kode = h.FP_cus_kode
    LEFT JOIN tso_hdr so ON so.so_nomor = h.fp_so_nomor
    LEFT JOIN tsalesmanaktif s ON s.sla_kode = COALESCE(NULLIF(h.fp_sla_kode, ''), so.so_sla_kode)
    ${whereClause}
    ORDER BY h.FP_tanggal DESC, h.FP_nomor DESC
    `,
    params
  );

  return rows;
}

/**
 * Menyimpan perubahan status fp_sp_kembali & fp_faktur_kembali (1=Sudah, 0=Belum)
 * dalam satu transaksi untuk satu atau banyak nomor faktur.
 */
async function updateStatus(rawItems, userKode) {
  const list = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
  if (!list.length) {
    throw new Error("Minimal satu data faktur wajib dipilih untuk disimpan.");
  }

  const normalized = list.map((item, idx) => {
    const nomor = String(item?.nomor || item?.Nomor || "").trim();
    if (!nomor) {
      throw new Error(`Nomor faktur pada baris ke-${idx + 1} wajib diisi.`);
    }

    const spVal = normalizeFlag(item.fp_sp_kembali, "SP Kembali");
    const fakturVal = normalizeFlag(item.fp_faktur_kembali, "Faktur Kembali");

    if (spVal === undefined && fakturVal === undefined) {
      throw new Error(`Minimal satu status wajib diisi untuk faktur ${nomor}.`);
    }

    return {
      nomor,
      fp_sp_kembali: spVal,
      fp_faktur_kembali: fakturVal,
    };
  });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const uniqueNos = [...new Set(normalized.map((item) => item.nomor))];
    const placeholders = uniqueNos.map(() => "?").join(", ");
    const [existingRows] = await conn.query(
      `SELECT FP_nomor FROM tfp_hdr WHERE FP_nomor IN (${placeholders})`,
      uniqueNos
    );
    const existingSet = new Set(existingRows.map((r) => r.FP_nomor));
    const missing = uniqueNos.filter((n) => !existingSet.has(n));
    if (missing.length) {
      throw new Error(`Nomor faktur tidak ditemukan: ${missing.join(", ")}`);
    }

    const modifier = String(userKode || "SYSTEM").slice(0, 30);

    for (const item of normalized) {
      const setClauses = [];
      const updateParams = [];

      if (item.fp_sp_kembali !== undefined) {
        setClauses.push("fp_sp_kembali = ?");
        updateParams.push(item.fp_sp_kembali);
      }
      if (item.fp_faktur_kembali !== undefined) {
        setClauses.push("fp_faktur_kembali = ?");
        updateParams.push(item.fp_faktur_kembali);
      }

      setClauses.push("user_modified = ?", "date_modified = NOW()");
      updateParams.push(modifier, item.nomor);

      await conn.query(
        `UPDATE tfp_hdr SET ${setClauses.join(", ")} WHERE FP_nomor = ?`,
        updateParams
      );
    }

    await conn.commit();
    return {
      updatedCount: normalized.length,
      items: normalized,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  getList,
  updateStatus,
};
