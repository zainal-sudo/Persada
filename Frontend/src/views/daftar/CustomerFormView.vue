<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { isAuthExpiredError } from "@/api/axios";
import { useAuthStore } from "@/stores/authStore";
import BaseForm from "@/components/BaseForm.vue";
import SearchModal from "@/components/SearchModal.vue";
import { IconUsers, IconSearch, IconPlus, IconTrash } from "@tabler/icons-vue";
import {
  customerFormApi,
  type CustomerContact,
  type CustomerDocField,
  type CustomerForm,
} from "@/api/daftar/customerFormApi";
import { useAfterSave } from "@/composables/useAfterSave";

const route = useRoute();
const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();

const isEdit = computed(() => !!route.params.kode);
const isLoading = ref(false);
const isSaving = ref(false);
const activeTab = ref<"utama" | "perizinan" | "contact">("utama");
const linkedContacts = ref<CustomerContact[]>([]);
const showContactModal = ref(false);
const contactOptions = ref<CustomerContact[]>([]);
const contactLoading = ref(false);

const searchContacts = async (query: string) => {
  contactLoading.value = true;
  try {
    contactOptions.value = await customerFormApi.getContacts(query || "");
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error("Gagal memuat daftar contact.");
  } finally {
    contactLoading.value = false;
  }
};

const selectContact = (ct: CustomerContact) => {
  if (linkedContacts.value.some((c) => c.id === ct.id)) {
    toast.info(`Contact ${ct.nama} sudah ditambahkan.`);
    return;
  }
  linkedContacts.value.push(ct);
  showContactModal.value = false;
};

const removeContact = (id: number) => {
  linkedContacts.value = linkedContacts.value.filter((c) => c.id !== id);
};

// ── Form State ───────────────────────────────────────────────────────
const form = ref<CustomerForm>({
  isEdit: false,
  kode: "",
  nama: "",
  alamat: "",
  kota: "",
  telp: "",
  fax: "",
  email: "",
  top: 0,
  jcKode: "",
  jcNama: "",
  cp: "",
  shipAddress: "",
  gcKode: "",
  gcNama: "",
  slsKode: "",
  slsNama: "",
  ispanel: false,
  npwp: "",
  namaNpwp: "",
  alamatNpwp: "",
  kotaNpwp: "",
  noSipnap: "",
  noSia: "",
  masaSia: "",
  namaApj: "",
  noSipa: "",
  masaSipa: "",
  masaSementara: "",
  alasanPerpanjangan: "",
  marketing: "",
  namaMarketing: "",
  cabang: authStore.userCabang || "P01",
});

// ── Lookup Options ───────────────────────────────────────────────────
const jenisCustomerOptions = ref<{ kode: string; nama: string }[]>([]);
const golonganCustomerOptions = ref<{ kode: string; nama: string }[]>([]);
const areaOptions = ref<{ kode: string; nama: string }[]>([]);
const marketingOptions = ref<any[]>([]);
const marketingLoading = ref(false);

// ── Modal State ──────────────────────────────────────────────────────
const showMarketingModal = ref(false);

// ── Checkbox "Sama dengan data Customer" ─────────────────────────────
const sameAsCustomer = ref(false);

// ── edtTOP enable hanya untuk FINANCE/PIUTANG ────────────────────────
const canEditTop = computed(() => {
  const userKode = authStore.userKode?.toUpperCase() || "";
  return userKode === "FINANCE" || userKode === "PIUTANG";
});

// ── Load Lookup Options ──────────────────────────────────────────────
const loadOptions = async () => {
  try {
    const [jenis, golongan, area] = await Promise.all([
      customerFormApi.getJenisCustomer(),
      customerFormApi.getGolonganCustomer(),
      customerFormApi.getArea(),
    ]);
    jenisCustomerOptions.value = jenis;
    golonganCustomerOptions.value = golongan;
    areaOptions.value = area;
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error("Gagal memuat data lookup.");
  }
};

// ── Load Data ────────────────────────────────────────────────────────
const loadData = async () => {
  const kode = route.params.kode as string;
  if (!kode) {
    form.value.isEdit = false;
    form.value.kode = "";
    return;
  }

  isLoading.value = true;
  try {
    const data = await customerFormApi.getDetailForm(decodeURIComponent(kode));
    form.value = {
      ...form.value,
      ...data,
      isEdit: true,
      kode: data.kode || kode,
      ispanel: Boolean(data.ispanel),
    };
    linkedContacts.value = Array.isArray(data.contacts) ? data.contacts : [];
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal memuat data customer.");
    router.push({ name: "customerBrowse" });
  } finally {
    isLoading.value = false;
  }
};

// ── Kode OnExit ──────────────────────────────────────────────────────
const onKodeBlur = async () => {
  if (!form.value.kode.trim() || form.value.isEdit) return;
  
  try {
    const data = await customerFormApi.getDetailForm(form.value.kode.trim());
    form.value = {
      ...form.value,
      ...data,
      isEdit: true,
      kode: data.kode,
      ispanel: Boolean(data.ispanel),
    };
    toast.info(`Data outlet "${data.nama}" ditemukan. Mode edit.`);
  } catch (e: any) {
    // Kode tidak ditemukan → mode insert baru
    form.value.isEdit = false;
  }
};

// ── Checkbox "Sama dengan data Customer" ─────────────────────────────
const onSameAsCustomer = () => {
  if (sameAsCustomer.value) {
    form.value.namaNpwp = form.value.nama;
    form.value.alamatNpwp = form.value.alamat;
    form.value.kotaNpwp = form.value.kota;
  }
};

// ── Search Marketing ─────────────────────────────────────────────────
const searchMarketing = async (query: string) => {
  marketingLoading.value = true;
  try {
    marketingOptions.value = await customerFormApi.getMarketing(query || "");
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error("Gagal mencari salesman.");
  } finally {
    marketingLoading.value = false;
  }
};

const selectMarketing = (item: any) => {
  form.value.marketing = item.kode;
  form.value.namaMarketing = item.nama;
  showMarketingModal.value = false;
};

const onPanelChange = () => {
  if (form.value.ispanel) {
    form.value.slsKode = "";
  }
};

// ── Validasi ────────────────────────────────────────────────────────
// Kode wajib = paritas Delphi (ufrmCustomer.pas: "Kode Customer Belum diisi").
// Golongan & Telp lebih ketat dari legacy (Delphi tidak memvalidasi keduanya).
// Telp hanya untuk customer BARU: 73-98% record lama masih kosong
// (Solo 2.235, Jogja 884, Madiun 396) sehingga record itu tidak bisa dikunci.
const validateSave = (): boolean => {
  if (!form.value.kode.trim()) {
    activeTab.value = "utama";
    toast.warning("Kode Outlet belum diisi.");
    return false;
  }
  if (!form.value.nama.trim()) {
    activeTab.value = "utama";
    toast.warning("Nama Outlet belum diisi.");
    return false;
  }
  if (!form.value.gcKode) {
    activeTab.value = "utama";
    toast.warning("Golongan Outlet belum dipilih.");
    return false;
  }
  if (form.value.ispanel && form.value.slsKode) {
    activeTab.value = "utama";
    toast.warning("Jika Panel dicentang, Area harus kosong.");
    return false;
  }
  if (!form.value.ispanel && !form.value.slsKode) {
    activeTab.value = "utama";
    toast.warning("Jika Panel tidak dicentang, Area wajib diisi.");
    return false;
  }
  if (!form.value.isEdit) {
    const t = form.value.telp.trim();
    if (!t) {
      activeTab.value = "utama";
      toast.warning("Nomor telp wajib diisi.");
      return false;
    }
    if (t.length < 6) {
      activeTab.value = "utama";
      toast.warning("Nomor telp minimal 6 karakter.");
      return false;
    }
  }
  return true;
};

const MAX_DOC_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const ALLOWED_EXT_RE = /\.(pdf|jpe?g|png|webp)$/i;

const DOC_FIELDS: {
  key: CustomerDocField;
  sizeKey: "blobSiaSize" | "blobSipaSize" | "blobSpesimenSize" | "blobNpwpSize" | "blobKtpSize";
  label: string;
}[] = [
  { key: "sia", sizeKey: "blobSiaSize", label: "SIA/SIOP" },
  { key: "sipa", sizeKey: "blobSipaSize", label: "SIPA/APJ" },
  { key: "spesimen", sizeKey: "blobSpesimenSize", label: "Spesimen" },
  { key: "npwp", sizeKey: "blobNpwpSize", label: "NPWP" },
  { key: "ktp", sizeKey: "blobKtpSize", label: "KTP" },
];

const pendingFiles = ref<Partial<Record<CustomerDocField, File>>>({});
const removedDocs = ref<Partial<Record<CustomerDocField, boolean>>>({});

const formatFileSize = (bytes: number) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const getDocStatusText = (doc: (typeof DOC_FIELDS)[number]): string => {
  const pending = pendingFiles.value[doc.key];
  if (pending) return `Akan diunggah: ${pending.name} (${formatFileSize(pending.size)})`;
  if (removedDocs.value[doc.key]) return "Akan dihapus saat simpan";
  const savedSize = Number(form.value[doc.sizeKey] || 0);
  if (savedSize > 0) return `Tersimpan (${formatFileSize(savedSize)})`;
  return "Belum ada file";
};

const hasDocContent = (doc: (typeof DOC_FIELDS)[number]): boolean => {
  if (pendingFiles.value[doc.key]) return true;
  if (removedDocs.value[doc.key]) return false;
  return Number(form.value[doc.sizeKey] || 0) > 0;
};

const onSelectDocFile = (doc: (typeof DOC_FIELDS)[number], event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  const mimeOk = ALLOWED_MIME.has(file.type);
  const extOk = ALLOWED_EXT_RE.test(file.name);
  if (!mimeOk && !extOk) {
    toast.error(`Format file ${doc.label} harus PDF, JPG, PNG, atau WEBP.`);
    input.value = "";
    return;
  }
  if (file.type && !mimeOk) {
    toast.error(`Format file ${doc.label} harus PDF, JPG, PNG, atau WEBP.`);
    input.value = "";
    return;
  }
  if (file.size > MAX_DOC_BYTES) {
    toast.error(`Ukuran file ${doc.label} maksimal 5 MB.`);
    input.value = "";
    return;
  }

  pendingFiles.value = { ...pendingFiles.value, [doc.key]: file };
  removedDocs.value = { ...removedDocs.value, [doc.key]: false };
  input.value = "";
};

const clearDocFile = (doc: (typeof DOC_FIELDS)[number]) => {
  const nextPending = { ...pendingFiles.value };
  delete nextPending[doc.key];
  pendingFiles.value = nextPending;

  if (Number(form.value[doc.sizeKey] || 0) > 0) {
    removedDocs.value = { ...removedDocs.value, [doc.key]: true };
  }
};

const previewDocFile = async (doc: (typeof DOC_FIELDS)[number]) => {
  const pending = pendingFiles.value[doc.key];
  if (pending) {
    const url = URL.createObjectURL(pending);
    window.open(url, "_blank", "noopener");
    return;
  }
  if (!form.value.kode || removedDocs.value[doc.key]) return;
  try {
    const blob = await customerFormApi.getDokumenBlob(form.value.kode, doc.key);
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener");
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(`Gagal membuka dokumen ${doc.label}.`);
  }
};

// ── Save ─────────────────────────────────────────────────────────────
const confirmSave = async (action: "new" | "close") => {
  if (!validateSave()) return;
  if (isSaving.value) return;
  isSaving.value = true;
  try {
    await customerFormApi.save({
      ...form.value,
      contactIds: linkedContacts.value.map((c) => c.id),
    });

    const kode = form.value.kode.trim();
    for (const doc of DOC_FIELDS) {
      if (removedDocs.value[doc.key] && !pendingFiles.value[doc.key]) {
        await customerFormApi.deleteDokumen(kode, doc.key);
      }
      const file = pendingFiles.value[doc.key];
      if (file) {
        await customerFormApi.uploadDokumen(kode, doc.key, file);
      }
    }
    pendingFiles.value = {};
    removedDocs.value = {};
    if (action === "close") {
      /* tetap rapi */
    }
    handlePostSave(action, form.value.kode);
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal menyimpan data customer.");
  } finally {
    isSaving.value = false;
  }
};

// ── Navigation ───────────────────────────────────────────────────────

const resetForm = () => {
  form.value = {
    isEdit: false,
    kode: "",
    nama: "",
    alamat: "",
    kota: "",
    telp: "",
    fax: "",
    email: "",
    top: 0,
    jcKode: "",
    jcNama: "",
    cp: "",
    shipAddress: "",
    gcKode: "",
    gcNama: "",
    slsKode: "",
    slsNama: "",
    ispanel: false,
    npwp: "",
    namaNpwp: "",
    alamatNpwp: "",
    kotaNpwp: "",
    noSipnap: "",
    noSia: "",
    masaSia: "",
    namaApj: "",
    noSipa: "",
    masaSipa: "",
    masaSementara: "",
    alasanPerpanjangan: "",
    blobSiaSize: 0,
    blobSipaSize: 0,
    blobSpesimenSize: 0,
    blobNpwpSize: 0,
    blobKtpSize: 0,
    marketing: "",
    namaMarketing: "",
    cabang: authStore.userCabang || "P01",
  };
  pendingFiles.value = {};
  removedDocs.value = {};
  linkedContacts.value = [];
};

const { handlePostSave } = useAfterSave({ onReset: resetForm });

// ── Init ─────────────────────────────────────────────────────────────
onMounted(async () => {
  await loadOptions();
  await loadData();
});
</script>

<template>
  <BaseForm
    :title="isEdit ? 'Ubah Outlet' : 'Tambah Outlet Baru'"
    :icon="IconUsers"
    :is-loading="isLoading"
    :is-saving="isSaving"
    :is-edit-mode="isEdit"
    @save-action="confirmSave"
  >
    <div class="cust-form">
      <div class="cust-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="cust-tab"
          :class="{ 'cust-tab-active': activeTab === 'utama' }"
          @click="activeTab = 'utama'"
        >
          Data Outlet
        </button>
        <button
          type="button"
          role="tab"
          class="cust-tab"
          :class="{ 'cust-tab-active': activeTab === 'perizinan' }"
          @click="activeTab = 'perizinan'"
        >
          Data Perizinan
        </button>
        <button
          type="button"
          role="tab"
          class="cust-tab"
          :class="{ 'cust-tab-active': activeTab === 'contact' }"
          @click="activeTab = 'contact'"
        >
          Contact ({{ linkedContacts.length }})
        </button>
      </div>

      <!-- ═══ DATA CUSTOMER ═══ -->
      <fieldset v-show="activeTab === 'utama'" class="cust-groupbox">
        <legend class="cust-legend">Data Outlet</legend>
        <div class="cust-groupbody">
          <div class="f-row">
            <label class="f-lbl">Kode <span class="req">*</span></label>
            <input
              v-model="form.kode"
              class="f-inp"
              :class="{ 'readonly-bg': form.isEdit }"
              :readonly="form.isEdit"
              maxlength="10"
              placeholder="C001..."
              @blur="onKodeBlur"
              @keydown.enter="onKodeBlur"
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Nama <span class="req">*</span></label>
            <input
              v-model="form.nama"
              class="f-inp"
              maxlength="50"
              placeholder="Nama outlet..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Alamat</label>
            <input
              v-model="form.alamat"
              class="f-inp"
              maxlength="200"
              placeholder="Alamat..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Kota</label>
            <input
              v-model="form.kota"
              class="f-inp"
              maxlength="20"
              placeholder="Kota..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Telp <span v-if="!form.isEdit" class="req">*</span></label>
            <input
              v-model="form.telp"
              class="f-inp"
              inputmode="tel"
              maxlength="20"
              placeholder="No. telp..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Fax</label>
            <input
              v-model="form.fax"
              class="f-inp"
              maxlength="20"
              placeholder="No. fax..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Email</label>
            <input
              v-model="form.email"
              class="f-inp"
              maxlength="50"
              placeholder="Email..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Contact</label>
            <input
              v-model="form.cp"
              class="f-inp"
              maxlength="50"
              placeholder="Contact person..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Ship Address</label>
            <input
              v-model="form.shipAddress"
              class="f-inp"
              maxlength="100"
              placeholder="Alamat kirim..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Top</label>
            <input
              v-model.number="form.top"
              type="number"
              class="f-inp tr"
              :disabled="!canEditTop"
              min="0"
            />
            <span class="f-hint">hari</span>
          </div>
          <div class="f-row">
            <label class="f-lbl">Jenis Cust</label>
            <select v-model="form.jcKode" class="f-inp">
              <option value="" disabled>-- Pilih Jenis --</option>
              <option v-for="jc in jenisCustomerOptions" :key="jc.kode" :value="jc.kode">
                {{ jc.nama }}
              </option>
            </select>
          </div>
          <div class="f-row">
            <label class="f-lbl">Golongan <span class="req">*</span></label>
            <select v-model="form.gcKode" class="f-inp">
              <option value="" disabled>-- Pilih Golongan --</option>
              <option v-for="gc in golonganCustomerOptions" :key="gc.kode" :value="gc.kode">
                {{ gc.nama }}
              </option>
            </select>
          </div>
          <div class="f-row">
            <label class="f-lbl">Panel</label>
            <label class="check-lbl">
              <input
                v-model="form.ispanel"
                type="checkbox"
                @change="onPanelChange"
              />
              Panel
            </label>
          </div>
          <div class="f-row">
            <label class="f-lbl">Area <span v-if="!form.ispanel" class="req">*</span></label>
            <select v-model="form.slsKode" class="f-inp" :disabled="form.ispanel">
              <option value="">-- Pilih Area --</option>
              <option v-for="a in areaOptions" :key="a.kode" :value="a.kode">
                {{ a.nama ? `${a.nama} (${a.kode})` : a.kode }}
              </option>
            </select>
          </div>
          <div class="f-row">
            <label class="f-lbl">Marketing</label>
            <div class="search-group">
              <input
                :value="form.marketing"
                class="f-inp readonly-bg"
                readonly
                placeholder="Kode"
              />
              <input
                :value="form.namaMarketing"
                class="f-inp readonly-bg"
                readonly
                placeholder="Nama marketing..."
              />
              <button
                class="btn-search"
                type="button"
                @click="showMarketingModal = true; searchMarketing('')"
              >
                <IconSearch :size="14" />
              </button>
            </div>
          </div>
        </div>
      </fieldset>

      <!-- ═══ DATA PAJAK ═══ -->
      <fieldset v-show="activeTab === 'utama'" class="cust-groupbox">
        <legend class="cust-legend">Data Pajak</legend>
        <div class="cust-groupbody">
          <div class="f-row">
            <label class="check-lbl">
              <input
                v-model="sameAsCustomer"
                type="checkbox"
                @change="onSameAsCustomer"
              />
              Sama dengan data Outlet
            </label>
          </div>
          <div class="f-row">
            <label class="f-lbl">NPWP</label>
            <input
              v-model="form.npwp"
              class="f-inp"
              maxlength="100"
              placeholder="NPWP..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Nama NPWP</label>
            <input
              v-model="form.namaNpwp"
              class="f-inp"
              maxlength="150"
              placeholder="Nama NPWP..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Alamat NPWP</label>
            <input
              v-model="form.alamatNpwp"
              class="f-inp"
              maxlength="250"
              placeholder="Alamat NPWP..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl">Kota NPWP</label>
            <input
              v-model="form.kotaNpwp"
              class="f-inp"
              maxlength="100"
              placeholder="Kota NPWP..."
            />
          </div>
        </div>
      </fieldset>

      <!-- ═══ DATA PERIZINAN ═══ -->
      <fieldset v-show="activeTab === 'perizinan'" class="cust-groupbox cust-perizinan">
        <legend class="cust-legend">Data Perizinan</legend>
        <div class="cust-groupbody">
          <div class="f-row">
            <label class="f-lbl izin-lbl">No. SIPNAP</label>
            <input
              v-model="form.noSipnap"
              class="f-inp"
              maxlength="20"
              placeholder="No. SIPNAP..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl izin-lbl">No. Izin SIA/SIOP</label>
            <input
              v-model="form.noSia"
              class="f-inp"
              maxlength="20"
              placeholder="No. Izin SIA/SIOP..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl izin-lbl">Masa berlaku SIA/SIOP</label>
            <input
              v-model="form.masaSia"
              type="date"
              class="f-inp"
            />
          </div>
          <div class="f-row">
            <label class="f-lbl izin-lbl">Nama APJ</label>
            <input
              v-model="form.namaApj"
              class="f-inp"
              maxlength="20"
              placeholder="Nama APJ..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl izin-lbl">No. SIPA APJ</label>
            <input
              v-model="form.noSipa"
              class="f-inp"
              maxlength="20"
              placeholder="No. SIPA APJ..."
            />
          </div>
          <div class="f-row">
            <label class="f-lbl izin-lbl">Masa berlaku SIPA</label>
            <input
              v-model="form.masaSipa"
              type="date"
              class="f-inp"
            />
          </div>
          <div class="f-row">
            <label class="f-lbl izin-lbl">Masa Izin Sementara</label>
            <input
              :value="form.masaSementara || ''"
              type="date"
              class="f-inp readonly-bg"
              readonly
              disabled
            />
          </div>
          <div class="f-row">
            <label class="f-lbl izin-lbl">Alasan Perpanjangan</label>
            <input
              :value="form.alasanPerpanjangan || ''"
              class="f-inp readonly-bg"
              readonly
              placeholder="-"
            />
          </div>
        </div>
      </fieldset>

      <fieldset v-show="activeTab === 'perizinan'" class="cust-groupbox cust-perizinan">
        <legend class="cust-legend">Dokumen Perizinan (PDF, JPG, PNG, WEBP — Maks. 5 MB)</legend>
        <div class="cust-groupbody">
          <div v-for="doc in DOC_FIELDS" :key="doc.key" class="f-row doc-row">
            <label class="f-lbl izin-lbl">{{ doc.label }}</label>
            <div class="doc-ctrl">
              <label class="btn-upload">
                Pilih File
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                  class="hidden-file"
                  @change="onSelectDocFile(doc, $event)"
                />
              </label>
              <span
                class="doc-status"
                :class="{
                  'doc-status-ok': hasDocContent(doc),
                  'doc-status-del': !!removedDocs[doc.key] && !pendingFiles[doc.key],
                }"
              >
                {{ getDocStatusText(doc) }}
              </span>
              <button
                v-if="hasDocContent(doc)"
                type="button"
                class="btn-doc-act"
                @click="previewDocFile(doc)"
              >
                Lihat
              </button>
              <button
                v-if="hasDocContent(doc)"
                type="button"
                class="btn-doc-act btn-doc-del"
                @click="clearDocFile(doc)"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      </fieldset>

      <!-- ═══ CONTACT TERKAIT ═══ -->
      <fieldset v-show="activeTab === 'contact'" class="cust-groupbox">
        <legend class="cust-legend">Contact Terkait ({{ linkedContacts.length }})</legend>
        <div class="cust-groupbody">
          <div class="ct-toolbar">
            <button
              type="button"
              class="btn-upload"
              @click="showContactModal = true; searchContacts('')"
            >
              <IconPlus :size="13" />
              Tambah Contact
            </button>
          </div>
          <div class="ct-table-wrap">
            <table class="ct-table">
              <thead>
                <tr>
                  <th style="width: 45px" class="tc">No</th>
                  <th style="min-width: 200px">Nama Contact</th>
                  <th style="min-width: 260px">Alamat</th>
                  <th style="width: 70px" class="tc">Aksi</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(ct, idx) in linkedContacts" :key="ct.id">
                  <td class="tc">{{ idx + 1 }}</td>
                  <td>{{ ct.nama }}</td>
                  <td>{{ ct.alamat }}</td>
                  <td class="tc">
                    <button
                      type="button"
                      class="btn-doc-act btn-doc-del"
                      title="Hapus relasi contact"
                      @click="removeContact(ct.id)"
                    >
                      <IconTrash :size="13" />
                    </button>
                  </td>
                </tr>
                <tr v-if="!linkedContacts.length">
                  <td colspan="4" class="ct-empty">
                    Belum ada contact terkait. Klik <strong>Tambah Contact</strong> untuk menambahkan.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </fieldset>
    </div>
  </BaseForm>

  <!-- ═══ MODAL SEARCH CONTACT ═══ -->
  <SearchModal
    v-model="showContactModal"
    title="Pilih Contact"
    :columns="[
      { key: 'nama', title: 'Nama Contact' },
      { key: 'alamat', title: 'Alamat' },
    ]"
    :items="contactOptions"
    :loading="contactLoading"
    :server-search="true"
    search-placeholder="Cari contact..."
    @select="selectContact"
    @search="searchContacts"
  />

  <!-- ═══ MODAL SEARCH MARKETING ═══ -->
  <SearchModal
    v-model="showMarketingModal"
    title="Pilih Marketing (Salesman)"
    :columns="[
      { key: 'kode', title: 'Kode', width: '100px' },
      { key: 'nama', title: 'Nama Salesman' },
      { key: 'alamat', title: 'Alamat' },
    ]"
    :items="marketingOptions"
    :loading="marketingLoading"
    :server-search="true"
    search-placeholder="Cari salesman..."
    @select="selectMarketing"
    @search="searchMarketing"
  />
</template>

<style scoped>
/* Groupbox & legend: pola yang sama dipakai 25 form lain (desain sistem
   punya .ds-fieldset global, tapi 0 form memakainya karena tampilannya
   berbeda: legend lokal putih #FDFDFE, legend global sewarna fieldset). */
/* .f-row / .f-lbl / .f-inp / .readonly-bg / .check-lbl / .tr / .f-hint
   semuanya dari assets/design-system.css — tidak perlu didefinisikan
   di sini, dan terkunci !important sehingga tidak bisa di-style lokal. */
.cust-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px;
  height: 100%;
  overflow-y: auto;
  background: #FDFDFE;
}

.cust-groupbox {
  border: 1px solid var(--ds-border, #A0AAB8);
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.cust-legend {
  font-size: 12px;
  font-weight: 700;
  color: var(--ds-primary, #0284c7);
  text-transform: uppercase;
  letter-spacing: 0.03em;
  padding: 2px 6px;
  margin-left: 6px;
  background: #FDFDFE;
  border: 1px solid var(--ds-border, #A0AAB8);
  border-bottom: none;
  align-self: flex-start;
  line-height: 1.4;
}

.cust-groupbody {
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

/* Penanda field wajib. 20 form memakai .req, 19 mendefinisikannya lokal —
   design-system.css tidak punya kelas ini, jadi harus ada di sini. */
.req {
  color: red;
  font-weight: 700;
}

/* .tr juga lokal di 30 dari 31 form yang memakainya. */
.tr {
  text-align: right;
}

.f-hint {
  font-size: 10.5px;
  color: var(--ds-text-muted, #8494A7);
  flex-shrink: 0;
}

/* Input yang tidak boleh diedit (TOP untuk non-FINANCE/PIUTANG). */
.f-inp:disabled {
  background: var(--ds-surface-inset, #E0E4EA);
  color: var(--ds-text-muted, #8494A7);
}

.search-group {
  display: flex;
  gap: 4px;
  flex: 1;
  max-width: 400px;
}

.btn-search {
  height: 22px;
  width: 28px;
  background: var(--ds-primary, #0284c7);
  color: white;
  border: 1px solid var(--ds-primary-dark, #0369a1);
  border-radius: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.btn-search:hover {
  background: var(--ds-primary-dark, #0369a1);
}

.cust-tabs {
  display: flex;
  gap: 2px;
  border-bottom: 1px solid var(--ds-border, #a0aab8);
  padding: 0 2px;
  flex-shrink: 0;
}

.cust-tab {
  padding: 5px 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ds-text-secondary, #5a6a7e);
  background: var(--ds-surface, #f0f3f8);
  border: 1px solid var(--ds-border, #a0aab8);
  border-bottom: none;
  cursor: pointer;
}

.cust-tab:hover {
  background: #e4ebf4;
}

.cust-tab-active {
  background: #fdfdfe;
  color: var(--ds-primary, #0284c7);
  border-top: 2px solid var(--ds-primary, #0284c7);
  margin-bottom: -1px;
  padding-bottom: 6px;
}

.izin-lbl {
  min-width: 155px !important;
}

.doc-ctrl {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  flex-wrap: wrap;
}

.hidden-file {
  display: none;
}

.btn-upload {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  font-size: 11px;
  font-weight: 600;
  color: #ffffff;
  background: var(--ds-primary, #0284c7);
  border: 1px solid var(--ds-primary-dark, #0369a1);
  cursor: pointer;
}

.btn-upload:hover {
  background: var(--ds-primary-dark, #0369a1);
}

.doc-status {
  font-size: 11px;
  color: var(--ds-text-muted, #8494a7);
}

.doc-status-ok {
  color: #15803d;
  font-weight: 600;
}

.doc-status-del {
  color: #b91c1c;
  font-weight: 600;
}

.btn-doc-act {
  height: 22px;
  padding: 0 8px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid var(--ds-border, #a0aab8);
  background: #ffffff;
  color: #1f2937;
  cursor: pointer;
}

.btn-doc-act:hover {
  background: #f3f4f6;
}

.btn-doc-del {
  color: #b91c1c;
  border-color: #fca5a5;
}

.btn-doc-del:hover {
  background: #fee2e2;
}

.ct-toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 4px;
}

.ct-table-wrap {
  border: 1px solid var(--ds-border, #a0aab8);
  max-height: 320px;
  overflow: auto;
}

.ct-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.ct-table thead tr {
  background: var(--ds-primary, #0284c7);
  color: #ffffff;
}

.ct-table th {
  padding: 6px 8px;
  text-align: left;
  font-size: 11px;
  font-weight: 700;
}

.ct-table td {
  padding: 5px 8px;
  border-bottom: 1px solid #e5e7eb;
}

.tc {
  text-align: center !important;
}

.ct-empty {
  text-align: center !important;
  color: #9ca3af;
  font-style: italic;
  padding: 16px !important;
}
</style>
