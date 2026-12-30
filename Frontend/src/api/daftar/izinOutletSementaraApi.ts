import api from "@/api/axios";

export interface IzinOutletRow {
  Kode: string;
  Nama: string;
  Kota: string;
  Masa_SIA: string;
  Masa_SIPA: string;
  Masa_Sementara: string;
  Alasan_Perpanjangan: string;
}

export const izinOutletSementaraApi = {
  getBrowse: async (search = ""): Promise<IzinOutletRow[]> => {
    const res = await api.get("/daftar/izin-outlet-sementara", {
      params: { search },
    });
    return res.data.data || [];
  },
  save: async (payload: {
    kodes: string[];
    masaSementara: string;
    alasan: string;
  }) => {
    const res = await api.post("/daftar/izin-outlet-sementara/save", payload);
    return res.data;
  },
};
