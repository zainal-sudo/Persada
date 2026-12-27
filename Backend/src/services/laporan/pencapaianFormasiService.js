// services/laporan/pencapaianFormasiService.js
// Laporan Pencapaian Penjualan per Struktur Formasi (Exclude PPN).
// - Struktur hierarki & target bulanan: tformasi + tformasitarget
// - Realisasi penjualan exclude PPN: tfp_hdr (fp_amount - fp_taxamount)
//   dikurangi retur exclude PPN: tretj_hdr (retj_amount - retj_taxamount)
// - Mapping transaksi -> formasi:
//     1) tsalesman.sls_formasi_id (via so_sls_kode)
//     2) tsalesmanaktif.sla_formasi_id (via so_sla_kode / fp_sla_kode)
//     3) tformasi.tf_sla_kode (fallback scalar LIMIT 1, prioritas FF)
const db = require("../../config/database");

const pad = (n) => String(n).padStart(2, "0");

/**
 * Mengambil bulan & tahun target terbaru dari tformasitarget
 * (dipakai frontend sebagai periode default saat belum ada filter tersimpan).
 */
const getDefaultPeriod = async () => {
  const [[row]] = await db.query(
    `SELECT YEAR(MAX(tft_bulan)) AS tahun, MONTH(MAX(tft_bulan)) AS bulan
       FROM tformasitarget
      WHERE tft_target > 0`
  );
  if (row?.tahun && row?.bulan) {
    return { tahun: Number(row.tahun), bulan: Number(row.bulan) };
  }
  const now = new Date();
  return { tahun: now.getFullYear(), bulan: now.getMonth() + 1 };
};

const getBrowse = async ({ bulan, tahun }) => {
  const m = Number(bulan);
  const y = Number(tahun);
  if (!m || m < 1 || m > 12 || !y) {
    throw new Error("bulan (1-12) dan tahun wajib diisi.");
  }

  const startDate = `${y}-${pad(m)}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const endDate = `${y}-${pad(m)}-${pad(lastDay)}`;

  // 1. Master formasi + target bulan berjalan + salesman & jumlah area
  const [formasiRows] = await db.query(
    `SELECT f.tf_id AS id,
            f.tf_nama AS nama,
            IFNULL(f.tf_principal, '') AS divisi,
            IFNULL(f.tf_type, '') AS type,
            f.tf_parent_id AS parentId,
            IFNULL(NULLIF((
              SELECT GROUP_CONCAT(m.sla_nama ORDER BY m.sla_kode SEPARATOR ', ')
                FROM tsalesmanaktif m
               WHERE m.sla_formasi_id = f.tf_id
            ), ''), IFNULL(s.sla_nama, '')) AS salesman,
            (SELECT COUNT(*) FROM tsalesman r WHERE r.sls_formasi_id = f.tf_id) AS jumlahArea,
            IFNULL(t.tft_target, 0) AS ownTarget
       FROM tformasi f
       LEFT JOIN tsalesmanaktif s ON s.sla_kode = f.tf_sla_kode
       LEFT JOIN tformasitarget t
         ON t.tft_tf_id = f.tf_id
        AND YEAR(t.tft_bulan) = ?
        AND MONTH(t.tft_bulan) = ?
       LEFT JOIN ttype tt ON tt.tt_kode = f.tf_type
      ORDER BY IFNULL(tt.tt_level, 999), f.tf_nama, f.tf_id`,
    [y, m]
  );

  // 2. Realisasi penjualan exclude PPN (FP - Retur) dikelompokkan per formasiId
  const formasiExpr = `COALESCE(
    s.sls_formasi_id,
    sa.sla_formasi_id,
    (SELECT f2.tf_id
       FROM tformasi f2
      WHERE f2.tf_sla_kode = COALESCE(NULLIF(so.so_sla_kode, ''), NULLIF(h.fp_sla_kode, ''))
      ORDER BY IF(f2.tf_type = 'FF', 0, 1), f2.tf_id
      LIMIT 1)
  )`;

  const [salesRows] = await db.query(
    `SELECT formasiId, SUM(dpp) AS realisasi
       FROM (
         SELECT ${formasiExpr} AS formasiId,
                (IFNULL(h.fp_amount, 0) - IFNULL(h.fp_taxamount, 0)) AS dpp
           FROM tfp_hdr h
           LEFT JOIN tso_hdr so ON so.so_nomor = h.fp_so_nomor
           LEFT JOIN tsalesman s ON s.sls_kode = NULLIF(so.so_sls_kode, '')
           LEFT JOIN tsalesmanaktif sa
             ON sa.sla_kode = COALESCE(NULLIF(so.so_sla_kode, ''), NULLIF(h.fp_sla_kode, ''))
          WHERE h.fp_tanggal BETWEEN ? AND ?

         UNION ALL

         SELECT ${formasiExpr} AS formasiId,
                -(IFNULL(r.retj_amount, 0) - IFNULL(r.retj_taxamount, 0)) AS dpp
           FROM tretj_hdr r
           INNER JOIN tfp_hdr h ON h.fp_nomor = r.retj_fp_nomor
           LEFT JOIN tso_hdr so ON so.so_nomor = h.fp_so_nomor
           LEFT JOIN tsalesman s ON s.sls_kode = NULLIF(so.so_sls_kode, '')
           LEFT JOIN tsalesmanaktif sa
             ON sa.sla_kode = COALESCE(NULLIF(so.so_sla_kode, ''), NULLIF(h.fp_sla_kode, ''))
          WHERE r.retj_tanggal BETWEEN ? AND ?
       ) x
      GROUP BY formasiId`,
    [startDate, endDate, startDate, endDate]
  );

  const salesMap = new Map();
  let unmappedRealisasi = 0;
  for (const r of salesRows) {
    const val = Number(r.realisasi) || 0;
    if (r.formasiId === null || r.formasiId === undefined) {
      unmappedRealisasi += val;
    } else {
      salesMap.set(Number(r.formasiId), val);
    }
  }

  // 3. Roll-up hierarki (anak -> SPV -> ABM -> BM)
  const nodeMap = new Map();
  const childrenMap = new Map();

  for (const r of formasiRows) {
    const id = Number(r.id);
    const ownTarget = Number(r.ownTarget) || 0;
    const ownRealisasi = salesMap.get(id) || 0;
    nodeMap.set(id, {
      id,
      nama: r.nama,
      divisi: r.divisi,
      type: r.type,
      parentId: r.parentId ? Number(r.parentId) : null,
      salesman: r.salesman || "",
      jumlahArea: Number(r.jumlahArea) || 0,
      ownTarget,
      ownRealisasi,
      target: ownTarget,
      realisasi: ownRealisasi,
      selisih: 0,
      pencapaian: 0,
    });
  }

  const roots = [];
  for (const node of nodeMap.values()) {
    const pid = node.parentId;
    if (pid && pid !== node.id && nodeMap.has(pid)) {
      if (!childrenMap.has(pid)) childrenMap.set(pid, []);
      childrenMap.get(pid).push(node.id);
    } else {
      roots.push(node.id);
    }
  }

  const visited = new Set();
  const rollup = (id) => {
    if (visited.has(id)) return { target: 0, realisasi: 0 };
    visited.add(id);
    const node = nodeMap.get(id);
    let totalTarget = node.ownTarget;
    let totalRealisasi = node.ownRealisasi;
    for (const cid of childrenMap.get(id) || []) {
      const sub = rollup(cid);
      totalTarget += sub.target;
      totalRealisasi += sub.realisasi;
    }
    node.target = totalTarget;
    node.realisasi = totalRealisasi;
    node.selisih = totalRealisasi - totalTarget;
    node.pencapaian = totalTarget > 0 ? (totalRealisasi / totalTarget) * 100 : 0;
    return { target: totalTarget, realisasi: totalRealisasi };
  };

  let totalTarget = 0;
  let totalRealisasiFormasi = 0;
  for (const rid of roots) {
    const res = rollup(rid);
    totalTarget += res.target;
    totalRealisasiFormasi += res.realisasi;
  }

  // Jaga-jaga bila ada formasi di luar root (siklus data)
  for (const node of nodeMap.values()) {
    if (!visited.has(node.id)) {
      const res = rollup(node.id);
      totalTarget += res.target;
      totalRealisasiFormasi += res.realisasi;
    }
  }

  const totalRealisasiAll = totalRealisasiFormasi + unmappedRealisasi;

  return {
    items: Array.from(nodeMap.values()),
    summary: {
      totalTarget,
      totalRealisasiFormasi,
      unmappedRealisasi,
      totalRealisasiAll,
      selisihFormasi: totalRealisasiFormasi - totalTarget,
      pencapaianFormasi:
        totalTarget > 0 ? (totalRealisasiFormasi / totalTarget) * 100 : 0,
      pencapaianAll:
        totalTarget > 0 ? (totalRealisasiAll / totalTarget) * 100 : 0,
    },
  };
};

module.exports = { getDefaultPeriod, getBrowse };
