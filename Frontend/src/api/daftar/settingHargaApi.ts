import api from "@/api/axios";

export interface SettingHargaRow {
  Id: number;
  Kode: string;
  Nama: string;
  Operasi: "KALI" | "BAGI";
  Nilai: number;
  Pembulatan: number;
}

export interface SettingHargaPayload {
  kode: string;
  nama: string;
  operasi: "KALI" | "BAGI";
  nilai: number;
  pembulatan: number;
}

export const settingHargaApi = {
  getBrowse: async (): Promise<SettingHargaRow[]> => {
    const res = await api.get("/daftar/setting-harga");
    return res.data.data || [];
  },
  getDetail: async (id: number | string): Promise<SettingHargaPayload & { id: number }> => {
    const res = await api.get(`/daftar/setting-harga/${encodeURIComponent(String(id))}`);
    return res.data.data;
  },
  create: async (payload: SettingHargaPayload) => {
    const res = await api.post("/daftar/setting-harga", payload);
    return res.data;
  },
  update: async (id: number | string, payload: SettingHargaPayload) => {
    const res = await api.put(`/daftar/setting-harga/${encodeURIComponent(String(id))}`, payload);
    return res.data;
  },
  delete: async (id: string) => {
    await api.delete(`/daftar/setting-harga/${encodeURIComponent(id)}`);
  },
};
