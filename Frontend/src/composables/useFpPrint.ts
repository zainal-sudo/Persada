import { ref, computed } from "vue";
import { useToast } from "vue-toastification";
import { fpApi, type FPprintData } from "@/api/penjualan/fpApi";
import { useQzPrint } from "@/composables/useQzPrint";
import {
  buildFPLines,
  buildSuratJalanLines,
  buildEscPosFromLines,
  FP_LINES_PER_PAGE,
} from "@/utils/fpPrintLayout";
import PrinterDialog from "@/components/PrinterDialog.vue";
import PrintPreviewDialog from "@/components/PrintPreviewDialog.vue";

export type FpPrintVariant = "normal" | "retur" | "surat-jalan";

const { connect, getSavedPrinter, printRaw } = useQzPrint();

/**
 * Logika cetak FP & Surat Jalan / Surat Pengantar (dot-matrix via QZ Tray)
 * — 132 kolom, 33 baris/halaman.
 */
export function useFpPrint() {
  const toast = useToast();
  const isPrinting = ref(false);
  const showPrinterDialog = ref(false);
  const showPreviewDialog = ref(false);
  const previewLines = ref<string[]>([]);
  const currentVariant = ref<FpPrintVariant>("normal");
  const linesPerPage = FP_LINES_PER_PAGE;
  const pdfFileName = computed(() => {
    const nomor = cachedPrintData.value?.nomor || "FP";
    return currentVariant.value === "surat-jalan" ? `SURAT_JALAN_${nomor}` : `FAKTUR_${nomor}`;
  });
  const pageCount = computed(() =>
    Math.max(1, Math.ceil(previewLines.value.length / FP_LINES_PER_PAGE))
  );
  const cachedPrintData = ref<FPprintData | null>(null);
  const showRecetakDialog = ref(false);
  const recetakNomor = ref("");
  const pendingPrint = ref<{ nomor: string; variant: FpPrintVariant } | null>(null);

  const buildLinesByVariant = (data: FPprintData, variant: FpPrintVariant) =>
    variant === "surat-jalan" ? buildSuratJalanLines(data) : buildFPLines(data);

  const doPreview = async (nomor: string, variant: FpPrintVariant) => {
    const data = variant === "retur"
      ? await fpApi.getPrintDataRetur(nomor)
      : await fpApi.getPrintData(nomor);
    cachedPrintData.value = data;
    currentVariant.value = variant;
    previewLines.value = buildLinesByVariant(data, variant);
    showPreviewDialog.value = true;
  };

  const loadAndPreview = async (nomor: string, variant: FpPrintVariant = "normal") => {
    const savedPrinter = getSavedPrinter();
    if (!savedPrinter) {
      showPrinterDialog.value = true;
      return;
    }
    isPrinting.value = true;
    try {
      // Surat jalan tidak mengunci / menaikkan status re-cetak faktur
      if (variant !== "surat-jalan") {
        const { wasPrinted } = await fpApi.markPrinted(nomor);
        if (wasPrinted) {
          recetakNomor.value = nomor;
          pendingPrint.value = { nomor, variant };
          showRecetakDialog.value = true;
          return;
        }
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
      previewLines.value = buildLinesByVariant(cachedPrintData.value, currentVariant.value);
      showPreviewDialog.value = true;
    }
  };

  const onPrintFromPreview = async () => {
    showPreviewDialog.value = false;
    const savedPrinter = getSavedPrinter();
    if (!savedPrinter || !cachedPrintData.value) {
      toast.warning("Printer belum diset.");
      return;
    }
    isPrinting.value = true;
    try {
      const lines = buildLinesByVariant(cachedPrintData.value, currentVariant.value);
      const flatCmds = buildEscPosFromLines(lines);
      await connect();
      await printRaw(savedPrinter, flatCmds);
      toast.success("Berhasil dikirim ke printer!");
    } catch (e: any) {
      toast.error(e.message || "Gagal mencetak ke printer.");
    } finally {
      isPrinting.value = false;
      cachedPrintData.value = null;
    }
  };

  return {
    isPrinting,
    showPrinterDialog,
    showPreviewDialog,
    previewLines,
    linesPerPage,
    pdfFileName,
    pageCount,
    currentVariant,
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
