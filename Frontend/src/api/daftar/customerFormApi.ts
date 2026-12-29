import api from "@/api/axios";

export type CustomerDocField = "sia" | "sipa" | "spesimen" | "npwp" | "ktp";

export interface CustomerContact {
  id: number;
  nama: string;
  alamat: string;
}

export interface CustomerForm {
  isEdit: boolean;
  kode: string;
  nama: string;
  alamat: string;
  kota: string;
  telp: string;
  fax: string;
  email: string;
  top: number;
  jcKode: string;
  jcNama: string;
  cp: string;
  shipAddress: string;
  gcKode: string;
  gcNama: string;
  slsKode: string;
  slsNama: string;
  ispanel: boolean;
  npwp: string;
  namaNpwp: string;
  alamatNpwp: string;
  kotaNpwp: string;
  noSipnap: string;
  noSia: string;
  masaSia: string;
  namaApj: string;
  noSipa: string;
  masaSipa: string;
  masaSementara?: string;
  alasanPerpanjangan?: string;
  blobSiaSize?: number;
  blobSipaSize?: number;
  blobSpesimenSize?: number;
  blobNpwpSize?: number;
  blobKtpSize?: number;
  marketing: string;
  namaMarketing: string;
  contacts?: CustomerContact[];
  contactIds?: number[];
  cabang: string;
}

export const customerFormApi = {
  getJenisCustomer: async () => {
    const { data } = await api.get("/daftar/customer/form/jenis-customer");
    return data.data as { kode: string; nama: string }[];
  },

  getGolonganCustomer: async () => {
    const { data } = await api.get("/daftar/customer/form/golongan-customer");
    return data.data as { kode: string; nama: string }[];
  },

  getArea: async () => {
    const { data } = await api.get("/daftar/customer/form/area");
    return data.data as { kode: string; nama: string }[];
  },

  getContacts: async (search = ""): Promise<CustomerContact[]> => {
    const { data } = await api.get<{ success: boolean; data: CustomerContact[] }>(
      "/daftar/customer/form/contacts",
      { params: { search } }
    );
    return data.data;
  },

  getMarketing: async (search: string) => {
    const { data } = await api.get("/daftar/customer/form/marketing", {
      params: { search },
    });
    return data.data as { kode: string; nama: string; alamat: string }[];
  },

  getDetailForm: async (kode: string): Promise<CustomerForm> => {
    const { data } = await api.get(
      `/daftar/customer/form/${encodeURIComponent(kode)}`
    );
    return data.data;
  },

  save: async (payload: CustomerForm) => {
    const { data } = await api.post("/daftar/customer/form/save", payload);
    return data;
  },

  uploadDokumen: async (kode: string, field: CustomerDocField, file: File) => {
    const { data } = await api.put(
      `/daftar/customer/form/${encodeURIComponent(kode)}/dokumen/${field}`,
      file,
      {
        headers: {
          "Content-Type": file.type || "application/octet-stream",
        },
      }
    );
    return data;
  },

  getDokumenBlob: async (kode: string, field: CustomerDocField): Promise<Blob> => {
    const { data } = await api.get<Blob>(
      `/daftar/customer/form/${encodeURIComponent(kode)}/dokumen/${field}`,
      { responseType: "blob" }
    );
    return data;
  },

  deleteDokumen: async (kode: string, field: CustomerDocField) => {
    const { data } = await api.delete(
      `/daftar/customer/form/${encodeURIComponent(kode)}/dokumen/${field}`
    );
    return data;
  },
};