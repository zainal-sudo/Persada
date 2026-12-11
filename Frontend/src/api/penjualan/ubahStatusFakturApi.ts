// api/penjualan/ubahStatusFakturApi.ts
import api from "@/api/axios";

export type FlagStatus = 0 | 1;

export interface UbahStatusFakturRow {
  Nomor: string;
  Tanggal: string;
  JthTempo: string;
  No_DO: string;
  Customer: string;
  Kota: string;
  Salesman: string;
  Total: number;
  Status_Bayar: string;
  Status_Faktur: string;
  fp_sp_kembali: FlagStatus;
  fp_faktur_kembali: FlagStatus;
}

export interface UbahStatusFakturFilter {
  startDate?: string;
  endDate?: string;
  spKembali?: "" | "0" | "1";
  fakturKembali?: "" | "0" | "1";
}

export interface UbahStatusFakturItemPayload {
  nomor: string;
  fp_sp_kembali?: FlagStatus;
  fp_faktur_kembali?: FlagStatus;
}

export const ubahStatusFakturApi = {
  getList: async (
    params: UbahStatusFakturFilter
  ): Promise<UbahStatusFakturRow[]> => {
    const { data } = await api.get<{
      success: boolean;
      data: UbahStatusFakturRow[];
    }>("/penjualan/ubah-status-faktur", { params });
    return data.data;
  },

  updateStatus: async (
    items: UbahStatusFakturItemPayload[]
  ): Promise<{ updatedCount: number }> => {
    const { data } = await api.put<{
      success: boolean;
      data: { updatedCount: number };
      message?: string;
    }>("/penjualan/ubah-status-faktur", { items });
    return data.data;
  },
};
