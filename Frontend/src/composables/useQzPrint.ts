import { ref } from "vue";
import { buildFPLines, FP_LINES_PER_PAGE } from "@/utils/fpPrintLayout";

// Declare global qz from CDN
declare global {
  interface Window {
    qz: any;
  }
}

const PRINTER_STORAGE_KEY = "printer_name";
const isConnecting = ref(false);
const isConnected = ref(false);
const printers = ref<string[]>([]);

/**
 * Composable untuk integrasi QZ Tray (cetak langsung ke printer)
 * Menggunakan Raw ESC/POS untuk printer dot matrix
 */
export function useQzPrint() {
  /**
   * Load script qz-tray.js dari CDN jika belum ada
   */
  const loadQzScript = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      // Sudah ada script qz-tray
      if (window.qz) {
        resolve();
        return;
      }

      // Sudah ada script tag tapi belum loaded
      const existing = document.querySelector('script[src*="qz-tray"]');
      if (existing) {
        existing.addEventListener("load", () => resolve());
        existing.addEventListener("error", () => reject(new Error("Gagal load qz-tray.js")));
        return;
      }

      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/qz-tray/qz-tray.js";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Gagal load qz-tray.js dari CDN"));
      document.head.appendChild(script);
    });
  };

  /**
   * Hubungkan ke QZ Tray via WebSocket
   */
  const connect = async (): Promise<boolean> => {
    if (isConnected.value) return true;

    try {
      isConnecting.value = true;
      await loadQzScript();

      // QZ Tray default port: 8181
      await window.qz.websocket.connect();



      isConnected.value = true;
      return true;
    } catch (e: any) {
      console.error("QZ Tray connection error:", e);
      isConnected.value = false;
      return false;
    } finally {
      isConnecting.value = false;
    }
  };

  /**
   * Putuskan koneksi ke QZ Tray
   */
  const disconnect = async (): Promise<void> => {
    try {
      if (isConnected.value && window.qz) {
        await window.qz.websocket.disconnect();
      }
    } catch (e) {
      console.error("QZ Tray disconnect error:", e);
    } finally {
      isConnected.value = false;
    }
  };

  /**
   * Ambil list semua printer yang terinstall di komputer
   */
  const getPrinters = async (): Promise<string[]> => {
    if (!isConnected.value) {
      const ok = await connect();
      if (!ok) return [];
    }

    try {
      const list = await window.qz.printers.find();
      printers.value = Array.isArray(list) ? list : [];
      return printers.value;
    } catch (e: any) {
      console.error("Gagal mengambil list printer:", e);
      printers.value = [];
      return [];
    }
  };

  /**
   * Cetak data Raw ESC/POS ke printer
   * @param printerName - nama printer dari OS (harus persis)
   * @param rawData - array of raw ESC/POS commands
   */
  const printRaw = async (printerName: string, rawData: string[]): Promise<boolean> => {
    if (!isConnected.value) {
      const ok = await connect();
      if (!ok) return false;
    }

    try {
      const config = window.qz.configs.create(printerName);
      await window.qz.print(config, rawData);
      return true;
    } catch (e: any) {
      console.error("QZ Tray print error:", e);
      throw e;
    }
  };

  /**
   * Simpan nama printer ke localStorage
   */
  const savePrinter = (name: string): void => {
    localStorage.setItem(PRINTER_STORAGE_KEY, name);
  };

  /**
   * Ambil nama printer dari localStorage
   */
  const getSavedPrinter = (): string | null => {
    return localStorage.getItem(PRINTER_STORAGE_KEY);
  };

  /**
   * Hapus setting printer dari localStorage
   */
  const clearPrinter = (): void => {
    localStorage.removeItem(PRINTER_STORAGE_KEY);
  };

  // ── Shared helpers ────────────────────────────────────────────────────
  const padRight = (str: string, len: number): string =>
    str.length >= len ? str.substring(0, len) : str + " ".repeat(len - str.length);
  const padLeft = (str: string, len: number): string =>
    str.length >= len ? str.substring(0, len) : " ".repeat(len - str.length) + str;
  const padRightGap = (str: string, len: number): string =>
    padRight(str, Math.max(len - 1, 0)) + " ";

  /**
   * FormatFloat('##,###', v) — integer dengan koma ribuan, tanpa desimal
   */
  const fmtInt = (v: number): string => {
    const n = Math.round(v || 0);
    // Delphi FormatFloat('##,###', 0) = string KOSONG (semua karakter format
    // adalah '#'). Preview (useFpPrint.fmtQty) juga kosong, jadi keduanya
    // harus sama — kalau tidak, angka nol tampil di kertas tapi tidak di layar.
    if (n === 0) return "";
    const s = Math.abs(n).toString();
    const withCommas = s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (n < 0 ? "-" : "") + withCommas;
  };

  /**
   * FormatFloat('##,###.##' atau '#,###,###.##', v) — maks 2 desimal,
   * tanpa trailing zero, dengan koma ribuan.
   */
  const fmtDec = (v: number): string => {
    const n = v || 0;
    // Sama seperti fmtInt: nol -> kosong, sesuai Delphi dan preview.
    if (n === 0) return "";
    const abs = Math.abs(n);
    const [intPart, decPart] = abs.toFixed(2).split(".");
    const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const sign = n < 0 ? "-" : "";
    const trimmedDec = decPart.replace(/0+$/, "");
    if (trimmedDec === "") return sign + withCommas;
    return sign + withCommas + "." + trimmedDec;
  };

  /**
   * Generate perintah ESC/POS untuk cetak FP (Faktur Penjualan).
   *
   * Mengembalikan array flat (string[]) — satu job print, dipanggil
   * printRaw() oleh caller. Printer handle page break via ESC C33.
   */
  const generateEscPosFP = (fpData: {
    perusahaan: {
      nama: string;
      alamat: string;
      kota: string;
      notelp: string;
      npwp: string;
      pak: string;
      pj: string;
      pj_no: string;
    };
    nomor: string;
    tanggal: string;
    jthtempo: string;
    memo: string;
    salesman: string;
    cus_nama: string;
    cus_alamat: string;
    rekening: string;
    terbilang: string;
    anilai: number;
    taxamount: number;
    freight: number;
    atotal: number;
    detail: {
      nourut: number;
      kode: string;
      nama: string;
      satuan: string;
      qty: number;
      harga: number;
      discpr: number;
      expired: string;
      idBatch: string;
    }[];
  }): string[] => {
    const NL = "\r\n";
    const ESC = "\x1B";

    // Format FAKTUR JUAL terbaru (132 kolom, 33 baris/halaman) — identik dengan preview
    const allLines = buildFPLines(fpData);

    // ── Single job output ──
    // Stream flat lines; printer handles page break via ESC C33
    const LINES_PER_PAGE = FP_LINES_PER_PAGE;
    const commands: string[] = [];
    commands.push(ESC + "@");
    commands.push("\x0F");
    commands.push(ESC + "2");
    commands.push(ESC + "C" + String.fromCharCode(LINES_PER_PAGE));
    commands.push(ESC + "d" + "\x00");
    for (const line of allLines) {
      commands.push(line + NL);
    }
    // commands.push(NL);

    return commands;
  };

  /**
   * Kirim beberapa halaman ke printer sebagai JOB TERPISAH satu per satu.
   * Tiap halaman diinisialisasi printer sendiri-sendiri.
   */
  const printPages = async (
    printerName: string,
    pagesCommands: string[][],
    pageNumbers?: number[]
  ): Promise<void> => {
    const targets = pageNumbers && pageNumbers.length > 0
      ? pageNumbers
      : pagesCommands.map((_, i) => i + 1);

    for (const pageNo of targets) {
      const cmds = pagesCommands[pageNo - 1];
      if (!cmds) continue;
      await printRaw(printerName, cmds);
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  };

  /**
   * Split flat ESC/POS commands (single-job) into per-page arrays.
   * @param commands - flat string[] from generateEscPos*
   * @param linesPerPage - ESC C value (e.g. 33 for 5.5" form)
   * @param initCount - number of init codes at start (before content)
   */
  const splitFlatToPages = (
    commands: string[],
    linesPerPage: number,
    initCount: number = 5,
  ): string[][] => {
    const init = commands.slice(0, initCount);
    const content = commands.slice(initCount);
    // Filter out trailing empty NL-only lines used as form feed
    const contentLines = content.filter((l) => l.trim() !== "");
    const pages: string[][] = [];
    for (let i = 0; i < contentLines.length; i += linesPerPage) {
      pages.push([...init, ...contentLines.slice(i, i + linesPerPage), "\r\n\r\n\r\n"]);
    }
    return pages.length > 0 ? pages : [commands];
  };

  return {
    // State
    isConnecting,
    isConnected,
    printers,

    // Methods
    loadQzScript,
    connect,
    disconnect,
    getPrinters,
    printRaw,
    printPages,
    splitFlatToPages,
    savePrinter,
    getSavedPrinter,
    clearPrinter,
    generateEscPosFP,
  };
}
