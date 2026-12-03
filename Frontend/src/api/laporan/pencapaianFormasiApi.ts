// api/laporan/pencapaianFormasiApi.ts
import api from "@/api/axios";

export interface PencapaianFormasiRow {
  id: number;
  nama: string;
  divisi: string;
  type: string;
  parentId: number | null;
  salesman: string;
  jumlahArea: number;
  ownTarget: number;
  ownRealisasi: number;
  target: number;
  realisasi: number;
  selisih: number;
  pencapaian: number;
}

export interface PencapaianFormasiSummary {
  totalTarget: number;
  totalRealisasiFormasi: number;
  unmappedRealisasi: number;
  totalRealisasiAll: number;
  selisihFormasi: number;
  pencapaianFormasi: number;
  pencapaianAll: number;
}

export interface PencapaianFormasiResponse {
  items: PencapaianFormasiRow[];
  summary: PencapaianFormasiSummary;
}

export const pencapaianFormasiApi = {
  getDefaultPeriod: async (): Promise<{ tahun: number; bulan: number }> => {
    const { data } = await api.get<{
      success: boolean;
      data: { tahun: number; bulan: number };
    }>("/laporan/pencapaian-formasi/default-period");
    return data.data;
  },

  getBrowse: async (params: {
    bulan: number;
    tahun: number;
  }): Promise<PencapaianFormasiResponse> => {
    const { data } = await api.get<{
      success: boolean;
      data: PencapaianFormasiResponse;
    }>("/laporan/pencapaian-formasi", { params });
    return data.data;
  },
};
