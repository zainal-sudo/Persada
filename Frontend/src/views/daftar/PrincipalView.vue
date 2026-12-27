<script setup lang="ts">
import { ref } from "vue";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import FormDialog from "@/components/FormDialog.vue";
import {
  principalApi,
  type PrincipalRow,
} from "@/api/daftar/principalApi";
import {
  principalFormApi,
  type PrincipalForm,
} from "@/api/daftar/principalFormApi";
import { useBrowse } from "@/composables/useBrowse";
import { isAuthExpiredError } from "@/api/axios";
import {
  IconTruck,
  IconFileSpreadsheet,
} from "@tabler/icons-vue";

const toast = useToast();

const {
  items,
  isLoading,
  selected,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  handleExport,
  fetchData,
} = useBrowse<PrincipalRow>({
  fetchApi: principalApi.getBrowse,
  immediate: true,
  exportTitle: "Principal",
});

const headers = [
  { key: "prc_kode", title: "Kode", width: "100px" },
  { key: "prc_nama", title: "Nama Principal", width: "250px" },
  { key: "prc_prefix", title: "Prefix", width: "100px" },
  { key: "prc_isdefault", title: "Default", width: "90px", align: "center" as const },
];

// ── Dialog State ───────────────────────────────────────────────────
const dialog = ref(false);
const dialogTitle = ref("");
const isSaving = ref(false);
const formLoading = ref(false);

const emptyForm = (): PrincipalForm => ({
  isEdit: false,
  kode: "",
  nama: "",
  prefix: "",
  isDefault: false,
});

const form = ref<PrincipalForm>(emptyForm());

// ── Open Dialog ─────────────────────────────────────────────────────
const openCreate = () => {
  form.value = emptyForm();
  dialogTitle.value = "Tambah Principal";
  dialog.value = true;
};

const openEdit = async (item: PrincipalRow) => {
  formLoading.value = true;
  dialog.value = true;
  try {
    const data = await principalFormApi.getDetailForm(
      encodeURIComponent(item.prc_kode)
    );
    form.value = {
      ...emptyForm(),
      ...data,
      isEdit: true,
      kode: data.kode || item.prc_kode,
      isDefault: Boolean(data.isDefault),
    };
    dialogTitle.value = "Ubah Principal";
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal memuat data principal.");
    dialog.value = false;
  } finally {
    formLoading.value = false;
  }
};

// ── Validasi & Save ──────────────────────────────────────────────────
const handleSave = async () => {
  if (!form.value.kode.trim()) {
    toast.warning("Kode principal harus diisi.");
    return;
  }
  if (!form.value.nama.trim()) {
    toast.warning("Nama principal harus diisi.");
    return;
  }

  isSaving.value = true;
  try {
    await principalFormApi.save(form.value);
    dialog.value = false;
    toast.success("Data principal berhasil disimpan.");
    fetchData();
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal menyimpan data principal.");
  } finally {
    isSaving.value = false;
  }
};
</script>

<template>
  <BaseBrowse
    title="Principal"
    :icon="IconTruck"
    :headers="headers"
    :items="items"
    :is-loading="isLoading"
    :selected="selected"
    @update:selected="selected = $event"
    item-value="prc_kode"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    search-placeholder="Cari principal..."
    :auto-summary="false"
    @refresh="fetchData"
    @add="openCreate"
    @edit="openEdit"
  >
    <template #item.prc_isdefault="{ item }">
      <span>{{ Number(item.prc_isdefault) === 1 || item.prc_isdefault === true ? "Ya" : "Tidak" }}</span>
    </template>
    <template #extra-actions>
      <v-btn size="small" class="tb-btn tb-btn-success" data-fkey="export" @click="handleExport()">
        <template #prepend><IconFileSpreadsheet :size="13" :stroke-width="1.8" /></template>
        <span class="tb-fkey">[F8]</span> Export
      </v-btn>
    </template>
  </BaseBrowse>

  <!-- ═══ MODAL ADD / EDIT ═══ -->
  <FormDialog
    v-model="dialog"
    :title="dialogTitle"
    :icon="IconTruck"
    :loading="formLoading"
    :saving="isSaving"
    @save="handleSave"
  >
    <div class="fd-row">
      <label class="fd-label">Kode Principal <span class="req">*</span></label>
      <input
        v-model="form.kode"
        class="fd-input"
        maxlength="10"
        :readonly="form.isEdit"
        :class="{ readonly: form.isEdit }"
        placeholder="Cth: 01, MKT..."
      />
    </div>
    <div class="fd-row">
      <label class="fd-label">Nama Principal <span class="req">*</span></label>
      <input
        v-model="form.nama"
        class="fd-input"
        maxlength="100"
        placeholder="Nama principal..."
      />
    </div>
    <div class="fd-row">
      <label class="fd-label">Prefix</label>
      <input
        v-model="form.prefix"
        class="fd-input"
        maxlength="3"
        placeholder="Prefix (opsional)..."
      />
    </div>
    <div class="fd-row">
      <label class="fd-label">Default</label>
      <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;">
        <input v-model="form.isDefault" type="checkbox" />
        Jadikan Principal default di penjualan
      </label>
    </div>
  </FormDialog>
</template>
