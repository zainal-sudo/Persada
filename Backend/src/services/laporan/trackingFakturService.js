// services/laporan/trackingFakturService.js
const db = require("../../config/database");

/**
 * Mengambil data Laporan Tracking Faktur dari tfp_hdr.
 * Kolom:
 * - No Faktur
 * - Customer
 * - Sales
 * - Nilai Faktur
 * - Status Pelunasan (Sudah Lunas / Belum Lunas)
 * - SP Kembali (Sudah / Belum)
 * - Faktur Kembali (Sudah / Belum)
 * - Diskon Off (%)
 * - Pengajuan ke Finance (Sudah / Belum, berdasarkan keberadaan di tbayarbp_dtl)
 */
async function getBrowse({
  startDate,
  endDate,
  statusPelunasan,
  spKembali,
  fakturKembali,
  pengajuanFinance,
  search,
} = {}) {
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

  if (statusPelunasan === "lunas") {
    conditions.push("(IFNULL(h.FP_isbayar, 0) = 1 OR UPPER(IFNULL(h.fp_status_faktur, '')) = 'LUNAS')");
  } else if (statusPelunasan === "belum") {
    conditions.push("(IFNULL(h.FP_isbayar, 0) = 0 AND UPPER(IFNULL(h.fp_status_faktur, '')) <> 'LUNAS')");
  }

  if (spKembali === "1" || spKembali === "0") {
    conditions.push("IF(IFNULL(h.fp_sp_kembali, 0) = 1, 1, 0) = ?");
    params.push(Number(spKembali));
  }

  if (fakturKembali === "1" || fakturKembali === "0") {
    conditions.push("IF(IFNULL(h.fp_faktur_kembali, 0) = 1, 1, 0) = ?");
    params.push(Number(fakturKembali));
  }

  if (pengajuanFinance === "1") {
    conditions.push("EXISTS (SELECT 1 FROM tbayarbp_dtl d WHERE d.bybd_fp_nomor = h.FP_nomor)");
  } else if (pengajuanFinance === "0") {
    conditions.push("NOT EXISTS (SELECT 1 FROM tbayarbp_dtl d WHERE d.bybd_fp_nomor = h.FP_nomor)");
  }

  if (search && String(search).trim()) {
    const like = `%${String(search).trim()}%`;
    conditions.push(
      "(h.FP_nomor LIKE ? OR IFNULL(c.Cus_nama, '') LIKE ? OR IFNULL(s.sla_nama, '') LIKE ?)"
    );
    params.push(like, like, like);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rows] = await db.query(
    `
    SELECT
      h.FP_nomor AS no_faktur,
      DATE_FORMAT(h.FP_tanggal, '%Y-%m-%d') AS tanggal,
      IFNULL(c.Cus_nama, IFNULL(h.FP_cus_kode, '')) AS customer,
      IFNULL(s.sla_nama, '') AS sales,
      IFNULL(h.FP_amount, 0) AS nilai_faktur,
      IF(
        IFNULL(h.FP_isbayar, 0) = 1 OR UPPER(IFNULL(h.fp_status_faktur, '')) = 'LUNAS',
        'Sudah Lunas',
        'Belum Lunas'
      ) AS status_pelunasan,
      IF(IFNULL(h.fp_sp_kembali, 0) = 1, 'Sudah', 'Belum') AS sp_kembali,
      IF(IFNULL(h.fp_faktur_kembali, 0) = 1, 'Sudah', 'Belum') AS faktur_kembali,
      ROUND(IFNULL(h.fp_biayapr, 0), 2) AS diskon_off_persen,
      IF(
        EXISTS(SELECT 1 FROM tbayarbp_dtl d WHERE d.bybd_fp_nomor = h.FP_nomor),
        'Sudah',
        'Belum'
      ) AS pengajuan_finance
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

module.exports = {
  getBrowse,
};
