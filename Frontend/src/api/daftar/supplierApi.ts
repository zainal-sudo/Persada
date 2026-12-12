import api from "@/api/axios";

export interface SupplierRow {
  Kode: string;
  Nama: string;
  Alamat: string;
  Kota: string;
  Telp: string;
  No_IPAK: string;
  No_PBF: string;
  Masa_PBF: string;
  No_CDOB: string;
  Masa_CDOB: string;
  Nama_APJ: string;
  No_SIPA: string;
  Masa_SIPA: string;
  Catatan: string;
}

export const supplierApi = {
  getBrowse: async (): Promise<SupplierRow[]> => {
    const { data } = await api.get<{ success: boolean; data: SupplierRow[] }>(
      "/daftar/supplier"
    );
    return data.data;
  },
};
