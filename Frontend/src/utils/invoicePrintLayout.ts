import type { InvoicePrintData } from "@/api/pembelian/invoiceApi";

export const INV_LINES_PER_PAGE = 31;
const TOTAL_W = 132;
const DATA_PER_PAGE = 8;
const CONTENT_LINES = 17;

const BULAN_PANJANG = [
  "JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI",
  "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER",
];
const BULAN_TITLE = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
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

const fmtTanggal = (ddmmyyyy: string, titleCase = false): string => {
  const m = String(ddmmyyyy || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return ddmmyyyy || "";
  const day = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const list = titleCase ? BULAN_TITLE : BULAN_PANJANG;
  return `${day} ${list[monthIdx] || m[2]} ${m[3]}`;
};

const fmtExpiredPendek = (val: string): string => {
  // Menerima DD/MM/YYYY atau MM.YYYY atau MM/YYYY
  let m = String(val || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) {
    const idx = Number(m[2]) - 1;
    return idx >= 0 && idx < 12 ? `${BULAN_PENDEK[idx]} ${m[3]}` : val;
  }
  m = String(val || "").match(/^(\d{2})[./](\d{4})$/);
  if (m) {
    const idx = Number(m[1]) - 1;
    return idx >= 0 && idx < 12 ? `${BULAN_PENDEK[idx]} ${m[2]}` : val;
  }
  return val || "-";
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
 * Menyusun baris teks 132 kolom (31 baris per halaman) format NOTA PEMBELIAN
 * untuk preview dialog dan cetak dot-matrix ESC/POS (QZ Tray).
 */
export const buildInvoiceLines = (d: InvoicePrintData): string[] => {
  const namaPerush = clean(d.perusahaan?.nama, DEFAULT_COMPANY.nama).toUpperCase();
  const alamatPerush = clean(d.perusahaan?.alamat, DEFAULT_COMPANY.alamat).toUpperCase();
  const kotaRaw = clean(d.perusahaan?.kota, DEFAULT_COMPANY.kota);
  const kotaLabel = kotaRaw.split(",")[0].trim().toUpperCase() || DEFAULT_COMPANY.kota;
  const telpPerush = clean(d.perusahaan?.notelp, DEFAULT_COMPANY.telp);
  const npwpPerush = clean(d.perusahaan?.npwp, DEFAULT_COMPANY.npwp);
  const izinPbf = clean(d.perusahaan?.pak, DEFAULT_COMPANY.izinPbf);

  const subTotal = Math.max(
    0,
    (Number(d.amount) || 0) - (Number(d.taxamount) || 0) - (Number(d.materai) || 0) - (Number(d.freight) || 0)
  );
  const ppn = Number(d.taxamount) || 0;
  const materai = Number(d.materai) || 0;
  const total = Number(d.amount) || 0;

  const supAlamat = String(d.sup_alamat || "").toUpperCase().trim();
  const printedAt = fmtNow();
  const fakturis = String(d.fakturis || "").toUpperCase();
  const detail = d.detail || [];
  const totalPages = Math.max(1, Math.ceil((detail.length || 1) / DATA_PER_PAGE));

  // Header = 9 baris
  const formatHeader = (): string[] => [
    padRight(namaPerush, 48) + center("P E M B E L I A N", 36) + padRight(`${kotaLabel}, ${fmtTanggal(d.tanggal)}`, 48),
    padRight(alamatPerush, 48) + center("------------------------", 36) + padRight(String(d.sup_nama || "").toUpperCase(), 48),
    padRight(`Telp. : ${telpPerush}`, 48) + center(`No. ${d.nomor}`, 36) + padRight(supAlamat.substring(0, 48), 48),
    padRight(`NPWP  : ${npwpPerush}`, 48) + " ".repeat(36) + padRight(supAlamat.substring(48, 96), 48),
    padRight(`IZIN PBF  : ${izinPbf}`, 48) + " ".repeat(36) + padRight(supAlamat.substring(96, 144), 48),
    padRight(`IZIN IPAK : ${DEFAULT_COMPANY.izinIpak}`, 44) + center(`Tgl Nota: ${fmtTanggal(d.tglbukti || d.tanggal, true)}`, 40) + padRight(`Tgl. Jatuh Tempo: ${fmtTanggal(d.jthtempo)}`, 48),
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
  ];

  const formatPageInfo = (pageNo: number): string =>
    padRight(`FAKTURIS: ${fakturis}`, 44) + center(`Dicetak tanggal: ${printedAt}`, 44) + padLeft(`Halaman ${pageNo} dari ${totalPages}`, 44);

  // Footer hanya di halaman terakhir. Jarak 1 baris kosong setelah baris info halaman
  // (sebelum header halaman berikutnya). Total tiap halaman tetap 31 baris.
  const formatFooter = (pageNo: number): string[] => {
    const terbRaw = String(d.terbilang || "").trim().toLowerCase().replace(/\s*rupiah\.?$/i, "");
    const terbFull = terbRaw ? `Terbilang: ${terbRaw} rupiah.` : "Terbilang: -";
    const leftW = TOTAL_W - 36;

    return [
      padRight(terbFull.substring(0, leftW), leftW) + padRight("SUB TOTAL :", 14) + padLeft(`Rp ${fmtId(subTotal)}`, 22),
      padRight(terbFull.substring(leftW, leftW * 2), leftW) + padRight("PPN :", 14) + padLeft(`Rp ${fmtId(ppn)}`, 22),
      padRight("", leftW) + padRight("METERAI :", 14) + padLeft(`Rp ${fmtId(materai)}`, 22),
      padRight("", leftW) + padRight("TOTAL :", 14) + padLeft(`Rp ${fmtId(total)}`, 22),
      "",
      "",
      padRight("BAG. GUDANG,", 26) + padRight("DITERIMA OLEH,", 26) + padRight("HORMAT KAMI,", 40),
      "",
      "",
      padRight("____________________", 26) + padRight("____________________", 26) + padRight("______________________________", 40),
      "",
      "",
      formatPageInfo(pageNo),
    ];
  };

  const lines: string[] = [];
  let i = 0;

  for (let pageNo = 1; pageNo <= totalPages; pageNo++) {
    lines.push(...formatHeader());

    let count = 0;
    while (count < DATA_PER_PAGE && i < detail.length) {
      const item = detail[i];
      i++;
      count++;
      const qty = Number(item.qty) || 0;
      const harga = Number(item.harga) || 0;
      const disc1 = Number(item.discpr) || 0;
      const disc2 = Number(item.discpr2) || 0;
      const disc3 = Number(item.discpr3) || 0;
      const jumlah =
        ((100 - disc1) / 100) *
        ((100 - disc2) / 100) *
        ((100 - disc3) / 100) *
        harga *
        qty;
      const discTextRaw =
        disc2 > 0 || disc3 > 0
          ? `${disc1}+${disc2}${disc3 > 0 ? `+${disc3}` : ""}%`
          : `${disc1}%`;
      const discEff =
        100 - ((100 - disc1) * (100 - disc2) * (100 - disc3)) / 10000;
      const discText =
        discTextRaw.length <= C_DISC ? discTextRaw : `${fmtId(discEff)}%`;

      lines.push(
        padRight(String(i), C_NO) +
          padRight(String(item.nama || "").trim(), C_NAMA) +
          padRight(String(item.idBatch || "").trim(), C_BATCH) +
          padRight(fmtExpiredPendek(item.expired || ""), C_EXP) +
          padRight(`${fmtId(qty)} ${String(item.satuan || "").trim()}`.trim(), C_QTY) +
          padLeft(fmtId(harga), C_HRG) +
          padLeft(discText, C_DISC) +
          padLeft(fmtId(jumlah), C_JML)
      );
    }

    const isLastPage = pageNo === totalPages;
    const usedLines = 9 + count;
    if (isLastPage) {
      for (let a = usedLines; a < CONTENT_LINES; a++) lines.push("");
      lines.push("-".repeat(TOTAL_W));
      lines.push(...formatFooter(pageNo));
    } else {
      for (let a = usedLines; a < INV_LINES_PER_PAGE - 2; a++) lines.push("");
      lines.push(formatPageInfo(pageNo));
      lines.push("");
    }
  }

  return lines;
};

export const generateEscPosInvoice = (d: InvoicePrintData): string[] => {
  const NL = "\r\n";
  const ESC = "\x1B";
  const allLines = buildInvoiceLines(d);
  const commands: string[] = [];
  commands.push(ESC + "@");
  commands.push("\x0F");
  commands.push(ESC + "2");
  commands.push(ESC + "C" + String.fromCharCode(INV_LINES_PER_PAGE));
  commands.push(ESC + "d" + "\x00");
  for (const line of allLines) {
    commands.push(line + NL);
  }
  return commands;
};
