// api/laporan/penjualanKonsinyasiApi.ts
import api from "@/api/axios";

export interface PenjualanKonsinyasiRow {
  Nomor: string;
  Tanggal: string;
  Bulan: number;
  Tahun: number;
  Group_produk: string;
  Marketing: string;
  Rayon: string;
  Salesman: string;
  Outlet: string;
  Golongan: string;
  JenisCustomer: string;
  Kode: string | number;
  Nama: string;
  Merk: string;
  Kategori: string;
  SubDepartemen: string;
  Departemen: string;
  Divisi: string;
  Satuan: string;
  Gudang: string;
  IsPf: string;
  Eceran: string;
  isCatalog: string;
  fpd_cn: number;
  Qty: number;
  Nilai: number;
  Nilaiblmppn: number;
  Kontrak: number;
  hpp?: number;
  margin?: number;
  biaya_promosi: number;
  fee_marketing: number;
  Nilai_Net: number;
  Pajak: number;
  StatusHet: string;
}

export interface PenjualanKonsinyasiFilter {
  startDate: string;
  endDate: string;
  customerCode?: string;
  customerName?: string;
  barangName?: string;
  isProductFocus?: boolean;
  isKontrak?: boolean;
  byInkaso?: boolean;
  linkMarketing?: boolean;
}

export const penjualanKonsinyasiApi = {
  getBrowse: async (
    params: PenjualanKonsinyasiFilter,
  ): Promise<PenjualanKonsinyasiRow[]> => {
    const { data } = await api.get<{
      success: boolean;
      data: PenjualanKonsinyasiRow[];
    }>("/laporan/penjualan-konsinyasi", { params });
    return data.data;
  },
};
