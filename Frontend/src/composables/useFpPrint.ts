import { ref, computed } from "vue";
import { useToast } from "vue-toastification";
import { fpApi, type FPprintData } from "@/api/penjualan/fpApi";
import PrinterDialog from "@/components/PrinterDialog.vue";
import PrintPreviewDialog from "@/components/PrintPreviewDialog.vue";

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

const clean = (val: string | undefined | null, fallback = ""): string => {
  const s = String(val ?? "").trim();
  return s && s !== "-" ? s : fallback;
};

const esc = (str: string): string =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const fmtId = (v: number): string => {
  const num = Number(v) || 0;
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
};

const fmtTanggalPanjang = (ddmmyyyy: string): string => {
  const m = String(ddmmyyyy || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return ddmmyyyy || "";
  const day = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const year = m[3];
  return `${day} ${BULAN_PANJANG[monthIdx] || m[2]} ${year}`;
};

const fmtExpiredPendek = (val: string): string => {
  const m = String(val || "").match(/^(\d{2})[./](\d{4})$/);
  if (!m) return val || "-";
  const monthIdx = Number(m[1]) - 1;
  if (monthIdx >= 0 && monthIdx < 12) {
    return `${BULAN_PENDEK[monthIdx]} ${m[2]}`;
  }
  return val;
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

const buildFakturHtml = (d: FPprintData): string => {
  const namaPerush = clean(d.perusahaan?.nama, DEFAULT_COMPANY.nama).toUpperCase();
  const alamatPerush = clean(d.perusahaan?.alamat, DEFAULT_COMPANY.alamat).toUpperCase();
  const kotaRaw = clean(d.perusahaan?.kota, DEFAULT_COMPANY.kota);
  const kotaLabel = kotaRaw.split(",")[0].trim().toUpperCase() || DEFAULT_COMPANY.kota;
  const telpPerush = clean(d.perusahaan?.notelp, DEFAULT_COMPANY.telp);
  const npwpPerush = clean(d.perusahaan?.npwp, DEFAULT_COMPANY.npwp);
  const izinPbf = clean(d.perusahaan?.pak, DEFAULT_COMPANY.izinPbf);
  const izinIpak = DEFAULT_COMPANY.izinIpak;
  const izinCdob = DEFAULT_COMPANY.izinCdob;
  const pjNama = clean(d.perusahaan?.pj, DEFAULT_COMPANY.pj);
  const pjNo = clean(d.perusahaan?.pj_no, DEFAULT_COMPANY.pjNo);

  const subTotal = Number(d.anilai) || 0;
  const ppn = Number(d.taxamount) || 0;
  const total = Number(d.atotal) || 0;
  // DPP sesuai format faktur pajak PMK 131 (11/12 dari sub total jika ada PPN)
  const dpp = ppn > 0 ? Math.round((subTotal * 11) / 12) : subTotal;

  const terbilangClean = String(d.terbilang || "").trim().toLowerCase();
  const terbilangText = terbilangClean
    ? `${terbilangClean.replace(/\s*rupiah\.?$/i, "")} rupiah.`
    : "-";

  const rowsHtml = (d.detail || [])
    .map((item, idx) => {
      const qty = Number(item.qty) || 0;
      const harga = Number(item.harga) || 0;
      const disc1 = Number(item.discpr) || 0;
      const jumlah = ((100 - disc1) / 100) * harga * qty;
      return `
        <tr>
          <td class="tc">${idx + 1}</td>
          <td>${esc(String(item.nama || "").trim())}</td>
          <td class="tc">${esc(String(item.idBatch || "").trim())}</td>
          <td class="tc">${esc(fmtExpiredPendek(item.expired || ""))}</td>
          <td class="tc">${esc(`${fmtId(qty)} ${String(item.satuan || "").trim()}`.trim())}</td>
          <td class="tr">${esc(fmtId(harga))}</td>
          <td class="tc">${esc(`${disc1}% | 0% | 0%`)}</td>
          <td class="tr">${esc(fmtId(jumlah))}</td>
        </tr>
      `;
    })
    .join("");

  const banksHtml = DEFAULT_COMPANY.banks
    .map((b) => `<div class="bank-line">${esc(b)}</div>`)
    .join("");

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>FAKTUR JUAL - ${esc(d.nomor)}</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 10mm 12mm;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      font-family: Arial, Helvetica, sans-serif;
      color: #000;
      background: #fff;
      font-size: 11px;
      line-height: 1.35;
    }
    .sheet {
      width: 100%;
      max-width: 273mm;
      margin: 0 auto;
    }
    .header {
      display: grid;
      grid-template-columns: 1.25fr 1fr 1.2fr;
      gap: 12px;
      align-items: start;
      margin-bottom: 10px;
    }
    .co-name {
      font-size: 16px;
      font-weight: 700;
      margin-bottom: 2px;
    }
    .co-line {
      font-size: 10.5px;
      line-height: 1.35;
    }
    .title-wrap {
      text-align: center;
      padding-top: 12px;
    }
    .doc-title {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 0.3px;
      padding-bottom: 4px;
      border-bottom: 2px solid #000;
      display: inline-block;
      min-width: 190px;
    }
    .doc-no {
      font-size: 13px;
      font-weight: 700;
      margin-top: 4px;
    }
    .cust-wrap {
      font-size: 12px;
      line-height: 1.35;
    }
    .cust-date {
      font-size: 13px;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .cust-name {
      font-size: 13px;
      font-weight: 700;
      margin-bottom: 3px;
    }
    .subhead {
      display: grid;
      grid-template-columns: 1.25fr 1fr 1.2fr;
      gap: 12px;
      align-items: center;
      margin: 8px 0 6px;
      font-size: 11.5px;
    }
    .subhead-sales {
      text-align: center;
    }
    .subhead-jt {
      font-weight: 700;
      font-size: 12.5px;
      text-align: left;
    }
    table.items {
      width: 100%;
      border-collapse: collapse;
      border: 1.5px solid #000;
      font-size: 11px;
    }
    table.items th,
    table.items td {
      border: 1px solid #000;
      padding: 6px 7px;
      vertical-align: middle;
    }
    table.items th {
      font-weight: 700;
      text-align: left;
      background: #fff;
    }
    .tc { text-align: center !important; }
    .tr { text-align: right !important; }
    .summary {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      margin-top: 8px;
    }
    .terbilang {
      flex: 1;
      font-size: 11px;
    }
    table.totals {
      border-collapse: collapse;
      min-width: 240px;
      font-size: 11.5px;
    }
    table.totals td {
      padding: 3px 4px;
    }
    table.totals td.lbl {
      text-align: right;
      padding-right: 12px;
    }
    table.totals td.val {
      text-align: right;
      white-space: nowrap;
    }
    table.totals tr.grand td {
      font-weight: 700;
      font-size: 12px;
      padding-top: 5px;
    }
    .footer-sign {
      display: grid;
      grid-template-columns: 1.15fr 0.7fr 0.75fr 1.1fr;
      gap: 16px;
      align-items: start;
      margin-top: 26px;
    }
    .bank-line {
      font-size: 11px;
      line-height: 1.9;
    }
    .sig-box {
      font-size: 11px;
    }
    .sig-title {
      margin-bottom: 42px;
    }
    .sig-line {
      border-top: 1px solid #000;
      padding-top: 4px;
      width: 100%;
    }
    .sig-name {
      font-size: 11px;
      line-height: 1.35;
    }
    .meta-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 14px;
      font-size: 9.5px;
      color: #111;
    }
    .print-toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding: 10px 12px;
      background: #f3f4f6;
      border-bottom: 1px solid #d1d5db;
      margin-bottom: 10px;
    }
    .btn-print {
      padding: 6px 14px;
      font-size: 12px;
      font-weight: 700;
      color: #fff;
      background: #0284c7;
      border: 1px solid #0369a1;
      cursor: pointer;
    }
    .btn-close {
      padding: 6px 12px;
      font-size: 12px;
      background: #fff;
      border: 1px solid #9ca3af;
      cursor: pointer;
    }
    @media print {
      .print-toolbar { display: none !important; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="print-toolbar">
    <button class="btn-print" onclick="window.print()">Cetak / Simpan PDF</button>
    <button class="btn-close" onclick="window.close()">Tutup</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="co-name">${esc(namaPerush)}</div>
        <div class="co-line">${esc(alamatPerush)}</div>
        <div class="co-line">Telp. : ${esc(telpPerush)}</div>
        <div class="co-line">NPWP : ${esc(npwpPerush)}</div>
        <div class="co-line">IZIN PBF : ${esc(izinPbf)}</div>
        <div class="co-line">IZIN IPAK : ${esc(izinIpak)}</div>
        <div class="co-line">IZIN CDOB : ${esc(izinCdob)}</div>
      </div>
      <div class="title-wrap">
        <div class="doc-title">FAKTUR JUAL</div>
        <div class="doc-no">No. ${esc(d.nomor)}</div>
      </div>
      <div class="cust-wrap">
        <div class="cust-date">${esc(kotaLabel)}, ${esc(fmtTanggalPanjang(d.tanggal))}</div>
        <div class="cust-name">${esc(String(d.cus_nama || "").toUpperCase())}</div>
        <div>${esc(String(d.cus_alamat || "").toUpperCase())}</div>
      </div>
    </div>

    <div class="subhead">
      <div></div>
      <div class="subhead-sales">Salesman : ${esc(d.salesman || "-")}</div>
      <div class="subhead-jt">Tgl. Jatuh Tempo: ${esc(fmtTanggalPanjang(d.jthtempo))}</div>
    </div>

    <table class="items">
      <thead>
        <tr>
          <th style="width: 36px" class="tc">No</th>
          <th>Nama Barang</th>
          <th style="width: 90px" class="tc">Batch</th>
          <th style="width: 82px" class="tc">Exp. Date</th>
          <th style="width: 95px" class="tc">Banyaknya</th>
          <th style="width: 85px" class="tr">Harga</th>
          <th style="width: 105px" class="tc">Disc 1 | 2 | 3</th>
          <th style="width: 105px" class="tr">Jumlah</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="summary">
      <div class="terbilang">Terbilang: ${esc(terbilangText)}</div>
      <table class="totals">
        <tr>
          <td class="lbl">SUB TOTAL:</td>
          <td class="val">Rp ${esc(fmtId(subTotal))}</td>
        </tr>
        <tr>
          <td class="lbl">DPP:</td>
          <td class="val">Rp ${esc(fmtId(dpp))}</td>
        </tr>
        <tr>
          <td class="lbl">PPN:</td>
          <td class="val">Rp ${esc(fmtId(ppn))}</td>
        </tr>
        <tr class="grand">
          <td class="lbl">TOTAL:</td>
          <td class="val">Rp ${esc(fmtId(total))}</td>
        </tr>
      </table>
    </div>

    <div class="footer-sign">
      <div>${banksHtml}</div>
      <div class="sig-box">
        <div class="sig-title">BAG. GUDANG,</div>
        <div class="sig-line"></div>
      </div>
      <div class="sig-box">
        <div class="sig-title">DITERIMA OLEH,</div>
        <div class="sig-line"></div>
      </div>
      <div class="sig-box">
        <div class="sig-title">HORMAT KAMI,</div>
        <div class="sig-line sig-name">
          <div>${esc(pjNama)}</div>
          <div>${esc(pjNo)}</div>
        </div>
      </div>
    </div>

    <div class="meta-bar">
      <div>FAKTURIS: ${esc(String(d.fakturis || "").toUpperCase())}</div>
      <div>Dicetak tanggal: ${esc(fmtNow())}</div>
      <div>Halaman 1 dari 1</div>
    </div>
  </div>
</body>
</html>`;
};

const openFakturPrintWindow = (d: FPprintData) => {
  const html = buildFakturHtml(d);
  const win = window.open("", "_blank", "width=1100,height=780");
  if (!win) {
    throw new Error("Popup diblokir browser. Izinkan popup untuk mencetak faktur.");
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
};

/**
 * Logika cetak Faktur Penjualan (format HTML A4 Landscape sesuai template FAKTUR JUAL)
 * — dipakai bersama oleh FPBrowseView dan FPFormView.
 */
export function useFpPrint() {
  const toast = useToast();
  const isPrinting = ref(false);
  const showPrinterDialog = ref(false);
  const showPreviewDialog = ref(false);
  const previewLines = ref<string[]>([]);
  const pageCount = computed(() => 1);
  const cachedPrintData = ref<FPprintData | null>(null);
  const showRecetakDialog = ref(false);
  const recetakNomor = ref("");
  const pendingPrint = ref<{ nomor: string; variant: "normal" | "retur" } | null>(null);

  const doPreview = async (nomor: string, variant: "normal" | "retur") => {
    const data = variant === "retur"
      ? await fpApi.getPrintDataRetur(nomor)
      : await fpApi.getPrintData(nomor);
    cachedPrintData.value = data;
    openFakturPrintWindow(data);
  };

  const loadAndPreview = async (nomor: string, variant: "normal" | "retur" = "normal") => {
    isPrinting.value = true;
    try {
      const { wasPrinted } = await fpApi.markPrinted(nomor);
      if (wasPrinted) {
        recetakNomor.value = nomor;
        pendingPrint.value = { nomor, variant };
        showRecetakDialog.value = true;
        return;
      }
      await doPreview(nomor, variant);
    } catch (e: any) {
      toast.error(e.message || "Gagal memuat data cetak.");
    } finally {
      isPrinting.value = false;
    }
  };

  const confirmRecetak = async () => {
    showRecetakDialog.value = false;
    if (!pendingPrint.value) return;
    const { nomor, variant } = pendingPrint.value;
    pendingPrint.value = null;
    isPrinting.value = true;
    try {
      await doPreview(nomor, variant);
    } catch (e: any) {
      toast.error(e.message || "Gagal memuat data cetak.");
    } finally {
      isPrinting.value = false;
    }
  };

  const cancelRecetak = () => {
    showRecetakDialog.value = false;
    pendingPrint.value = null;
    recetakNomor.value = "";
  };

  const onPrinterSaved = () => {
    showPrinterDialog.value = false;
    if (cachedPrintData.value) {
      openFakturPrintWindow(cachedPrintData.value);
    }
  };

  const onPrintFromPreview = async () => {
    showPreviewDialog.value = false;
    if (cachedPrintData.value) {
      openFakturPrintWindow(cachedPrintData.value);
    }
  };

  return {
    isPrinting,
    showPrinterDialog,
    showPreviewDialog,
    previewLines,
    pageCount,
    cachedPrintData,
    showRecetakDialog,
    recetakNomor,
    loadAndPreview,
    onPrinterSaved,
    onPrintFromPreview,
    confirmRecetak,
    cancelRecetak,
    PrinterDialog,
    PrintPreviewDialog,
  };
}
