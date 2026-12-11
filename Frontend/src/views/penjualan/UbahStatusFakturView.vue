<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useRoute } from "vue-router";
import { useToast } from "vue-toastification";
import { isAuthExpiredError } from "@/api/axios";
import BaseBrowse from "@/components/BaseBrowse.vue";
import DsDatePicker from "@/components/DsDatePicker.vue";
import { useBrowse } from "@/composables/useBrowse";
import { useEscClose } from "@/composables/useEscClose";
import { usePermissionStore } from "@/stores/permissionStore";
import {
  ubahStatusFakturApi,
  type FlagStatus,
  type UbahStatusFakturItemPayload,
  type UbahStatusFakturRow,
} from "@/api/penjualan/ubahStatusFakturApi";
import {
  IconCheck,
  IconDeviceFloppy,
  IconFileSpreadsheet,
  IconX,
} from "@tabler/icons-vue";

const route = useRoute();
const toast = useToast();
const permissionStore = usePermissionStore();

const STORAGE_KEY = "finance_periode_ubah_status_faktur";

const getLocalDate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};

const getSavedPeriode = () => {
  try {
    const s = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    if (s?.startDate && s?.endDate) return s;
  } catch {
    /* sessionStorage tidak tersedia */
  }
  return null;
};

const now = new Date();
const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
const saved = getSavedPeriode();

const startDate = ref<string>(saved?.startDate ?? getLocalDate(firstDay));
const endDate = ref<string>(saved?.endDate ?? getLocalDate(now));
const filterSp = ref<"" | "0" | "1">("");
const filterFaktur = ref<"" | "0" | "1">("");

type DraftEntry = {
  fp_sp_kembali: FlagStatus;
  fp_faktur_kembali: FlagStatus;
};

const draftMap = ref<Record<string, DraftEntry>>({});
const checkedNos = ref<Set<string>>(new Set());
const selected = ref<UbahStatusFakturRow[]>([]);
const isSaving = ref(false);

const {
  items,
  isLoading,
  canEdit: browseCanEdit,
  isExporting,
  exportHeaderOnly,
  fetchData: rawFetchData,
} = useBrowse<UbahStatusFakturRow>({
  fetchApi: () =>
    ubahStatusFakturApi.getList({
      startDate: startDate.value,
      endDate: endDate.value,
      spKembali: filterSp.value,
      fakturKembali: filterFaktur.value,
    }),
  exportTitle: "Ubah Status Faktur",
  columns: [
    { key: "Nomor", title: "Nomor Faktur", width: 20 },
    { key: "Tanggal", title: "Tanggal", width: 12, align: "center" },
    { key: "JthTempo", title: "Jth Tempo", width: 12, align: "center" },
    { key: "Customer", title: "Customer", width: 28 },
    { key: "Salesman", title: "Salesman", width: 18 },
    { key: "Total", title: "Total", width: 16, numFmt: "#,##0" },
    { key: "Status_Bayar", title: "Status Bayar", width: 13, align: "center" },
    { key: "fp_sp_kembali", title: "SP Kembali (1=Sudah,0=Belum)", width: 14, align: "center" },
    { key: "fp_faktur_kembali", title: "Faktur Kembali (1=Sudah,0=Belum)", width: 16, align: "center" },
  ],
});

const canEdit = computed(
  () =>
    browseCanEdit.value ||
    permissionStore.canByRoute(route.path, "edit")
);

const fetchData = async () => {
  await rawFetchData();
  draftMap.value = {};
  const validNos = new Set(items.value.map((r) => r.Nomor));
  const nextChecked = new Set<string>();
  for (const no of checkedNos.value) {
    if (validNos.has(no)) nextChecked.add(no);
  }
  checkedNos.value = nextChecked;
};

watch([startDate, endDate], ([s, e]) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ startDate: s, endDate: e }));
  } catch {
    /* ignore */
  }
});

watch([startDate, endDate, filterSp, filterFaktur], () => {
  fetchData();
});

const headers = [
  { title: "Pilih", key: "_checked", width: "52px", sortable: false, align: "center" },
  { title: "Nomor Faktur", key: "Nomor", width: "160px" },
  { title: "Tanggal", key: "Tanggal", width: "102px", align: "center" },
  { title: "Jth Tempo", key: "JthTempo", width: "102px", align: "center" },
  { title: "Customer", key: "Customer", minWidth: "200px" },
  { title: "Salesman", key: "Salesman", width: "145px" },
  { title: "Total", key: "Total", width: "130px", align: "right" },
  { title: "Bayar", key: "Status_Bayar", width: "86px", align: "center" },
  { title: "SP Kembali", key: "fp_sp_kembali", width: "152px", align: "center" },
  { title: "Faktur Kembali", key: "fp_faktur_kembali", width: "152px", align: "center" },
];

const fmtDate = (val?: string | null) => {
  if (!val) return "";
  const clean = String(val).slice(0, 10);
  const parts = clean.split("-");
  if (parts.length !== 3) return clean;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
};

const fmtNumber = (val?: number | null) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Number(val || 0));

const toFlag = (v: unknown): FlagStatus => (Number(v) === 1 ? 1 : 0);

const getVal = (row: UbahStatusFakturRow, field: keyof DraftEntry): FlagStatus => {
  const draft = draftMap.value[row.Nomor];
  if (draft) return draft[field];
  return toFlag(row[field]);
};

const isFieldDirty = (row: UbahStatusFakturRow, field: keyof DraftEntry): boolean => {
  const draft = draftMap.value[row.Nomor];
  if (!draft) return false;
  return draft[field] !== toFlag(row[field]);
};

const isRowDirty = (row: UbahStatusFakturRow): boolean => Boolean(draftMap.value[row.Nomor]);

const setDraftVal = (
  row: UbahStatusFakturRow,
  field: keyof DraftEntry,
  nextVal: FlagStatus
) => {
  if (!canEdit.value || isSaving.value) return;
  const origSp = toFlag(row.fp_sp_kembali);
  const origFaktur = toFlag(row.fp_faktur_kembali);
  const current = draftMap.value[row.Nomor] ?? {
    fp_sp_kembali: origSp,
    fp_faktur_kembali: origFaktur,
  };
  const updated: DraftEntry = {
    ...current,
    [field]: nextVal,
  };

  if (updated.fp_sp_kembali === origSp && updated.fp_faktur_kembali === origFaktur) {
    const nextMap = { ...draftMap.value };
    delete nextMap[row.Nomor];
    draftMap.value = nextMap;
  } else {
    draftMap.value = {
      ...draftMap.value,
      [row.Nomor]: updated,
    };
  }
};

const dirtyItems = computed<UbahStatusFakturItemPayload[]>(() =>
  Object.entries(draftMap.value).map(([nomor, vals]) => ({
    nomor,
    fp_sp_kembali: vals.fp_sp_kembali,
    fp_faktur_kembali: vals.fp_faktur_kembali,
  }))
);

const resetDrafts = () => {
  draftMap.value = {};
};

const saveDraftChanges = async () => {
  if (!canEdit.value) {
    toast.error("Anda tidak memiliki hak akses untuk mengubah status faktur.");
    return;
  }
  if (!dirtyItems.value.length) return;

  isSaving.value = true;
  try {
    const res = await ubahStatusFakturApi.updateStatus(dirtyItems.value);
    toast.success(`${res.updatedCount} faktur berhasil diperbarui.`);
    await fetchData();
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal menyimpan perubahan status faktur.");
  } finally {
    isSaving.value = false;
  }
};

// ── Selection & Modal Set Status ──────────────────────────────────────
const toggleCheck = (nomor: string) => {
  const next = new Set(checkedNos.value);
  if (next.has(nomor)) next.delete(nomor);
  else next.add(nomor);
  checkedNos.value = next;
};

const allChecked = computed(
  () => items.value.length > 0 && items.value.every((r) => checkedNos.value.has(r.Nomor))
);

const toggleCheckAll = () => {
  if (allChecked.value) {
    checkedNos.value = new Set();
  } else {
    checkedNos.value = new Set(items.value.map((r) => r.Nomor));
  }
};

const showStatusDialog = ref(false);
const dialogMode = ref<"batch" | "single">("batch");
const singleTargetNomor = ref<string>("");
const modalSp = ref<"" | "0" | "1">("");
const modalFaktur = ref<"" | "0" | "1">("");

const openBatchDialog = () => {
  if (!checkedNos.value.size || !canEdit.value) return;
  dialogMode.value = "batch";
  singleTargetNomor.value = "";
  modalSp.value = "";
  modalFaktur.value = "";
  showStatusDialog.value = true;
};

const openSingleDialog = (row: UbahStatusFakturRow) => {
  if (!row || !canEdit.value) return;
  dialogMode.value = "single";
  singleTargetNomor.value = row.Nomor;
  modalSp.value = String(getVal(row, "fp_sp_kembali")) as "0" | "1";
  modalFaktur.value = String(getVal(row, "fp_faktur_kembali")) as "0" | "1";
  showStatusDialog.value = true;
};

const saveModalStatus = async () => {
  if (!canEdit.value) return;
  if (modalSp.value === "" && modalFaktur.value === "") {
    toast.warning("Pilih minimal satu status (SP Kembali atau Faktur Kembali) untuk diubah.");
    return;
  }

  const targets =
    dialogMode.value === "single"
      ? [singleTargetNomor.value]
      : Array.from(checkedNos.value);

  if (!targets.length) return;

  const payload: UbahStatusFakturItemPayload[] = targets.map((nomor) => {
    const item: UbahStatusFakturItemPayload = { nomor };
    if (modalSp.value !== "") item.fp_sp_kembali = Number(modalSp.value) as FlagStatus;
    if (modalFaktur.value !== "") item.fp_faktur_kembali = Number(modalFaktur.value) as FlagStatus;
    return item;
  });

  isSaving.value = true;
  try {
    const res = await ubahStatusFakturApi.updateStatus(payload);
    toast.success(`${res.updatedCount} faktur berhasil diperbarui.`);
    showStatusDialog.value = false;
    checkedNos.value = new Set();
    await fetchData();
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal menyimpan status faktur.");
  } finally {
    isSaving.value = false;
  }
};

useEscClose(showStatusDialog, () => {
  if (!isSaving.value) showStatusDialog.value = false;
});

const rowPropsFn = (data: any) => {
  const row: UbahStatusFakturRow = data?.item?.raw || data?.item || data;
  if (!row) return {};
  return {
    class: isRowDirty(row) ? "row-dirty" : "",
  };
};

const contextMenuItems = computed(() => [
  {
    label: "Ubah Status Faktur...",
    icon: "edit_note",
    disabled: !canEdit.value,
    action: (item: UbahStatusFakturRow) => openSingleDialog(item),
  },
]);

const countSpSudah = (list: UbahStatusFakturRow[]) =>
  list.filter((r) => getVal(r, "fp_sp_kembali") === 1).length;

const countFakturSudah = (list: UbahStatusFakturRow[]) =>
  list.filter((r) => getVal(r, "fp_faktur_kembali") === 1).length;
</script>

<template>
  <BaseBrowse
    title="Ubah Status Faktur"
    :headers="headers"
    :items="items"
    :is-loading="isLoading"
    search-placeholder="Cari nomor faktur, customer, salesman..."
    item-value="Nomor"
    v-model:selected="selected"
    :row-props-fn="rowPropsFn"
    :context-menu-items="contextMenuItems"
    :can-insert="false"
    :can-edit="false"
    :can-delete="false"
    :can-export="false"
    :show-refresh="true"
    @refresh="fetchData"
  >
    <template #filter-left>
      <div class="filter-group">
        <span class="filter-lbl">Periode</span>
        <DsDatePicker v-model="startDate" variant="toolbar" />
        <span class="filter-sep">s/d</span>
        <DsDatePicker v-model="endDate" variant="toolbar" />

        <span class="filter-lbl ml-2">SP Kembali</span>
        <select v-model="filterSp" class="filter-select">
          <option value="">Semua</option>
          <option value="1">Sudah (1)</option>
          <option value="0">Belum (0)</option>
        </select>

        <span class="filter-lbl ml-2">Faktur Kembali</span>
        <select v-model="filterFaktur" class="filter-select">
          <option value="">Semua</option>
          <option value="1">Sudah (1)</option>
          <option value="0">Belum (0)</option>
        </select>
      </div>
    </template>

    <template #extra-actions>
      <v-btn
        size="small"
        class="tb-btn tb-btn-neutral"
        :disabled="!items.length || isSaving"
        @click="toggleCheckAll"
      >
        {{ allChecked ? "Bersihkan Pilih" : "Pilih Semua" }}
      </v-btn>

      <v-btn
        size="small"
        class="tb-btn tb-btn-edit"
        :disabled="!checkedNos.size || !canEdit || isSaving"
        @click="openBatchDialog"
      >
        <template #prepend><IconCheck :size="13" :stroke-width="2" /></template>
        Set Terpilih ({{ checkedNos.size }})
      </v-btn>

      <v-btn
        size="small"
        class="tb-btn tb-btn-primary"
        :loading="isSaving"
        :disabled="!dirtyItems.length || !canEdit"
        @click="saveDraftChanges"
      >
        <template #prepend><IconDeviceFloppy :size="13" :stroke-width="1.9" /></template>
        Simpan ({{ dirtyItems.length }})
      </v-btn>

      <v-btn
        v-if="dirtyItems.length > 0"
        size="small"
        class="tb-btn tb-btn-neutral"
        :disabled="isSaving"
        @click="resetDrafts"
      >
        <template #prepend><IconX :size="13" :stroke-width="1.9" /></template>
        Batal Ubah
      </v-btn>

      <v-btn
        size="small"
        class="tb-btn tb-btn-success"
        data-fkey="export"
        :loading="isExporting"
        @click="exportHeaderOnly('Ubah_Status_Faktur')"
      >
        <template #prepend><IconFileSpreadsheet :size="13" :stroke-width="1.8" /></template>
        <span class="tb-fkey">[F8]</span> Export
      </v-btn>
    </template>

    <template #item._checked="{ item }">
      <div class="chk-wrap" @click.stop>
        <input
          type="checkbox"
          class="row-chk"
          :checked="checkedNos.has(item.Nomor)"
          @change="toggleCheck(item.Nomor)"
        />
      </div>
    </template>

    <template #item.Nomor="{ value }">
      <span class="mono bold">{{ value }}</span>
    </template>

    <template #item.Tanggal="{ value }">{{ fmtDate(value) }}</template>
    <template #item.JthTempo="{ value }">{{ fmtDate(value) }}</template>
    <template #item.Total="{ value }">
      <span class="num-cell">{{ fmtNumber(value) }}</span>
    </template>

    <template #item.Status_Bayar="{ value }">
      <span :class="value === 'Sudah' ? 'badge-sudah' : 'badge-belum'">{{ value }}</span>
    </template>

    <template #item.fp_sp_kembali="{ item }">
      <div
        class="status-seg"
        :class="{ 'status-seg-dirty': isFieldDirty(item, 'fp_sp_kembali') }"
        @click.stop
      >
        <button
          type="button"
          class="seg-btn"
          :class="{ 'seg-active-belum': getVal(item, 'fp_sp_kembali') === 0 }"
          :disabled="!canEdit || isSaving"
          @click="setDraftVal(item, 'fp_sp_kembali', 0)"
        >
          Belum
        </button>
        <button
          type="button"
          class="seg-btn"
          :class="{ 'seg-active-sudah': getVal(item, 'fp_sp_kembali') === 1 }"
          :disabled="!canEdit || isSaving"
          @click="setDraftVal(item, 'fp_sp_kembali', 1)"
        >
          Sudah
        </button>
      </div>
    </template>

    <template #item.fp_faktur_kembali="{ item }">
      <div
        class="status-seg"
        :class="{ 'status-seg-dirty': isFieldDirty(item, 'fp_faktur_kembali') }"
        @click.stop
      >
        <button
          type="button"
          class="seg-btn"
          :class="{ 'seg-active-belum': getVal(item, 'fp_faktur_kembali') === 0 }"
          :disabled="!canEdit || isSaving"
          @click="setDraftVal(item, 'fp_faktur_kembali', 0)"
        >
          Belum
        </button>
        <button
          type="button"
          class="seg-btn"
          :class="{ 'seg-active-sudah': getVal(item, 'fp_faktur_kembali') === 1 }"
          :disabled="!canEdit || isSaving"
          @click="setDraftVal(item, 'fp_faktur_kembali', 1)"
        >
          Sudah
        </button>
      </div>
    </template>

    <template #summary-row="{ filteredItems }">
      <span class="summary-lbl">Jumlah Faktur</span>
      <span class="summary-val">{{ filteredItems.length }}</span>
      <span class="summary-lbl ml-4">SP Kembali (Sudah)</span>
      <span class="summary-val">{{ countSpSudah(filteredItems) }} / {{ filteredItems.length }}</span>
      <span class="summary-lbl ml-4">Faktur Kembali (Sudah)</span>
      <span class="summary-val">{{ countFakturSudah(filteredItems) }} / {{ filteredItems.length }}</span>
    </template>
  </BaseBrowse>

  <!-- Modal Set Status Faktur (Single / Batch Terpilih) -->
  <v-dialog v-model="showStatusDialog" max-width="440" persistent>
    <v-card rounded="false">
      <v-card-title
        class="d-flex align-center pa-3"
        style="font-size: 13px; font-weight: 700; border-top: 3px solid var(--ds-primary, #0284c7);"
      >
        {{
          dialogMode === "single"
            ? `Ubah Status Faktur: ${singleTargetNomor}`
            : `Set Status ${checkedNos.size} Faktur Terpilih`
        }}
      </v-card-title>
      <v-card-text class="pa-3 pt-2">
        <div class="dlg-field">
          <label class="dlg-lbl">SP Kembali (Surat Penawaran Kembali)</label>
          <select v-model="modalSp" class="dlg-select">
            <option v-if="dialogMode === 'batch'" value="">— Tidak diubah —</option>
            <option value="1">Sudah (1)</option>
            <option value="0">Belum (0)</option>
          </select>
        </div>

        <div class="dlg-field">
          <label class="dlg-lbl">Faktur Kembali</label>
          <select v-model="modalFaktur" class="dlg-select">
            <option v-if="dialogMode === 'batch'" value="">— Tidak diubah —</option>
            <option value="1">Sudah (1)</option>
            <option value="0">Belum (0)</option>
          </select>
        </div>
      </v-card-text>
      <v-card-actions class="pa-2" style="border-top: 1px solid var(--ds-border, #A0AAB8);">
        <v-spacer />
        <v-btn variant="text" size="small" :disabled="isSaving" @click="showStatusDialog = false">
          Batal
        </v-btn>
        <v-btn color="primary" variant="flat" size="small" :loading="isSaving" @click="saveModalStatus">
          Simpan
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.filter-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.filter-lbl {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
  white-space: nowrap;
}
.filter-sep {
  font-size: 12px;
  color: #9ca3af;
  white-space: nowrap;
}
.filter-select {
  height: 28px;
  border: 1px solid var(--ds-border, #a0aab8);
  background: #ffffff;
  padding: 0 6px;
  font-size: 12px;
  color: #1f2937;
  outline: none;
}
.filter-select:focus {
  border-color: var(--ds-primary, #0284c7);
}
.ml-2 {
  margin-left: 8px;
}
.ml-4 {
  margin-left: 16px;
}
.mono {
  font-family: monospace;
}
.bold {
  font-weight: 700;
}
.num-cell {
  font-variant-numeric: tabular-nums;
}

.chk-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
}
.row-chk {
  width: 14px;
  height: 14px;
  cursor: pointer;
}

.status-seg {
  display: inline-flex;
  border: 1px solid var(--ds-border, #a0aab8);
  background: #ffffff;
  overflow: hidden;
}
.status-seg-dirty {
  outline: 2px solid var(--ds-primary, #0284c7);
  outline-offset: 1px;
}
.seg-btn {
  border: none;
  background: transparent;
  padding: 2px 9px;
  font-size: 11px;
  font-weight: 600;
  color: #6b7280;
  cursor: pointer;
  line-height: 1.3;
  transition: background-color 0.12s, color 0.12s;
}
.seg-btn + .seg-btn {
  border-left: 1px solid var(--ds-border-light, #c4cad3);
}
.seg-btn:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}
.seg-btn:not(:disabled):hover {
  background: #f3f4f6;
}
.seg-active-belum {
  background: #fef3c7 !important;
  color: #92400e !important;
}
.seg-active-sudah {
  background: #dcfce7 !important;
  color: #15803d !important;
}

.badge-sudah {
  background: #dcfce7;
  color: #15803d;
  padding: 1px 8px;
  font-size: 10px;
  font-weight: 700;
}
.badge-belum {
  background: #f1f5f9;
  color: #475569;
  padding: 1px 8px;
  font-size: 10px;
  font-weight: 700;
}

:deep(.row-dirty td) {
  background-color: #fffbeb !important;
}

.dlg-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 12px;
}
.dlg-lbl {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
}
.dlg-select {
  height: 32px;
  border: 1px solid var(--ds-border, #a0aab8);
  background: #ffffff;
  padding: 0 8px;
  font-size: 12px;
  outline: none;
}
.dlg-select:focus {
  border-color: var(--ds-primary, #0284c7);
}
</style>
