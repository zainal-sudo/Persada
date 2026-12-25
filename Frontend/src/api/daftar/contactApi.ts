import api from "@/api/axios";

export interface ContactRow {
  Id: number;
  Nama: string;
  Alamat: string;
  Jml_Outlet: number;
}

export const contactApi = {
  getBrowse: async (): Promise<ContactRow[]> => {
    const { data } = await api.get<{ success: boolean; data: ContactRow[] }>(
      "/daftar/contact"
    );
    return data.data;
  },

  delete: async (id: number | string): Promise<void> => {
    await api.delete(`/daftar/contact/${encodeURIComponent(String(id))}`);
  },
};
