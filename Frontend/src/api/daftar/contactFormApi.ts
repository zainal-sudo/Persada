import api from "@/api/axios";

export interface ContactOutlet {
  kode: string;
  nama: string;
  alamat: string;
  kota: string;
}

export interface ContactForm {
  isEdit: boolean;
  id: number;
  nama: string;
  alamat: string;
  outletKodes?: string[];
  outlets?: ContactOutlet[];
}

export const contactFormApi = {
  getOutlets: async (search = ""): Promise<ContactOutlet[]> => {
    const { data } = await api.get<{ success: boolean; data: ContactOutlet[] }>(
      "/daftar/contact/form/outlets",
      { params: { search } }
    );
    return data.data;
  },

  getDetailForm: async (id: number | string): Promise<ContactForm> => {
    const { data } = await api.get<{ success: boolean; data: ContactForm }>(
      `/daftar/contact/form/${encodeURIComponent(String(id))}`
    );
    return data.data;
  },

  save: async (payload: ContactForm) => {
    const { data } = await api.post("/daftar/contact/form/save", payload);
    return data;
  },
};
