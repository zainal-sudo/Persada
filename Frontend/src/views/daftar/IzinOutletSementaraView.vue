<script setup lang="ts">
import { ref, computed } from "vue";
import { useToast } from "vue-toastification";
import { isAuthExpiredError } from "@/api/axios";
import BaseBrowse from "@/components/BaseBrowse.vue";
import FormDialog from "@/components/FormDialog.vue";
import { useBrowse } from "@/composables/useBrowse";
import {
  izinOutletSementaraApi,
  type IzinOutletRow,
} from "@/api/daftar/izinOutletSementaraApi";
import { IconCheck, IconLockOpen } from "@tabler/icons-vue";

const toast = useToast();

const {
  items,
  isLoading,
  selected,
  canEdit,
  fetchData,
} = useBrowse<IzinOutletRow>({
  fetchApi: () => izinOutletSementaraApi.getBrowse(),
  immediate: true,
});

const headers = [
  { key: "Kode", title: "Kode", width: "110px" },
  { key: "Nama", title: "Nama Outlet", minWidth: "240px" },
  { key: "Kota", title: "Kota", width: "140px" },
  { key: "Masa_SIA", title: "Masa SIA/SIOP", width: "120px", align: "center" as const },
  { key: "Masa_SIPA", title: "Masa SIPA", width: "120px", align: "center" as const },
  { key: "Masa_Sementara", title: "Diizinkan Sampai", width: "135px", align: "center" as const },
  { key: "Alasan_Perpanjangan", title: "Alasan Perpanjangan", minWidth: "220px" },
];

const fmtDate = (val: string) => {
  if (!val) return "-";
  const m = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : val;
};

// ── Dialog "Izinkan Sementara" (menggunakan FormDialog standar ERP) ──
const showDialog = ref(false);
const isSaving = ref(false);
const masaSementara = ref("");
const alasan = ref("");

const selectedRows = computed<IzinOutletRow[]>(() => {
  if (!Array.isArray(selected.value)) return [];
  return selected.value
    .map((s: any) =>
      typeof s === "object" && s !== null
        ? s
        : items.value.find((it) => it.Kode === s)
    )
    .filter(Boolean) as IzinOutletRow[];
});

const openIzinkanDialog = () => {
  if (!selectedRows.value.length) {
    toast.warning("Pilih minimal satu outlet terlebih dahulu.");
    return;
  }
  const first = selectedRows.value[0];
  masaSementara.value = selectedRows.value.length === 1 ? (first.Masa_Sementara || "") : "";
  alasan.value = selectedRows.value.length === 1 ? (first.Alasan_Perpanjangan || "") : "";
  showDialog.value = true;
};

const submitIzinkan = async () => {
  if (!masaSementara.value) {
    toast.warning("Tanggal 'Diizinkan sampai' wajib diisi.");
    return;
  }
  if (!alasan.value.trim()) {
    toast.warning("Alasan perpanjangan wajib diisi.");
    return;
  }
  if (isSaving.value) return;

  isSaving.value = true;
  try {
    const res = await izinOutletSementaraApi.save({
      kodes: selectedRows.value.map((r) => r.Kode),
      masaSementara: masaSementara.value,
      alasan: alasan.value.trim(),
    });
    toast.success(res?.message || "Izin sementara berhasil disimpan.");
    showDialog.value = false;
    await fetchData();
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal menyimpan izin sementara.");
  } finally {
    isSaving.value = false;
  }
};
</script>

<template>
  <BaseBrowse
    title="Izin Outlet Sementara"
    :icon="IconLockOpen"
    :headers="headers"
    :items="items"
    :is-loading="isLoading"
    v-model:selected="selected"
    item-value="Kode"
    :show-select="true"
    :can-insert="false"
    :can-edit="false"
    :can-delete="false"
    :can-export="false"
    :auto-summary="false"
    search-placeholder="Cari outlet..."
    @refresh="fetchData"
  >
    <template #extra-actions>
      <v-btn
        size="small"
        class="tb-btn tb-btn-primary"
        :disabled="!canEdit"
        @click="openIzinkanDialog"
      >
        <template #prepend><IconCheck :size="13" :stroke-width="1.8" /></template>
        Izinkan sementara
      </v-btn>
    </template>

    <template #item.Masa_SIA="{ value }">{{ fmtDate(value) }}</template>
    <template #item.Masa_SIPA="{ value }">{{ fmtDate(value) }}</template>
    <template #item.Masa_Sementara="{ value }">
      <span v-if="value" class="izin-badge">{{ fmtDate(value) }}</span>
      <span v-else class="cell-muted">-</span>
    </template>
    <template #item.Alasan_Perpanjangan="{ value }">
      <span>{{ value || "-" }}</span>
    </template>
  </BaseBrowse>

  <!-- ═══ MODAL IZINKAN SEMENTARA ═══ -->
  <FormDialog
    v-model="showDialog"
    title="Izinkan sementara"
    :icon="IconLockOpen"
    :saving="isSaving"
    @save="submitIzinkan"
  >
    <p class="izin-info">
      Penjualan ke outlet berikut diizinkan walau perizinannya habis, sampai tanggal yang dipilih.
    </p>
    <ul class="izin-outlet-list">
      <li v-for="row in selectedRows" :key="row.Kode">
        {{ row.Nama }}
      </li>
    </ul>

    <div class="fd-row">
      <label class="fd-label">Diizinkan sampai <span class="req">*</span></label>
      <input
        v-model="masaSementara"
        type="date"
        class="fd-input"
      />
    </div>
    <div class="fd-row" style="align-items: flex-start;">
      <label class="fd-label" style="padding-top: 4px;">Alasan <span class="req">*</span></label>
      <textarea
        v-model="alasan"
        rows="3"
        maxlength="100"
        class="fd-input izin-textarea"
        placeholder="Contoh: perpanjangan SIPA sedang diproses Dinkes"
      />
    </div>
  </FormDialog>
</template>

<style scoped>
.izin-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 600;
  color: #166534;
  background: #dcfce7;
  border: 1px solid #bbf7d0;
}
.cell-muted {
  color: #9ca3af;
}
.izin-info {
  margin: 0 0 8px;
  font-size: 12px;
  color: #4b5563;
}
.izin-outlet-list {
  margin: 0 0 10px;
  padding: 6px 10px 6px 24px;
  max-height: 110px;
  overflow-y: auto;
  font-size: 12px;
  background: #f8fafc;
  border: 1px solid var(--ds-border, #a0aab8);
  color: #1f2937;
}
.izin-textarea {
  height: auto !important;
  min-height: 64px;
  padding: 6px 8px;
  resize: vertical;
}
.req {
  color: red;
}
</style>
