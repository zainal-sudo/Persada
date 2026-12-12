<script setup lang="ts">
import { ref, watch } from "vue";
import BaseBrowse from "@/components/BaseBrowse.vue";
import DsDatePicker from "@/components/DsDatePicker.vue";
import { useBrowse } from "@/composables/useBrowse";
import {
  trackingFakturApi,
  type TrackingFakturRow,
} from "@/api/laporan/trackingFakturApi";
import { IconFileSpreadsheet } from "@tabler/icons-vue";

const STORAGE_KEY = "laporan_periode_tracking_faktur";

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
    /* ignore */
  }
  return null;
};

const now = new Date();
const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
const saved = getSavedPeriode();

const startDate = ref<string>(saved?.startDate ?? getLocalDate(firstDay));
const endDate = ref<string>(saved?.endDate ?? getLocalDate(now));
const filterPelunasan = ref<"" | "lunas" | "belum">("");
const filterSp = ref<"" | "1" | "0">("");
const filterFaktur = ref<"" | "1" | "0">("");
const filterFinance = ref<"" | "1" | "0">("");

const {
  items,
  isLoading,
  isExporting,
  exportHeaderOnly,
  fetchData,
} = useBrowse<TrackingFakturRow>({
  fetchApi: () =>
    trackingFakturApi.getBrowse({
      startDate: startDate.value,
      endDate: endDate.value,
      statusPelunasan: filterPelunasan.value,
      spKembali: filterSp.value,
      fakturKembali: filterFaktur.value,
      pengajuanFinance: filterFinance.value,
    }),
  exportTitle: "Laporan Tracking Faktur",
  columns: [
    { key: "no_faktur", title: "No Faktur", width: 20 },
    { key: "customer", title: "Customer", width: 30 },
    { key: "sales", title: "Sales", width: 20 },
    { key: "nilai_faktur", title: "Nilai Faktur", width: 18, numFmt: "#,##0" },
    { key: "status_pelunasan", title: "Status Pelunasan", width: 16, align: "center" },
    { key: "sp_kembali", title: "SP Kembali", width: 14, align: "center" },
    { key: "faktur_kembali", title: "Faktur Kembali", width: 15, align: "center" },
    { key: "diskon_off_persen", title: "Diskon Off (%)", width: 14, numFmt: "0.##" },
    { key: "pengajuan_finance", title: "Pengajuan ke Finance", width: 20, align: "center" },
  ],
});

watch([startDate, endDate], ([s, e]) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ startDate: s, endDate: e }));
  } catch {
    /* ignore */
  }
});

watch([startDate, endDate, filterPelunasan, filterSp, filterFaktur, filterFinance], () => {
  fetchData();
});

const headers = [
  { title: "No Faktur", key: "no_faktur", width: "160px" },
  { title: "Customer", key: "customer", minWidth: "200px" },
  { title: "Sales", key: "sales", width: "150px" },
  { title: "Nilai Faktur", key: "nilai_faktur", width: "135px", align: "right" },
  { title: "Status Pelunasan", key: "status_pelunasan", width: "130px", align: "center" },
  { title: "SP Kembali", key: "sp_kembali", width: "110px", align: "center" },
  { title: "Faktur Kembali", key: "faktur_kembali", width: "120px", align: "center" },
  { title: "Diskon Off (%)", key: "diskon_off_persen", width: "115px", align: "right" },
  { title: "Pengajuan ke Finance", key: "pengajuan_finance", width: "150px", align: "center" },
];

const fmtNumber = (val?: number | null) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Number(val || 0));

const fmtPercent = (val?: number | null) => {
  const n = Number(val || 0);
  return `${Number.isInteger(n) ? n : n.toFixed(2)}%`;
};
</script>

<template>
  <BaseBrowse
    title="Laporan Tracking Faktur"
    :headers="headers"
    :items="items"
    :is-loading="isLoading"
    search-placeholder="Cari no faktur, customer, sales..."
    item-value="no_faktur"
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

        <span class="filter-lbl ml-2">Pelunasan</span>
        <select v-model="filterPelunasan" class="filter-select">
          <option value="">Semua</option>
          <option value="lunas">Sudah Lunas</option>
          <option value="belum">Belum Lunas</option>
        </select>

        <span class="filter-lbl ml-2">SP Kembali</span>
        <select v-model="filterSp" class="filter-select">
          <option value="">Semua</option>
          <option value="1">Sudah</option>
          <option value="0">Belum</option>
        </select>

        <span class="filter-lbl ml-2">Faktur Kembali</span>
        <select v-model="filterFaktur" class="filter-select">
          <option value="">Semua</option>
          <option value="1">Sudah</option>
          <option value="0">Belum</option>
        </select>

        <span class="filter-lbl ml-2">Pengajuan Finance</span>
        <select v-model="filterFinance" class="filter-select">
          <option value="">Semua</option>
          <option value="1">Sudah</option>
          <option value="0">Belum</option>
        </select>
      </div>
    </template>

    <template #extra-actions>
      <v-btn
        size="small"
        class="tb-btn tb-btn-success"
        data-fkey="export"
        :loading="isExporting"
        @click="exportHeaderOnly('Laporan_Tracking_Faktur')"
      >
        <template #prepend><IconFileSpreadsheet :size="13" :stroke-width="1.8" /></template>
        <span class="tb-fkey">[F8]</span> Export
      </v-btn>
    </template>

    <template #item.no_faktur="{ value }">
      <span class="mono bold">{{ value }}</span>
    </template>

    <template #item.nilai_faktur="{ value }">
      <span class="num-cell">{{ fmtNumber(value) }}</span>
    </template>

    <template #item.status_pelunasan="{ value }">
      <span :class="value === 'Sudah Lunas' ? 'badge-sudah' : 'badge-belum-lunas'">
        {{ value }}
      </span>
    </template>

    <template #item.sp_kembali="{ value }">
      <span :class="value === 'Sudah' ? 'badge-sudah' : 'badge-belum'">
        {{ value }}
      </span>
    </template>

    <template #item.faktur_kembali="{ value }">
      <span :class="value === 'Sudah' ? 'badge-sudah' : 'badge-belum'">
        {{ value }}
      </span>
    </template>

    <template #item.diskon_off_persen="{ value }">
      <span class="num-cell">{{ fmtPercent(value) }}</span>
    </template>

    <template #item.pengajuan_finance="{ value }">
      <span :class="value === 'Sudah' ? 'badge-sudah' : 'badge-belum'">
        {{ value }}
      </span>
    </template>

    <template #summary-row="{ filteredItems }">
      <span class="summary-lbl">Jumlah Faktur</span>
      <span class="summary-val">{{ filteredItems.length }}</span>
      <span class="summary-lbl ml-4">Total Nilai</span>
      <span class="summary-val">
        {{ fmtNumber(filteredItems.reduce((s: number, r: any) => s + Number(r.nilai_faktur || 0), 0)) }}
      </span>
      <span class="summary-lbl ml-4">Sudah Lunas</span>
      <span class="summary-val">
        {{ filteredItems.filter((r: any) => r.status_pelunasan === "Sudah Lunas").length }} / {{ filteredItems.length }}
      </span>
      <span class="summary-lbl ml-4">Pengajuan Finance</span>
      <span class="summary-val">
        {{ filteredItems.filter((r: any) => r.pengajuan_finance === "Sudah").length }} / {{ filteredItems.length }}
      </span>
    </template>
  </BaseBrowse>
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

.badge-sudah {
  display: inline-block;
  background: #dcfce7;
  color: #15803d;
  padding: 1px 8px;
  font-size: 10px;
  font-weight: 700;
}
.badge-belum {
  display: inline-block;
  background: #fef3c7;
  color: #92400e;
  padding: 1px 8px;
  font-size: 10px;
  font-weight: 700;
}
.badge-belum-lunas {
  display: inline-block;
  background: #fee2e2;
  color: #b91c1c;
  padding: 1px 8px;
  font-size: 10px;
  font-weight: 700;
}
</style>
