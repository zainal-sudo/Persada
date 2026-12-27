import api from "@/api/axios";

export interface PrincipalRow {
  prc_kode: string;
  prc_nama: string;
  prc_prefix: string;
  prc_isdefault: number | boolean;
}

export const principalApi = {
  getBrowse: async (): Promise<PrincipalRow[]> => {
    const { data } = await api.get<{ success: boolean; data: PrincipalRow[] }>(
      "/daftar/principal"
    );
    return data.data;
  },
};
