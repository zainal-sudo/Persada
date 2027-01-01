// services/pembelian/generatePoBpbKonsinyasiService.js
// Generate PO & BPB Konsinyasi:
// - getBrowse: daftar PO & BPB hasil generate dari penjualan konsinyasi (tercatat di tfp_dtl.fpd_po_nomor)
// - previewSales: menarik penjualan konsinyasi (brg_iskonsinyasi = 1) per supplier & periode
// - saveGenerate: menyimpan 1 PO + 1 BPB + menandai tfp_dtl.fpd_po_nomor dalam 1 transaksi atomik
const db = require("../../config/database");
const poFormSvc = require("./poFormService");
const bpbFormSvc = require("./bpbFormService");
const invoiceFormSvc = require("./invoiceFormService");
const { cekTutupPeriode } = require("../tutupBukuService");

const addDays = (ymd, days) => {
  const [y, m, d] = String(ymd).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + (Number(days) || 0)));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
};

const PPN_RATE = 0.11;

const getSupplierOptions = async (search = "") => {
  return poFormSvc.getSupplier(search);
};

const getGudangOptions = async () => {
  return bpbFormSvc.getGudang();
};

const getSupplierByKode = async (supKode) => {
  const [[sup]] = await db.query(
    `SELECT sup_kode AS kode, sup_nama AS nama, sup_alamat AS alamat, sup_telp AS telp,
            IFNULL(DATE_FORMAT(sup_masa_pbf, '%Y-%m-%d'), '') AS masaPbf,
            IFNULL(DATE_FORMAT(sup_masa_cdob, '%Y-%m-%d'), '') AS masaCdob,
            IFNULL(DATE_FORMAT(sup_masa_sipa, '%Y-%m-%d'), '') AS masaSipa
     FROM tsupplier
     WHERE sup_kode = ?
     LIMIT 1`,
    [supKode]
  );
  if (!sup) throw new Error("Supplier tidak ditemukan.");
  const izin = poFormSvc.checkSupplierIzin(sup);
  return {
    ...sup,
    izinBlocked: izin.blocked,
    izinStatus: izin.izinStatus,
    izinMessage: izin.message,
    izinIssues: izin.issues,
  };
};

/**
 * Daftar PO & BPB Konsinyasi yang sudah tersimpan (ditandai oleh tfp_dtl.fpd_po_nomor).
 */
const getBrowse = async ({ startDate, endDate } = {}) => {
  const conditions = [];
  const params = [];

  if (startDate && endDate) {
    conditions.push("DATE(p.po_tanggal) BETWEEN ? AND ?");
    params.push(startDate, endDate);
  } else if (startDate) {
    conditions.push("DATE(p.po_tanggal) >= ?");
    params.push(startDate);
  } else if (endDate) {
    conditions.push("DATE(p.po_tanggal) <= ?");
    params.push(endDate);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rows] = await db.query(
    `SELECT
       p.po_nomor AS po_nomor,
       DATE_FORMAT(p.po_tanggal, '%Y-%m-%d') AS po_tanggal,
       IFNULL(b.bpb_nomor, '') AS bpb_nomor,
       IFNULL(DATE_FORMAT(b.bpb_tanggal, '%Y-%m-%d'), '') AS bpb_tanggal,
       IFNULL(i.inv_nomor, '') AS inv_nomor,
       IFNULL(p.po_sup_kode, '') AS sup_kode,
       IFNULL(s.sup_nama, '') AS supplier,
       IFNULL(g.gdg_nama, IFNULL(b.bpb_gdg_kode, '')) AS gudang,
       k.jml_fp AS jml_fp,
       IF(IFNULL(p.po_istax, 0) = 1, 'PPN', 'Non PPN') AS pajak,
       IFNULL(p.po_taxamount, 0) AS ppn,
       IFNULL(p.po_amount, 0) AS total_po,
       IF(IFNULL(p.po_isclosed, 0) = 1, 'Closed', 'Open') AS status_po,
       IFNULL(p.po_memo, '') AS memo
     FROM tpo_hdr p
     INNER JOIN (
       SELECT fpd_po_nomor, COUNT(DISTINCT fpd_fp_nomor) AS jml_fp
       FROM tfp_dtl
       WHERE fpd_po_nomor IS NOT NULL AND fpd_po_nomor <> ''
       GROUP BY fpd_po_nomor
     ) k ON k.fpd_po_nomor = p.po_nomor
     LEFT JOIN tbpb_hdr b ON b.bpb_po_nomor = p.po_nomor
     LEFT JOIN tinv_hdr i ON i.inv_bpb_nomor = b.bpb_nomor
     LEFT JOIN tsupplier s ON s.sup_kode = p.po_sup_kode
     LEFT JOIN tgudang g ON g.gdg_kode = b.bpb_gdg_kode
     ${whereClause}
     ORDER BY p.po_tanggal DESC, p.po_nomor DESC`,
    params
  );

  return rows;
};

/**
 * Menarik data penjualan konsinyasi (brg_iskonsinyasi = 1) berdasarkan:
 * - tbarang.brg_prc_kode = supKode
 * - DATE(tfp_hdr.FP_tanggal) BETWEEN startDate AND endDate
 * - tfp_dtl.fpd_po_nomor IS NULL / ''
 * Qty neto dihitung dengan mengurangi retur penjualan (tretj_dtl).
 */
const previewSales = async ({ startDate, endDate, supKode }) => {
  if (!startDate || !endDate) {
    throw new Error("Periode tanggal awal dan akhir wajib diisi.");
  }
  if (!supKode || !String(supKode).trim()) {
    throw new Error("Supplier wajib dipilih.");
  }

  const cleanSupKode = String(supKode).trim();
  const supplier = await getSupplierByKode(cleanSupKode);

  const [salesRows] = await db.query(
    `SELECT
       h.FP_nomor AS fpNomor,
       DATE_FORMAT(h.FP_tanggal, '%Y-%m-%d') AS fpTanggal,
       IFNULL(c.Cus_nama, IFNULL(h.FP_cus_kode, '')) AS outlet,
       d.fpd_brg_kode AS brgKode,
       IFNULL(b.brg_nama, '') AS brgNama,
       IFNULL(d.fpd_brg_satuan, IFNULL(b.brg_satuan, '')) AS satuan,
       IFNULL(b.brg_hrgbeli, 0) AS hargaBeli,
       IFNULL(b.brg_isexpired, 0) AS isExpired,
       IFNULL(DATE_FORMAT(d.fpd_expired, '%Y-%m-%d'), '') AS expired,
       IFNULL(d.fpd_idbatch, '') AS idBatch,
       IFNULL(d.fpd_qty, 0) AS qty,
       IFNULL(d.fpd_discpr, 0) AS discPr
     FROM tfp_dtl d
     INNER JOIN tfp_hdr h ON h.FP_nomor = d.fpd_fp_nomor
     INNER JOIN tbarang b ON b.brg_kode = d.fpd_brg_kode
     LEFT JOIN tcustomer c ON c.Cus_kode = h.FP_cus_kode
     WHERE IFNULL(b.brg_iskonsinyasi, 0) = 1
       AND b.brg_prc_kode = ?
       AND DATE(h.FP_tanggal) BETWEEN ? AND ?
       AND (d.fpd_po_nomor IS NULL OR d.fpd_po_nomor = '')
     ORDER BY h.FP_tanggal ASC, h.FP_nomor ASC, d.fpd_brg_kode ASC`,
    [cleanSupKode, startDate, endDate]
  );

  const fpNomors = [...new Set(salesRows.map((r) => r.fpNomor))];
  const returByFpSku = new Map();
  if (fpNomors.length > 0) {
    const placeholders = fpNomors.map(() => "?").join(", ");
    const [returRows] = await db.query(
      `SELECT
         rh.retj_fp_nomor AS fpNomor,
         rd.retjd_brg_kode AS brgKode,
         SUM(IFNULL(rd.retjd_qty, 0)) AS qtyRetur
       FROM tretj_dtl rd
       INNER JOIN tretj_hdr rh ON rh.retj_nomor = rd.retjd_retj_nomor
       WHERE rh.retj_fp_nomor IN (${placeholders})
       GROUP BY rh.retj_fp_nomor, rd.retjd_brg_kode`,
      fpNomors
    );
    for (const r of returRows) {
      returByFpSku.set(`${r.fpNomor}|${r.brgKode}`, Number(r.qtyRetur) || 0);
    }
  }

  const remainingRetur = new Map(returByFpSku);
  const poMap = new Map();
  const bpbMap = new Map();
  const fpMap = new Map();
  const sourceKeySet = new Set();

  for (const row of salesRows) {
    const brgKode = Number(row.brgKode);
    const qtyBruto = Number(row.qty) || 0;
    const retKey = `${row.fpNomor}|${brgKode}`;
    const availRetur = remainingRetur.get(retKey) || 0;
    const appliedRetur = Math.min(qtyBruto, availRetur);
    remainingRetur.set(retKey, Math.max(0, availRetur - appliedRetur));
    const qtyNeto = Math.max(0, qtyBruto - appliedRetur);

    sourceKeySet.add(`${row.fpNomor}|${brgKode}`);

    if (!fpMap.has(row.fpNomor)) {
      fpMap.set(row.fpNomor, {
        fpNomor: row.fpNomor,
        fpTanggal: row.fpTanggal,
        outlet: row.outlet,
        baris: 0,
      });
    }
    fpMap.get(row.fpNomor).baris += 1;

    // 1. Agregasi PO: 1 baris per SKU
    if (!poMap.has(brgKode)) {
      poMap.set(brgKode, {
        brgKode,
        brgNama: row.brgNama,
        satuan: row.satuan,
        qtyBruto: 0,
        qtyRetur: 0,
        qtyNeto: 0,
        hargaBeli: Number(row.hargaBeli) || 0,
        discPr: 0,
        discSum: 0,
        discCount: 0,
        isExpired: Number(row.isExpired) === 1 ? 1 : 0,
      });
    }
    const poEntry = poMap.get(brgKode);
    poEntry.qtyBruto += qtyBruto;
    poEntry.qtyRetur += appliedRetur;
    poEntry.qtyNeto += qtyNeto;
    poEntry.discSum += Number(row.discPr) || 0;
    poEntry.discCount += 1;

    // 2. Agregasi BPB: dipisah per (SKU, Expired, Batch)
    const expiredClean = row.expired || "";
    const batchClean = String(row.idBatch || "").trim();
    const bpbKey = `${brgKode}|${expiredClean}|${batchClean}`;
    if (!bpbMap.has(bpbKey)) {
      bpbMap.set(bpbKey, {
        brgKode,
        brgNama: row.brgNama,
        satuan: row.satuan,
        expired: expiredClean,
        idBatch: batchClean,
        qtyBruto: 0,
        qtyRetur: 0,
        qtyNeto: 0,
        isExpired: Number(row.isExpired) === 1 ? 1 : 0,
        fpSet: new Set(),
      });
    }
    const bpbEntry = bpbMap.get(bpbKey);
    bpbEntry.qtyBruto += qtyBruto;
    bpbEntry.qtyRetur += appliedRetur;
    bpbEntry.qtyNeto += qtyNeto;
    bpbEntry.fpSet.add(row.fpNomor);
  }

  const poItems = [...poMap.values()]
    .filter((x) => x.qtyNeto > 0)
    .map(({ discSum, discCount, ...rest }) => {
      const avgDisc = discCount > 0 ? discSum / discCount : 0;
      const finalDisc = Math.min(100, Math.round((avgDisc + 10) * 100) / 100);
      return { ...rest, discPr: finalDisc };
    })
    .sort((a, b) => a.brgNama.localeCompare(b.brgNama));

  const bpbItems = [...bpbMap.values()]
    .filter((x) => x.qtyNeto > 0)
    .map((x) => ({
      brgKode: x.brgKode,
      brgNama: x.brgNama,
      satuan: x.satuan,
      expired: x.expired,
      idBatch: x.idBatch,
      qtyBruto: x.qtyBruto,
      qtyRetur: x.qtyRetur,
      qtyNeto: x.qtyNeto,
      isExpired: x.isExpired,
      fpNomors: [...x.fpSet],
    }))
    .sort((a, b) => {
      const cmpNama = a.brgNama.localeCompare(b.brgNama);
      if (cmpNama !== 0) return cmpNama;
      const cmpExp = (a.expired || "").localeCompare(b.expired || "");
      if (cmpExp !== 0) return cmpExp;
      return (a.idBatch || "").localeCompare(b.idBatch || "");
    });

  const sourceKeys = [...sourceKeySet].map((k) => {
    const [fpNomor, brgKodeStr] = k.split("|");
    return { fpNomor, brgKode: Number(brgKodeStr) };
  });

  return {
    supplier,
    periode: { startDate, endDate },
    sourceRowCount: salesRows.length,
    sourceFps: [...fpMap.values()],
    sourceKeys,
    poItems,
    bpbItems,
    defaultGudang: "GDG001",
  };
};

/**
 * Menyimpan 1 PO (tpo_hdr/tpo_dtl) + 1 BPB (tbpb_hdr/tbpb_dtl) sekaligus
 * dan menandai tfp_dtl.fpd_po_nomor dalam satu transaksi database atomik.
 */
const saveGenerate = async (payload, user = {}) => {
  const {
    startDate,
    endDate,
    supKode,
    tanggalPO,
    datelinePO,
    tanggalBPB,
    gdgKode,
    isTax,
    memo,
    poItems,
    bpbItems,
    sourceKeys,
  } = payload || {};

  if (!supKode) throw new Error("Supplier wajib dipilih.");
  if (!tanggalPO) throw new Error("Tanggal PO wajib diisi.");
  if (!tanggalBPB) throw new Error("Tanggal BPB wajib diisi.");
  if (!gdgKode) throw new Error("Gudang BPB wajib dipilih.");

  const supplier = await getSupplierByKode(supKode);
  if (supplier.izinBlocked) {
    throw new Error(supplier.izinMessage);
  }

  if (await cekTutupPeriode(tanggalPO)) {
    throw new Error("Periode Tanggal PO sudah ditutup. Transaksi tidak bisa disimpan.");
  }
  if (await cekTutupPeriode(tanggalBPB)) {
    throw new Error("Periode Tanggal BPB sudah ditutup. Transaksi tidak bisa disimpan.");
  }

  if (!Array.isArray(poItems) || poItems.length === 0) {
    throw new Error("Detail PO kosong. Tarik data penjualan konsinyasi terlebih dahulu.");
  }
  if (!Array.isArray(bpbItems) || bpbItems.length === 0) {
    throw new Error("Detail BPB kosong. Tarik data penjualan konsinyasi terlebih dahulu.");
  }
  if (!Array.isArray(sourceKeys) || sourceKeys.length === 0) {
    throw new Error("Referensi faktur penjualan sumber tidak ditemukan. Tarik data ulang.");
  }

  const [[gudang]] = await db.query(
    `SELECT gdg_kode AS kode, gdg_nama AS nama FROM tgudang WHERE gdg_kode = ? LIMIT 1`,
    [gdgKode]
  );
  if (!gudang) throw new Error("Gudang BPB tidak ditemukan.");

  const effIsTax = Number(isTax) === 1 ? 1 : 0;
  const cabang = user?.cabang || "01";
  const userKode = String(user?.kode || "SYSTEM").slice(0, 20);

  const poDetail = poItems.map((item, idx) => {
    const qty = Number(item.qtyNeto) || 0;
    const harga = Number(item.hargaBeli) || 0;
    const discPr = Number(item.discPr) || 0;
    if (qty <= 0) throw new Error(`Qty PO baris ${idx + 1} (${item.brgNama}) harus > 0.`);
    if (harga < 0) throw new Error(`Harga beli baris ${idx + 1} (${item.brgNama}) tidak boleh negatif.`);
    if (discPr < 0 || discPr > 100) throw new Error(`Diskon baris ${idx + 1} (${item.brgNama}) harus 0 - 100%.`);
    const total = Math.round(qty * harga * ((100 - discPr) / 100) * 100) / 100;
    return {
      noUrut: idx + 1,
      brgKode: Number(item.brgKode),
      brgNama: item.brgNama || "",
      satuan: item.satuan || "",
      qty,
      harga,
      discPr,
      total,
    };
  });

  const seenBpbKey = new Set();
  const bpbQtyBySku = new Map();
  const bpbDetail = bpbItems.map((item, idx) => {
    const brgKode = Number(item.brgKode);
    const qty = Number(item.qtyNeto) || 0;
    if (qty <= 0) throw new Error(`Qty BPB baris ${idx + 1} (${item.brgNama}) harus > 0.`);
    const expired = item.expired ? String(item.expired).slice(0, 10) : "";
    const idBatch = String(item.idBatch || "").trim().slice(0, 50);
    if (Number(item.isExpired) === 1 && !expired) {
      throw new Error(
        `Tanggal Expired wajib diisi untuk barang ${item.brgNama} (SKU ${brgKode}) pada baris BPB ${idx + 1}.`
      );
    }
    const pkKey = `${brgKode}|${expired || "0000-00-00"}|${idBatch}`;
    if (seenBpbKey.has(pkKey)) {
      throw new Error(
        `Duplikasi baris BPB untuk SKU ${brgKode} (ED ${expired || "-"}, Batch ${idBatch || "-"}).`
      );
    }
    seenBpbKey.add(pkKey);
    bpbQtyBySku.set(brgKode, (bpbQtyBySku.get(brgKode) || 0) + qty);
    return {
      noUrut: idx + 1,
      brgKode,
      brgNama: item.brgNama || "",
      satuan: item.satuan || "",
      expired: expired || "0000-00-00",
      idBatch,
      qty,
    };
  });

  // Pastikan total qty BPB per SKU tidak melebihi qty PO
  const poQtyBySku = new Map(poDetail.map((d) => [d.brgKode, d.qty]));
  for (const [brgKode, totalBpbQty] of bpbQtyBySku.entries()) {
    const poQty = poQtyBySku.get(brgKode);
    if (!poQty) {
      throw new Error(`Barang SKU ${brgKode} di detail BPB tidak ditemukan di detail PO.`);
    }
    if (totalBpbQty > poQty) {
      throw new Error(
        `Total qty BPB SKU ${brgKode} (${totalBpbQty}) melebihi qty PO (${poQty}).`
      );
    }
  }

  const dpp = Math.round(poDetail.reduce((sum, r) => sum + r.total, 0) * 100) / 100;
  const ppn = effIsTax === 1 ? Math.round(dpp * PPN_RATE * 100) / 100 : 0;
  const grandTotal = Math.round((dpp + ppn) * 100) / 100;

  const finalMemo = String(
    String(memo || "").trim() ||
      `PO Konsinyasi ${supplier.kode} (${startDate || "-"} s/d ${endDate || "-"})`
  ).slice(0, 100);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Kunci & pastikan tidak ada baris penjualan sumber yang sudah diproses sebelumnya
    for (const sk of sourceKeys) {
      const [rows] = await conn.query(
        `SELECT fpd_po_nomor
         FROM tfp_dtl
         WHERE fpd_fp_nomor = ? AND fpd_brg_kode = ?
         FOR UPDATE`,
        [sk.fpNomor, sk.brgKode]
      );
      if (!rows.length) {
        throw new Error(
          `Baris penjualan ${sk.fpNomor} (SKU ${sk.brgKode}) tidak ditemukan.`
        );
      }
      if (rows.some((r) => r.fpd_po_nomor && String(r.fpd_po_nomor).trim() !== "")) {
        throw new Error(
          `Faktur ${sk.fpNomor} (SKU ${sk.brgKode}) sudah pernah diproses ke PO lain. Tarik data ulang.`
        );
      }
    }

    const poNomor = await poFormSvc.getMaxNomor(tanggalPO, effIsTax, cabang);
    await conn.query(
      `INSERT INTO tpo_hdr
         (po_nomor, po_tanggal, po_memo, po_sup_kode, po_disc_faktur,
          po_disc_fakturpr, po_amount, po_taxamount, po_istax,
          po_dateline, po_pemesan, date_create, user_create)
       VALUES (?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, NOW(), ?)`,
      [
        poNomor,
        tanggalPO,
        finalMemo,
        supplier.kode,
        grandTotal,
        ppn,
        effIsTax,
        datelinePO || tanggalPO,
        userKode,
        userKode,
      ]
    );

    for (const d of poDetail) {
      await conn.query(
        `INSERT INTO tpo_dtl
           (pod_po_nomor, pod_brg_kode, pod_brg_satuan, pod_qty,
            pod_discpr, pod_harga, pod_keterangan, pod_nourut)
         VALUES (?, ?, ?, ?, ?, ?, '', ?)`,
        [poNomor, d.brgKode, d.satuan, d.qty, d.discPr, d.harga, d.noUrut]
      );
    }

    const bpbNomor = await bpbFormSvc.getMaxNomor(tanggalBPB, effIsTax, cabang);
    await conn.query(
      `INSERT INTO tbpb_hdr
         (bpb_nomor, bpb_tanggal, bpb_po_nomor, bpb_memo, bpb_gdg_kode,
          date_create, user_create)
       VALUES (?, ?, ?, ?, ?, NOW(), ?)`,
      [bpbNomor, tanggalBPB, poNomor, finalMemo, gudang.kode, userKode]
    );

    // Trigger tbpb_dtl_after_insert otomatis memperbarui pod_qty_terima, pod_isclosed, po_status_rec, po_isclosed
    for (const d of bpbDetail) {
      await conn.query(
        `INSERT INTO tbpb_dtl
           (bpbd_bpb_nomor, bpbd_brg_kode, bpbd_brg_satuan, bpbd_qty,
            bpbd_tgl_expired, bpbd_nourut, bpbd_status, bpbd_idbatch)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
        [bpbNomor, d.brgKode, d.satuan, d.qty, d.expired, d.noUrut, d.idBatch]
      );
    }

    // Generate 1 Invoice Supplier untuk PO & BPB ini (1 PO = 1 Invoice)
    const invNomor = await invoiceFormSvc.getMaxNomor(tanggalBPB, effIsTax, cabang);
    const supTop = await invoiceFormSvc.getTop(supplier.kode);
    const invJthTempo = addDays(tanggalBPB, supTop);

    await conn.query(
      `INSERT INTO tinv_hdr
         (inv_nomor, inv_bpb_nomor, inv_nobukti, inv_tanggal, inv_jthtempo,
          inv_memo, inv_sup_kode, inv_disc_faktur, inv_disc_fakturpr,
          inv_amount, inv_taxamount, inv_istax, inv_freight, inv_materai, inv_tglbukti,
          date_create, user_create)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, 0, 0, ?, NOW(), ?)`,
      [
        invNomor,
        bpbNomor,
        poNomor,
        tanggalBPB,
        invJthTempo,
        finalMemo,
        supplier.kode,
        grandTotal,
        ppn,
        effIsTax,
        tanggalBPB,
        userKode,
      ]
    );

    const poDetailBySku = new Map(poDetail.map((d) => [d.brgKode, d]));
    for (const d of bpbDetail) {
      const poRow = poDetailBySku.get(d.brgKode) || { harga: 0, discPr: 0 };
      await conn.query(
        `INSERT INTO tinv_dtl
           (invd_inv_nomor, invd_brg_kode, invd_brg_satuan, invd_qty,
            invd_discpr, invd_harga, invd_nourut, invd_otorisasi, invd_expired,
            invd_idbatch)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        [
          invNomor,
          d.brgKode,
          d.satuan,
          d.qty,
          poRow.discPr,
          poRow.harga,
          d.noUrut,
          d.expired && d.expired !== "0000-00-00" ? d.expired : null,
          d.idBatch,
        ]
      );
    }

    await conn.query(
      `UPDATE tbpb_hdr SET bpb_isinvoice = 1 WHERE bpb_nomor = ?`,
      [bpbNomor]
    );

    let affectedRows = 0;
    for (const sk of sourceKeys) {
      const [upd] = await conn.query(
        `UPDATE tfp_dtl
         SET fpd_po_nomor = ?
         WHERE fpd_fp_nomor = ? AND fpd_brg_kode = ?
           AND (fpd_po_nomor IS NULL OR fpd_po_nomor = '')`,
        [poNomor, sk.fpNomor, sk.brgKode]
      );
      affectedRows += upd.affectedRows || 0;
    }

    await conn.commit();
    return {
      poNomor,
      bpbNomor,
      invNomor,
      dpp,
      ppn,
      grandTotal,
      affectedRows,
      poCount: poDetail.length,
      bpbCount: bpbDetail.length,
    };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
};

/**
 * Mengambil detail PO & BPB Konsinyasi yang sudah tersimpan untuk tampilan tab Ubah.
 */
const getDetail = async (poNomor) => {
  const [[po]] = await db.query(
    `SELECT
       p.po_nomor AS poNomor,
       DATE_FORMAT(p.po_tanggal, '%Y-%m-%d') AS tanggalPO,
       DATE_FORMAT(p.po_dateline, '%Y-%m-%d') AS datelinePO,
       IFNULL(p.po_sup_kode, '') AS supKode,
       IFNULL(s.sup_nama, '') AS supNama,
       IFNULL(p.po_istax, 0) AS isTax,
       IFNULL(p.po_memo, '') AS memo,
       IFNULL(p.po_taxamount, 0) AS ppn,
       IFNULL(p.po_amount, 0) AS grandTotal,
       IF(IFNULL(p.po_isclosed, 0) = 1, 1, 0) AS isClosed,
       IFNULL(b.bpb_nomor, '') AS bpbNomor,
       IFNULL(DATE_FORMAT(b.bpb_tanggal, '%Y-%m-%d'), '') AS tanggalBPB,
       IFNULL(b.bpb_gdg_kode, '') AS gdgKode,
       IFNULL(g.gdg_nama, '') AS gdgNama,
       IFNULL(b.bpb_isinvoice, 0) AS isInvoice,
       IFNULL(i.inv_nomor, '') AS invNomor
     FROM tpo_hdr p
     LEFT JOIN tbpb_hdr b ON b.bpb_po_nomor = p.po_nomor
     LEFT JOIN tinv_hdr i ON i.inv_bpb_nomor = b.bpb_nomor
     LEFT JOIN tsupplier s ON s.sup_kode = p.po_sup_kode
     LEFT JOIN tgudang g ON g.gdg_kode = b.bpb_gdg_kode
     WHERE p.po_nomor = ?
     LIMIT 1`,
    [poNomor]
  );
  if (!po) throw new Error("PO Konsinyasi tidak ditemukan.");

  const [poItems] = await db.query(
    `SELECT
       d.pod_brg_kode AS brgKode,
       IFNULL(b.brg_nama, '') AS brgNama,
       IFNULL(d.pod_brg_satuan, '') AS satuan,
       IFNULL(d.pod_qty, 0) AS qtyNeto,
       IFNULL(d.pod_harga, 0) AS hargaBeli,
       IFNULL(d.pod_discpr, 0) AS discPr,
       IFNULL(b.brg_isexpired, 0) AS isExpired
     FROM tpo_dtl d
     LEFT JOIN tbarang b ON b.brg_kode = d.pod_brg_kode
     WHERE d.pod_po_nomor = ?
     ORDER BY d.pod_nourut ASC`,
    [poNomor]
  );

  const [bpbItems] = po.bpbNomor
    ? await db.query(
        `SELECT
           d.bpbd_brg_kode AS brgKode,
           IFNULL(b.brg_nama, '') AS brgNama,
           IFNULL(d.bpbd_brg_satuan, '') AS satuan,
           IFNULL(DATE_FORMAT(d.bpbd_tgl_expired, '%Y-%m-%d'), '') AS expired,
           IFNULL(d.bpbd_idbatch, '') AS idBatch,
           IFNULL(d.bpbd_qty, 0) AS qtyNeto,
           IFNULL(b.brg_isexpired, 0) AS isExpired
         FROM tbpb_dtl d
         LEFT JOIN tbarang b ON b.brg_kode = d.bpbd_brg_kode
         WHERE d.bpbd_bpb_nomor = ?
         ORDER BY d.bpbd_nourut ASC`,
        [po.bpbNomor]
      )
    : [[]];

  const [fpRows] = await db.query(
    `SELECT DISTINCT
       h.FP_nomor AS fpNomor,
       DATE_FORMAT(h.FP_tanggal, '%Y-%m-%d') AS fpTanggal,
       IFNULL(c.Cus_nama, IFNULL(h.FP_cus_kode, '')) AS outlet
     FROM tfp_dtl d
     INNER JOIN tfp_hdr h ON h.FP_nomor = d.fpd_fp_nomor
     LEFT JOIN tcustomer c ON c.Cus_kode = h.FP_cus_kode
     WHERE d.fpd_po_nomor = ?
     ORDER BY h.FP_tanggal ASC, h.FP_nomor ASC`,
    [poNomor]
  );

  return {
    ...po,
    poItems: poItems.map((r) => ({ ...r, qtyBruto: r.qtyNeto, qtyRetur: 0 })),
    bpbItems: bpbItems.map((r) => ({ ...r, qtyBruto: r.qtyNeto, qtyRetur: 0, fpNomors: [] })),
    sourceFps: fpRows.map((r) => ({ ...r, baris: 0 })),
  };
};

module.exports = {
  getBrowse,
  getDetail,
  getSupplierOptions,
  getGudangOptions,
  previewSales,
  saveGenerate,
};
