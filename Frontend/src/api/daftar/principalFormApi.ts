import api from "@/api/axios";

export interface PrincipalForm {
  isEdit: boolean;
  kode: string;
  nama: string;
  prefix: string;
  isDefault: boolean;
}

export const principalFormApi = {
  getDetailForm: async (kode: string): Promise<PrincipalForm> => {
    const { data } = await api.get(
      `/daftar/principal/form/${encodeURIComponent(kode)}`
    );
    return data.data;
  },

  save: async (payload: PrincipalForm) => {
    const { data } = await api.post("/daftar/principal/form/save", payload);
    return data;
  },
};
