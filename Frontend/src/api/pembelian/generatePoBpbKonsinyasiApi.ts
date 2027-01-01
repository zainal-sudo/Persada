// api/pembelian/generatePoBpbKonsinyasiApi.ts
import api from "@/api/axios";

export interface GenerateKonsinyasiBrowseRow {
  po_nomor: string;
  po_tanggal: string;
  bpb_nomor: string;
  bpb_tanggal: string;
  inv_nomor?: string;
  sup_kode: string;
  supplier: string;
  gudang: string;
  jml_fp: number;
  pajak: string;
  ppn: number;
  total_po: number;
  status_po: string;
  memo: string;
}

export interface SupplierIzinOption {
  kode: string;
  nama: string;
  alamat: string;
  telp: string;
  masaPbf: string;
  masaCdob: string;
  masaSipa: string;
  izinBlocked: boolean;
  izinStatus: string;
  izinMessage: string;
  izinIssues?: string[];
}

export interface GudangOption {
  kode: string;
  nama: string;
}

export interface SourceFpItem {
  fpNomor: string;
  fpTanggal: string;
  outlet: string;
  baris: number;
}

export interface SourceKey {
  fpNomor: string;
  brgKode: number;
}

export interface PreviewPoItem {
  brgKode: number;
  brgNama: string;
  satuan: string;
  qtyBruto: number;
  qtyRetur: number;
  qtyNeto: number;
  hargaBeli: number;
  discPr: number;
  isExpired: number;
}

export interface PreviewBpbItem {
  brgKode: number;
  brgNama: string;
  satuan: string;
  expired: string;
  idBatch: string;
  qtyBruto: number;
  qtyRetur: number;
  qtyNeto: number;
  isExpired: number;
  fpNomors: string[];
}

export interface PreviewSalesResult {
  supplier: SupplierIzinOption;
  periode: { startDate: string; endDate: string };
  sourceRowCount: number;
  sourceFps: SourceFpItem[];
  sourceKeys: SourceKey[];
  poItems: PreviewPoItem[];
  bpbItems: PreviewBpbItem[];
  defaultGudang: string;
}

export interface SaveGenerateResult {
  poNomor: string;
  bpbNomor: string;
  invNomor?: string;
  dpp: number;
  ppn: number;
  grandTotal: number;
  affectedRows: number;
  poCount: number;
  bpbCount: number;
}

export interface GenerateKonsinyasiDetail {
  poNomor: string;
  tanggalPO: string;
  datelinePO: string;
  supKode: string;
  supNama: string;
  isTax: number;
  memo: string;
  ppn: number;
  grandTotal: number;
  isClosed: number;
  bpbNomor: string;
  tanggalBPB: string;
  gdgKode: string;
  gdgNama: string;
  isInvoice: number;
  invNomor?: string;
  poItems: PreviewPoItem[];
  bpbItems: PreviewBpbItem[];
  sourceFps: SourceFpItem[];
}

export const generatePoBpbKonsinyasiApi = {
  getBrowse: async (
    startDate: string,
    endDate: string
  ): Promise<GenerateKonsinyasiBrowseRow[]> => {
    const { data } = await api.get<{
      success: boolean;
      data: GenerateKonsinyasiBrowseRow[];
    }>("/pembelian/generate-po-bpb-konsinyasi", {
      params: { startDate, endDate },
    });
    return data.data;
  },

  getDetail: async (poNomor: string): Promise<GenerateKonsinyasiDetail> => {
    const { data } = await api.get<{
      success: boolean;
      data: GenerateKonsinyasiDetail;
    }>(`/pembelian/generate-po-bpb-konsinyasi/${encodeURIComponent(poNomor)}`);
    return data.data;
  },

  getSuppliers: async (search = ""): Promise<SupplierIzinOption[]> => {
    const { data } = await api.get<{ success: boolean; data: SupplierIzinOption[] }>(
      "/pembelian/generate-po-bpb-konsinyasi/suppliers",
      { params: { search } }
    );
    return data.data;
  },

  getGudang: async (): Promise<GudangOption[]> => {
    const { data } = await api.get<{ success: boolean; data: GudangOption[] }>(
      "/pembelian/generate-po-bpb-konsinyasi/gudang"
    );
    return data.data;
  },

  previewSales: async (params: {
    startDate: string;
    endDate: string;
    supKode: string;
  }): Promise<PreviewSalesResult> => {
    const { data } = await api.get<{ success: boolean; data: PreviewSalesResult }>(
      "/pembelian/generate-po-bpb-konsinyasi/preview",
      { params }
    );
    return data.data;
  },

  saveGenerate: async (payload: {
    startDate: string;
    endDate: string;
    supKode: string;
    tanggalPO: string;
    datelinePO: string;
    tanggalBPB: string;
    gdgKode: string;
    isTax: number;
    memo: string;
    poItems: PreviewPoItem[];
    bpbItems: PreviewBpbItem[];
    sourceKeys: SourceKey[];
  }): Promise<SaveGenerateResult> => {
    const { data } = await api.post<{
      success: boolean;
      data: SaveGenerateResult;
      message?: string;
    }>("/pembelian/generate-po-bpb-konsinyasi/save", payload);
    return data.data;
  },
};
