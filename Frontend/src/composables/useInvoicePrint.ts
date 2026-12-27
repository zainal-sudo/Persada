import { ref, computed } from "vue";
import { useToast } from "vue-toastification";
import { invoiceApi, type InvoicePrintData } from "@/api/pembelian/invoiceApi";
import { useQzPrint } from "@/composables/useQzPrint";
import {
  buildInvoiceLines,
  generateEscPosInvoice,
  INV_LINES_PER_PAGE,
} from "@/utils/invoicePrintLayout";
import PrinterDialog from "@/components/PrinterDialog.vue";
import PrintPreviewDialog from "@/components/PrintPreviewDialog.vue";

const { connect, getSavedPrinter, printRaw } = useQzPrint();

export function useInvoicePrint() {
  const toast = useToast();
  const isPrinting = ref(false);
  const showPrinterDialog = ref(false);
  const showPreviewDialog = ref(false);
  const previewLines = ref<string[]>([]);
  const pageCount = computed(() =>
    Math.max(1, Math.ceil(previewLines.value.length / INV_LINES_PER_PAGE))
  );
  const cachedPrintData = ref<InvoicePrintData | null>(null);

  const loadAndPreview = async (nomor: string) => {
    const savedPrinter = getSavedPrinter();
    if (!savedPrinter) {
      showPrinterDialog.value = true;
      return;
    }
    isPrinting.value = true;
    try {
      const data = await invoiceApi.getPrintData(nomor);
      cachedPrintData.value = data;
      previewLines.value = buildInvoiceLines(data);
      showPreviewDialog.value = true;
    } catch (e: any) {
      toast.error(e.response?.data?.message || e.message || "Gagal memuat data cetak invoice.");
    } finally {
      isPrinting.value = false;
    }
  };

  const onPrinterSaved = () => {
    showPrinterDialog.value = false;
    if (cachedPrintData.value) {
      previewLines.value = buildInvoiceLines(cachedPrintData.value);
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
      const flatCmds = generateEscPosInvoice(cachedPrintData.value);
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
    pageCount,
    loadAndPreview,
    onPrinterSaved,
    onPrintFromPreview,
    PrinterDialog,
    PrintPreviewDialog,
  };
}
