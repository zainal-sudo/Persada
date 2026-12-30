const db = require("../../config/database");

const MAX_DOC_BYTES = 5 * 1024 * 1024; // 5 MB

const DOC_COLUMN_MAP = {
  sia: { col: "cus_blob_sia", label: "SIA/SIOP" },
  sipa: { col: "cus_blob_sipa", label: "SIPA/APJ" },
  spesimen: { col: "cus_blob_spesimen", label: "Spesimen" },
  npwp: { col: "cus_blob_npwp", label: "NPWP" },
  ktp: { col: "cus_blob_ktp", label: "KTP" },
};

const detectAllowedMime = (buf) => {
  if (!Buffer.isBuffer(buf) || buf.length < 4) return null;
  if (buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { mime: "application/pdf", ext: "pdf" };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
};

// ── Lookup Jenis Customer ────────────────────────────────────────────
const getJenisCustomer = async () => {
  const [rows] = await db.query(
    `SELECT jc_kode AS kode, jc_nama AS nama
     FROM tjeniscustomer
     ORDER BY jc_nama`
  );
  return rows;
};

// ── Lookup Golongan Customer ─────────────────────────────────────────
const getGolonganCustomer = async () => {
  const [rows] = await db.query(
    `SELECT gc_kode AS kode, gc_nama AS nama
     FROM tgolongancustomer
     ORDER BY gc_nama`
  );
  return rows;
};

// ── Lookup Area (tabel tsalesman) ────────────────────────────────────
const getArea = async () => {
  const [rows] = await db.query(
    `SELECT sls_kode AS kode, IFNULL(sls_nama, '') AS nama
     FROM tsalesman
     ORDER BY sls_nama, sls_kode`
  );
  return rows;
};

// ── Lookup Marketing (Salesman Aktif) ────────────────────────────────
// Delphi edtMarketingClickBtn:
// SELECT Kode, Nama, Alamat FROM (
//   SELECT sls_kode Kode,
//     (SELECT sla_nama FROM tsalesmanaktif
//      WHERE sla_sls_kode = sls_kode AND sla_isaktif = 1 LIMIT 1) Nama,
//     sls_alamat Alamat
//   FROM tsalesman
// ) a WHERE Nama IS NOT NULL
const getMarketing = async (search = "") => {
  const [rows] = await db.query(
    `SELECT
       s.sls_kode AS kode,
       IFNULL(sa.sla_nama, '') AS nama,
       IFNULL(s.sls_alamat, '') AS alamat
     FROM tsalesman s
     INNER JOIN tsalesmanaktif sa
       ON sa.sla_sls_kode = s.sls_kode
      AND sa.sla_isaktif = 1
     WHERE s.sls_nama LIKE ? OR s.sls_kode LIKE ?
     ORDER BY sa.sla_nama
     LIMIT 50`,
    [`%${search}%`, `%${search}%`]
  );
  return rows;
};

// ── Lookup Contact (tabel tcontact) ──────────────────────────────────
const getContacts = async (search = "") => {
  const like = `%${String(search || "").trim()}%`;
  const [rows] = await db.query(
    `SELECT
       cont_id AS id,
       cont_nama AS nama,
       IFNULL(cont_alamat, '') AS alamat
     FROM tcontact
     WHERE cont_nama LIKE ? OR IFNULL(cont_alamat, '') LIKE ?
     ORDER BY cont_nama, cont_id
     LIMIT 100`,
    [like, like]
  );
  return rows;
};

// ── Load Form Edit ───────────────────────────────────────────────────
const getDetailForm = async (kode) => {
  const [[row]] = await db.query(
    `SELECT
       c.cus_kode AS kode,
       c.cus_nama AS nama,
       IFNULL(c.cus_alamat, '') AS alamat,
       IFNULL(c.cus_kota, '') AS kota,
       IFNULL(c.cus_telp, '') AS telp,
       IFNULL(c.cus_fax, '') AS fax,
       IFNULL(c.cus_email, '') AS email,
       IFNULL(c.cus_top, 0) AS top,
       IFNULL(c.cus_jc_kode, '') AS jcKode,
       IFNULL(j.jc_nama, '') AS jcNama,
       IFNULL(c.cus_CP, '') AS cp,
       IFNULL(c.cus_shipaddress, '') AS shipAddress,
       IFNULL(c.cus_gc_kode, '') AS gcKode,
       IFNULL(g.gc_nama, '') AS gcNama,
       IFNULL(c.cus_sls_kode, '') AS slsKode,
       IFNULL(a.sls_nama, '') AS slsNama,
       IFNULL(c.cus_ispanel, 0) AS ispanel,
       IFNULL(c.cus_npwp, '') AS npwp,
       IFNULL(c.cus_namanpwp, '') AS namaNpwp,
       IFNULL(c.cus_alamatnpwp, '') AS alamatNpwp,
       IFNULL(c.cus_kotanpwp, '') AS kotaNpwp,
       IFNULL(c.cus_no_sipnap, '') AS noSipnap,
       IFNULL(c.cus_no_sia, '') AS noSia,
       IFNULL(DATE_FORMAT(c.cus_masa_sia, '%Y-%m-%d'), '') AS masaSia,
       IFNULL(c.cus_nama_apj, '') AS namaApj,
       IFNULL(c.cus_no_sipa, '') AS noSipa,
       IFNULL(DATE_FORMAT(c.cus_masa_sipa, '%Y-%m-%d'), '') AS masaSipa,
       IFNULL(DATE_FORMAT(c.cus_masa_sementara, '%Y-%m-%d'), '') AS masaSementara,
       IFNULL(c.cus_alasan_perpanjangan, '') AS alasanPerpanjangan,
       IFNULL(OCTET_LENGTH(c.cus_blob_sia), 0) AS blobSiaSize,
       IFNULL(OCTET_LENGTH(c.cus_blob_sipa), 0) AS blobSipaSize,
       IFNULL(OCTET_LENGTH(c.cus_blob_spesimen), 0) AS blobSpesimenSize,
       IFNULL(OCTET_LENGTH(c.cus_blob_npwp), 0) AS blobNpwpSize,
       IFNULL(OCTET_LENGTH(c.cus_blob_ktp), 0) AS blobKtpSize,
       c.cus_cabang AS cabang,
       IFNULL(
         (SELECT sc_sls_kode FROM tsalescustomer
          WHERE sc_cus_kode = c.cus_kode LIMIT 1), '') AS marketing
     FROM tcustomer c
     LEFT JOIN tjeniscustomer j ON j.jc_kode = c.cus_jc_kode
     LEFT JOIN tgolongancustomer g ON g.gc_kode = c.cus_gc_kode
     LEFT JOIN tsalesman a ON a.sls_kode = c.cus_sls_kode
     WHERE c.cus_kode = ?
     LIMIT 1`,
    [kode]
  );

  if (!row) throw new Error("Customer tidak ditemukan.");

  // Ambil nama marketing
  let namaMarketing = "";
  if (row.marketing) {
    const [[mkt]] = await db.query(
      `SELECT sls_nama AS nama FROM tsalesman WHERE sls_kode = ? LIMIT 1`,
      [row.marketing]
    );
    namaMarketing = mkt?.nama || "";
  }

  const [contacts] = await db.query(
    `SELECT
       ct.cont_id AS id,
       ct.cont_nama AS nama,
       IFNULL(ct.cont_alamat, '') AS alamat
     FROM tcustomercontact cc
     INNER JOIN tcontact ct ON ct.cont_id = cc.cc_cont_id
     WHERE cc.cc_cust_id = ?
     ORDER BY ct.cont_nama, ct.cont_id`,
    [kode]
  );

  return { ...row, ispanel: Boolean(row.ispanel), namaMarketing, contacts };
};

// ── Save Data ────────────────────────────────────────────────────────
const saveData = async (payload, user) => {
  const {
    isEdit,
    kode,
    nama,
    alamat,
    kota,
    telp,
    fax,
    email,
    top,
    jcKode,
    cp,
    shipAddress,
    gcKode,
    slsKode,
    ispanel,
    npwp,
    namaNpwp,
    alamatNpwp,
    kotaNpwp,
    noSipnap,
    noSia,
    masaSia,
    namaApj,
    noSipa,
    masaSipa,
    marketing,
    contactIds,
    cabang,
  } = payload;

  const areaKode = slsKode ? String(slsKode).trim() : null;
  const isPanelBool =
    ispanel === true || ispanel === 1 || ispanel === "1" || ispanel === "true";
  const toText20 = (val) => String(val || "").trim().slice(0, 20);
  const toDateOrNull = (val) => {
    const cleaned = String(val || "").trim();
    return cleaned ? cleaned.slice(0, 10) : null;
  };

  // ── Validasi ────────────────────────────────────────────────────────
  // Kode wajib = paritas Delphi (ufrmCustomer.pas: "Kode Customer Belum
  // diisi"). Golongan & Telp = aturan yang lebih ketat dari Delphi (legacy
  // tidak memvalidasi keduanya) — telp hanya untuk customer BARU karena
  // 73-98% record lama masih kosong (Solo 2.235, Jogja 884, Madiun 396).
  if (!kode || !String(kode).trim())
    throw new Error("Kode Customer belum diisi.");
  if (!nama || !String(nama).trim())
    throw new Error("Nama Customer belum diisi.");
  if (!gcKode)
    throw new Error("Golongan Customer belum dipilih.");
  if (isPanelBool && areaKode)
    throw new Error("Jika Panel dicentang, Area harus kosong.");
  if (!isPanelBool && !areaKode)
    throw new Error("Jika Panel tidak dicentang, Area wajib diisi.");
  if (!isEdit) {
    const t = String(telp || "").trim();
    if (!t) throw new Error("Nomor telp wajib diisi.");
    if (t.length < 6) throw new Error("Nomor telp minimal 6 karakter.");
  }

  const conn = await db.getConnection();
  await conn.beginTransaction();

  try {
    if (isEdit) {
      await conn.query(
        `UPDATE tcustomer SET
           cus_nama = ?, cus_alamat = ?, cus_kota = ?, cus_telp = ?,
           cus_fax = ?, cus_email = ?, cus_top = ?, cus_jc_kode = ?,
           cus_CP = ?, cus_shipaddress = ?, cus_gc_kode = ?, cus_sls_kode = ?,
           cus_ispanel = ?,
           cus_npwp = ?, cus_namanpwp = ?, cus_alamatnpwp = ?,
           cus_kotanpwp = ?, cus_no_sipnap = ?, cus_no_sia = ?,
           cus_masa_sia = ?, cus_nama_apj = ?, cus_no_sipa = ?,
           cus_masa_sipa = ?, cus_cabang = ?,
           date_modified = NOW(), user_modified = ?
         WHERE cus_kode = ? AND cus_cabang = ?`,
        [
          nama, alamat, kota, telp, fax, email, top, jcKode,
          cp, shipAddress, gcKode, areaKode, isPanelBool ? 1 : 0, npwp, namaNpwp, alamatNpwp,
          kotaNpwp, toText20(noSipnap), toText20(noSia), toDateOrNull(masaSia),
          toText20(namaApj), toText20(noSipa), toDateOrNull(masaSipa),
          cabang, user.kode, kode, cabang,
        ]
      );
    } else {
      await conn.query(
        `INSERT IGNORE INTO tcustomer
           (cus_kode, cus_nama, cus_kota, cus_alamat, cus_telp,
            cus_fax, cus_cp, cus_email, cus_jc_kode, cus_top,
            cus_shipaddress, cus_npwp, cus_namanpwp, cus_alamatnpwp,
            cus_kotanpwp, cus_gc_kode, cus_sls_kode, cus_ispanel, cus_no_sipnap,
            cus_no_sia, cus_masa_sia, cus_nama_apj, cus_no_sipa,
            cus_masa_sipa, cus_cabang, date_create, user_create)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?)`,
        [
          kode, nama, kota, alamat, telp, fax, cp, email, jcKode,
          top, shipAddress, npwp, namaNpwp, alamatNpwp, kotaNpwp,
          gcKode, areaKode, isPanelBool ? 1 : 0, toText20(noSipnap), toText20(noSia),
          toDateOrNull(masaSia), toText20(namaApj), toText20(noSipa),
          toDateOrNull(masaSipa), cabang, user.kode,
        ]
      );
    }

    // Simpan marketing ke tsalescustomer
    if (marketing) {
      await conn.query(
        `INSERT IGNORE INTO tsalescustomer (sc_cus_kode, sc_sls_kode)
         VALUES (?, ?)`,
        [kode, marketing]
      );
    }

    // Simpan relasi contact ke tcustomercontact
    if (Array.isArray(contactIds)) {
      await conn.query(`DELETE FROM tcustomercontact WHERE cc_cust_id = ?`, [kode]);
      const uniqueIds = [
        ...new Set(
          contactIds
            .map((id) => Number(id))
            .filter((n) => Number.isInteger(n) && n > 0)
        ),
      ];
      for (const contId of uniqueIds) {
        await conn.query(
          `INSERT IGNORE INTO tcustomercontact (cc_cust_id, cc_cont_id) VALUES (?, ?)`,
          [kode, contId]
        );
      }
    }

    await conn.commit();
    return { kode };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
};

// ── Upload / Ambil / Hapus Dokumen BLOB Perizinan ────────────────────
const getDocMeta = (field) => {
  const meta = DOC_COLUMN_MAP[String(field || "").trim().toLowerCase()];
  if (!meta) throw new Error("Jenis dokumen tidak valid.");
  return meta;
};

const uploadDokumen = async (kode, field, buffer, user) => {
  const meta = getDocMeta(field);
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error(`File ${meta.label} kosong atau tidak valid.`);
  }
  if (buffer.length > MAX_DOC_BYTES) {
    throw new Error(`Ukuran file ${meta.label} maksimal 5 MB.`);
  }
  const detected = detectAllowedMime(buffer);
  if (!detected) {
    throw new Error(
      `Format file ${meta.label} tidak didukung. Hanya PDF, JPG, PNG, atau WEBP yang diperbolehkan.`
    );
  }

  const [[existing]] = await db.query(
    `SELECT cus_kode FROM tcustomer WHERE cus_kode = ? LIMIT 1`,
    [kode]
  );
  if (!existing) throw new Error("Customer tidak ditemukan.");

  await db.query(
    `UPDATE tcustomer
     SET ${meta.col} = ?, date_modified = NOW(), user_modified = ?
     WHERE cus_kode = ?`,
    [buffer, user?.kode || "SYSTEM", kode]
  );

  return {
    field,
    size: buffer.length,
    mime: detected.mime,
  };
};

const getDokumen = async (kode, field) => {
  const meta = getDocMeta(field);
  const [[row]] = await db.query(
    `SELECT ${meta.col} AS data FROM tcustomer WHERE cus_kode = ? LIMIT 1`,
    [kode]
  );
  if (!row || !row.data) {
    throw new Error(`Dokumen ${meta.label} belum diunggah.`);
  }
  const buffer = Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data);
  const detected = detectAllowedMime(buffer) || {
    mime: "application/octet-stream",
    ext: "bin",
  };
  const safeKode = String(kode).replace(/[^a-zA-Z0-9_-]/g, "_");
  return {
    buffer,
    mime: detected.mime,
    filename: `${safeKode}_${field}.${detected.ext}`,
  };
};

const deleteDokumen = async (kode, field, user) => {
  const meta = getDocMeta(field);
  await db.query(
    `UPDATE tcustomer
     SET ${meta.col} = NULL, date_modified = NOW(), user_modified = ?
     WHERE cus_kode = ?`,
    [user?.kode || "SYSTEM", kode]
  );
  return { field };
};

module.exports = {
  getJenisCustomer,
  getGolonganCustomer,
  getArea,
  getContacts,
  getMarketing,
  getDetailForm,
  saveData,
  uploadDokumen,
  getDokumen,
  deleteDokumen,
};