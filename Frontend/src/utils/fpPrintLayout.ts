import type { FPprintData } from "@/api/penjualan/fpApi";

export const FP_LINES_PER_PAGE = 33;
const TOTAL_W = 132;
const FIRST_PAGE_DATA = 8;
const NEXT_PAGE_DATA = 8;

const BULAN_PANJANG = [
  "JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI",
  "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER",
];
const BULAN_PENDEK = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const DEFAULT_COMPANY = {
  nama: "PT. ANTAR MITRA PERSADA",
  alamat: "JL. JEND. SUDIRMAN NO 29 SUKOHARJO",
  kota: "SUKOHARJO",
  telp: "0271-5994934",
  npwp: "0412 5338 6153 2000",
  izinPbf: "12930001122750007",
  izinIpak: "FK.01.01/1/4933-e/2021",
  izinCdob: "CDOB4138/S/4-3693/02/2022",
  pj: "apt. Sandhi Utami, S. Farm",
  pjNo: "33.11/SIPA/01/0194/XI/2022",
  banks: [
    "MANDIRI 138 00 857579 09",
    "BCA 079 1769191",
    "BRI 0511 01 001208 303",
  ],
};

const padRight = (str: string, len: number): string => {
  const s = String(str ?? "");
  return s.length >= len ? s.substring(0, len) : s + " ".repeat(len - s.length);
};

const padLeft = (str: string, len: number): string => {
  const s = String(str ?? "");
  return s.length >= len ? s.substring(0, len) : " ".repeat(len - s.length) + s;
};

const center = (str: string, len: number): string => {
  const s = String(str ?? "").trim();
  if (s.length >= len) return s.substring(0, len);
  const left = Math.floor((len - s.length) / 2);
  return " ".repeat(left) + s + " ".repeat(len - s.length - left);
};

const clean = (val: string | undefined | null, fallback = ""): string => {
  const s = String(val ?? "").trim();
  return s && s !== "-" ? s : fallback;
};

const fmtId = (v: number): string =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(v) || 0);

const fmtTanggalPanjang = (ddmmyyyy: string): string => {
  const m = String(ddmmyyyy || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return ddmmyyyy || "";
  const day = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  return `${day} ${BULAN_PANJANG[monthIdx] || m[2]} ${m[3]}`;
};

const fmtExpiredPendek = (val: string): string => {
  const m = String(val || "").match(/^(\d{2})[./](\d{4})$/);
  if (!m) return val || "-";
  const monthIdx = Number(m[1]) - 1;
  return monthIdx >= 0 && monthIdx < 12 ? `${BULAN_PENDEK[monthIdx]} ${m[2]}` : val;
};

const fmtNow = (): string => {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, "0");
  const mi = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  return `${dd}-${mm}-${yyyy} ${hh}:${mi}:${ss}`;
};

// Lebar kolom detail (total tepat 132 karakter)
const C_NO = 4;
const C_NAMA = 52;
const C_BATCH = 12;
const C_EXP = 11;
const C_QTY = 13;
const C_HRG = 13;
const C_DISC = 10;
const C_JML = 17;

/**
 * Menyusun baris teks 132 kolom (33 baris per halaman) format FAKTUR JUAL baru
 * untuk preview dialog dan cetak dot-matrix ESC/POS (QZ Tray).
 */
export const buildFPLines = (d: Partial<FPprintData> & Pick<FPprintData, "perusahaan" | "nomor" | "tanggal" | "jthtempo" | "salesman" | "cus_nama" | "cus_alamat" | "terbilang" | "anilai" | "taxamount" | "atotal" | "detail">): string[] => {
  const namaPerush = clean(d.perusahaan?.nama, DEFAULT_COMPANY.nama).toUpperCase();
  const alamatPerush = clean(d.perusahaan?.alamat, DEFAULT_COMPANY.alamat).toUpperCase();
  const kotaRaw = clean(d.perusahaan?.kota, DEFAULT_COMPANY.kota);
  const kotaLabel = kotaRaw.split(",")[0].trim().toUpperCase() || DEFAULT_COMPANY.kota;
  const telpPerush = clean(d.perusahaan?.notelp, DEFAULT_COMPANY.telp);
  const npwpPerush = clean(d.perusahaan?.npwp, DEFAULT_COMPANY.npwp);
  const izinPbf = clean(d.perusahaan?.pak, DEFAULT_COMPANY.izinPbf);
  const pjNama = clean(d.perusahaan?.pj, DEFAULT_COMPANY.pj);
  const pjNo = clean(d.perusahaan?.pj_no, DEFAULT_COMPANY.pjNo);

  const subTotal = Number(d.anilai) || 0;
  const ppn = Number(d.taxamount) || 0;
  const total = Number(d.atotal) || 0;
  const dpp = ppn > 0 ? Math.round((subTotal * 11) / 12) : subTotal;

  const custAlamat = String(d.cus_alamat || "").toUpperCase().trim();
  const printedAt = fmtNow();
  const fakturis = String((d as FPprintData).fakturis || "").toUpperCase();

  const detail = d.detail || [];
  const remainingAfterFirst = Math.max(0, detail.length - FIRST_PAGE_DATA);
  const totalPages =
    detail.length <= FIRST_PAGE_DATA
      ? 1
      : 1 + Math.ceil(remainingAfterFirst / NEXT_PAGE_DATA);

  const formatHeader = (): string[] => [
    padRight(namaPerush, 48) + center("FAKTUR JUAL", 36) + padRight(`${kotaLabel}, ${fmtTanggalPanjang(d.tanggal)}`, 48),
    padRight(alamatPerush, 48) + center("------------------------", 36) + padRight(String(d.cus_nama || "").toUpperCase(), 48),
    padRight(`Telp. : ${telpPerush}`, 48) + center(`No. ${d.nomor}`, 36) + padRight(custAlamat.substring(0, 48), 48),
    padRight(`NPWP  : ${npwpPerush}`, 48) + " ".repeat(36) + padRight(custAlamat.substring(48, 96), 48),
    padRight(`IZIN PBF  : ${izinPbf}`, 48) + " ".repeat(36) + padRight(custAlamat.substring(96, 144), 48),
    padRight(`IZIN IPAK : ${DEFAULT_COMPANY.izinIpak}`, 44) + center(`Salesman : ${d.salesman || "-"}`, 40) + padRight(`Tgl. Jatuh Tempo: ${fmtTanggalPanjang(d.jthtempo)}`, 48),
    padRight(`IZIN CDOB : ${DEFAULT_COMPANY.izinCdob}`, TOTAL_W),
    "-".repeat(TOTAL_W),
    padRight("No", C_NO) +
      padRight("Nama Barang", C_NAMA) +
      padRight("Batch", C_BATCH) +
      padRight("Exp. Date", C_EXP) +
      padRight("Banyaknya", C_QTY) +
      padLeft("Harga", C_HRG) +
      padLeft("Disc (%)", C_DISC) +
      padLeft("Jumlah", C_JML),
    "-".repeat(TOTAL_W),
  ];

  const formatPageInfo = (pageNo: number): string =>
    padRight(`FAKTURIS: ${fakturis}`, 44) + center(`Dicetak tanggal: ${printedAt}`, 44) + padLeft(`Halaman ${pageNo} dari ${totalPages}`, 44);

  // Footer tampil di setiap halaman. Jarak 3 baris kosong setelah baris info halaman
  // (sebelum header halaman berikutnya). Total tiap halaman tetap 33 baris.
  const formatFooter = (pageNo: number): string[] => {
    const terbRaw = String(d.terbilang || "").trim().toLowerCase().replace(/\s*rupiah\.?$/i, "");
    const terbFull = terbRaw ? `Terbilang: ${terbRaw} rupiah.` : "Terbilang: -";
    const leftW = TOTAL_W - 36; // 96 kolom kiri, 36 kolom kanan

    return [
      padRight(terbFull.substring(0, leftW), leftW) + padRight("SUB TOTAL:", 14) + padLeft(`Rp ${fmtId(subTotal)}`, 22),
      padRight(terbFull.substring(leftW, leftW * 2), leftW) + padRight("DPP:", 14) + padLeft(`Rp ${fmtId(dpp)}`, 22),
      padRight(DEFAULT_COMPANY.banks[0], leftW) + padRight("PPN:", 14) + padLeft(`Rp ${fmtId(ppn)}`, 22),
      padRight(DEFAULT_COMPANY.banks[1], leftW) + padRight("TOTAL:", 14) + padLeft(`Rp ${fmtId(total)}`, 22),
      padRight(DEFAULT_COMPANY.banks[2], TOTAL_W),
      padRight("BAG. GUDANG,", 26) + padRight("DITERIMA OLEH,", 26) + padRight("HORMAT KAMI,", 40),
      "",
      padRight("____________________", 26) + padRight("____________________", 26) + padRight("______________________________", 40),
      padRight("", 52) + padRight(pjNama, 40),
      padRight("", 52) + padRight(pjNo, 40),
      formatPageInfo(pageNo),
    ];
  };

  const lines: string[] = [];
  let i = 0;

  for (let pageNo = 1; pageNo <= totalPages; pageNo++) {
    const pageStart = lines.length;
    lines.push(...formatHeader());

    const maxData = pageNo === 1 ? FIRST_PAGE_DATA : NEXT_PAGE_DATA;
    let count = 0;
    while (count < maxData && i < detail.length) {
      const item = detail[i];
      i++;
      count++;
      const qty = Number(item.qty) || 0;
      const harga = Number(item.harga) || 0;
      const disc1 = Number(item.discpr) || 0;
      const jumlah = ((100 - disc1) / 100) * harga * qty;

      lines.push(
        padRight(String(i), C_NO) +
          padRight(String(item.nama || "").trim(), C_NAMA) +
          padRight(String(item.idBatch || "").trim(), C_BATCH) +
          padRight(fmtExpiredPendek(item.expired || ""), C_EXP) +
          padRight(`${fmtId(qty)} ${String(item.satuan || "").trim()}`.trim(), C_QTY) +
          padLeft(fmtId(harga), C_HRG) +
          padLeft(`${disc1}%`, C_DISC) +
          padLeft(fmtId(jumlah), C_JML)
      );
    }

    for (let a = count; a < maxData; a++) lines.push("");
    lines.push("-".repeat(TOTAL_W));
    lines.push(...formatFooter(pageNo));
    while (lines.length - pageStart < FP_LINES_PER_PAGE) lines.push("");
  }

  return lines;
};

/**
 * Menyusun baris teks 132 kolom (33 baris per halaman) format SURAT PENGANTAR / SURAT JALAN
 * untuk preview dialog dan cetak dot-matrix ESC/POS (QZ Tray).
 */
export const buildSuratJalanLines = (
  d: Partial<FPprintData> &
    Pick<
      FPprintData,
      "perusahaan" | "nomor" | "tanggal" | "cus_nama" | "cus_alamat" | "detail"
    >
): string[] => {
  const namaPerush = clean(d.perusahaan?.nama, DEFAULT_COMPANY.nama).toUpperCase();
  const alamatPerush = clean(d.perusahaan?.alamat, DEFAULT_COMPANY.alamat).toUpperCase();
  const kotaRaw = clean(d.perusahaan?.kota, DEFAULT_COMPANY.kota);
  const kotaLabel = kotaRaw.split(",")[0].trim().toUpperCase() || DEFAULT_COMPANY.kota;
  const telpPerush = clean(d.perusahaan?.notelp, DEFAULT_COMPANY.telp);

  const custAlamat = String(d.cus_alamat || "").toUpperCase().trim();
  const printedAt = fmtNow();
  const fakturis = String((d as FPprintData).fakturis || "").toUpperCase();
  // Header (7) + Detail (17) + Separator (1) + Footer (8) = tepat 33 baris/halaman
  const SJ_DATA_PER_PAGE = 17;
  const totalPages = Math.max(1, Math.ceil((d.detail?.length || 1) / SJ_DATA_PER_PAGE));
  const grandTotalQty = (d.detail || []).reduce((s, item) => s + (Number(item.qty) || 0), 0);

  // Lebar kolom Surat Jalan (total tepat 132 karakter)
  const S_NO = 6;
  const S_KODE = 16;
  const S_NAMA = 80;
  const S_BATCH = 12;
  const S_QTY = 18;

  // Header = 7 baris (padat dengan garis pemisah di atas & bawah header kolom)
  const formatHeader = (): string[] => [
    padRight(namaPerush, 48) + center("SURAT PENGANTAR", 36) + padRight(`${kotaLabel}, ${fmtTanggalPanjang(d.tanggal)}`, 48),
    padRight(alamatPerush, 48) + center("------------------------", 36) + padRight(String(d.cus_nama || "").toUpperCase(), 48),
    padRight(kotaLabel, 48) + center(`No. ${d.nomor}`, 36) + padRight(custAlamat.substring(0, 48), 48),
    padRight(`Telp. : ${telpPerush}`, 48) + " ".repeat(36) + padRight(custAlamat.substring(48, 96), 48),
    "-".repeat(TOTAL_W),
    padRight("No", S_NO) +
      padRight("Kode Barang", S_KODE) +
      padRight("Nama Barang", S_NAMA) +
      padRight("Batch", S_BATCH) +
      padLeft("Qty", S_QTY),
    "-".repeat(TOTAL_W),
  ];

  // Footer = 8 baris (Total Qty + tanda tangan putus-putus + 2 baris kosong sebelum FAKTURIS)
  const formatFooter = (pageNo: number): string[] => [
    pageNo === totalPages
      ? padLeft("TOTAL QTY :", S_NO + S_KODE + S_NAMA) + padLeft(fmtId(grandTotalQty), S_QTY)
      : "",
    padRight("TANDA TERIMA,", 30) +
      padRight("HORMAT KAMI,", 30) +
      padRight("KEP. GUDANG,", 30) +
      padRight("SUPIR,", 42),
    "",
    "",
    padRight("------------------------", 30) +
      padRight("------------------------", 30) +
      padRight("------------------------", 30) +
      padRight("------------------------", 42),
    "",
    "",
    padRight(`FAKTURIS: ${fakturis}`, 44) +
      center(`Dicetak tanggal: ${printedAt}`, 44) +
      padLeft(`Halaman ${pageNo} dari ${totalPages}`, 44),
  ];

  const lines: string[] = [];
  let pageNo = 1;
  lines.push(...formatHeader());

  let i = 0;
  for (const item of d.detail || []) {
    i++;
    const qty = Number(item.qty) || 0;
    lines.push(
      padRight(String(i), S_NO) +
        padRight(String(item.kode ?? "").trim(), S_KODE) +
        padRight(String(item.nama || "").trim(), S_NAMA) +
        padRight(String(item.idBatch || "").trim(), S_BATCH) +
        padLeft(`${fmtId(qty)} ${String(item.satuan || "").trim()}`.trim(), S_QTY)
    );

    if (i % SJ_DATA_PER_PAGE === 0 && i < d.detail.length) {
      lines.push("-".repeat(TOTAL_W));
      lines.push(...formatFooter(pageNo));
      pageNo++;
      lines.push(...formatHeader());
    }
  }

  if (i % SJ_DATA_PER_PAGE !== 0 || i === 0) {
    const padCount = i === 0 ? SJ_DATA_PER_PAGE : SJ_DATA_PER_PAGE - (i % SJ_DATA_PER_PAGE);
    for (let a = 0; a < padCount; a++) lines.push("");
  }
  lines.push("-".repeat(TOTAL_W));
  lines.push(...formatFooter(pageNo));

  return lines;
};

export const buildEscPosFromLines = (lines: string[]): string[] => {
  const NL = "\r\n";
  const ESC = "\x1B";
  const commands: string[] = [
    ESC + "@",
    "\x0F",
    ESC + "2",
    ESC + "C" + String.fromCharCode(FP_LINES_PER_PAGE),
    ESC + "d" + "\x00",
  ];
  for (const line of lines) {
    commands.push(line + NL);
  }
  return commands;
};
