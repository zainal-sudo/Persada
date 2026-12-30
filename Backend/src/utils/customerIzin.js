// utils/customerIzin.js
// Validasi masa berlaku perizinan outlet (SIA/SIOP, SIPA, dan Izin Sementara)
// terhadap tanggal transaksi penjualan.

const fmtDisplay = (ymd) => {
  const m = String(ymd || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(ymd || "");
};

const addMonths = (ymd, months) => {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
};

const normalizeDate = (val) => {
  const s = String(val || "").trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : "";
};

/**
 * @param {{ masaSia?: string, masaSipa?: string, masaSementara?: string }} row
 * @param {string} tanggalTransaksi YYYY-MM-DD
 * @returns {{ blocked: boolean, message: string, warning: string }}
 */
const checkCustomerIzin = (row, tanggalTransaksi) => {
  const tgl = normalizeDate(tanggalTransaksi);
  if (!tgl || !row) return { blocked: false, message: "", warning: "" };

  const sia = normalizeDate(row.masaSia);
  const sipa = normalizeDate(row.masaSipa);
  const sementara = normalizeDate(row.masaSementara);

  const limit3Bulan = addMonths(tgl, 3);

  // Cek apakah cus_masa_sementara lebih besar dari cus_masa_sia atau cus_masa_sipa
  const sementaraLebihBesar =
    !!sementara &&
    ((!sia && !sipa) ||
      (!!sia && sementara > sia) ||
      (!!sipa && sementara > sipa));

  if (sementaraLebihBesar) {
    if (sementara < tgl) {
      return {
        blocked: true,
        message: "Tanggal perpanjangan masa perizinan sementara sudah habis",
        warning: "",
      };
    }
    if (sementara <= limit3Bulan) {
      return {
        blocked: false,
        message: "",
        warning: `Masa perpanjangan perizinan sementara akan habis pada tanggal ${fmtDisplay(sementara)}`,
      };
    }
    return { blocked: false, message: "", warning: "" };
  }

  // Bandingkan cus_masa_sia dan cus_masa_sipa dengan tanggal transaksi
  const candidates = [sia, sipa].filter(Boolean);
  if (!candidates.length) {
    return { blocked: false, message: "", warning: "" };
  }

  if (candidates.some((d) => d < tgl)) {
    return {
      blocked: true,
      message: "Masa berlaku SIA/SIOP atau Masa berlaku SIPA sudah habis",
      warning: "",
    };
  }

  const expiringSoon = candidates
    .filter((d) => d <= limit3Bulan)
    .sort((a, b) => a.localeCompare(b));

  if (expiringSoon.length > 0) {
    return {
      blocked: false,
      message: "",
      warning: `Masa berlaku SIA/SIOP atau Masa berlaku SIPA akan habis pada tanggal ${fmtDisplay(expiringSoon[0])}`,
    };
  }

  return { blocked: false, message: "", warning: "" };
};

module.exports = { checkCustomerIzin };
