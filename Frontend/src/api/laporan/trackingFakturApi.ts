// api/laporan/trackingFakturApi.ts
import api from "@/api/axios";

export interface TrackingFakturRow {
  no_faktur: string;
  tanggal: string;
  customer: string;
  sales: string;
  nilai_faktur: number;
  status_pelunasan: "Sudah Lunas" | "Belum Lunas";
  sp_kembali: "Sudah" | "Belum";
  faktur_kembali: "Sudah" | "Belum";
  diskon_off_persen: number;
  pengajuan_finance: "Sudah" | "Belum";
}

export interface TrackingFakturFilter {
  startDate?: string;
  endDate?: string;
  statusPelunasan?: "" | "lunas" | "belum";
  spKembali?: "" | "1" | "0";
  fakturKembali?: "" | "1" | "0";
  pengajuanFinance?: "" | "1" | "0";
}

export const trackingFakturApi = {
  getBrowse: async (
    params: TrackingFakturFilter
  ): Promise<TrackingFakturRow[]> => {
    const { data } = await api.get<{
      success: boolean;
      data: TrackingFakturRow[];
    }>("/laporan/tracking-faktur", { params });
    return data.data;
  },
};
