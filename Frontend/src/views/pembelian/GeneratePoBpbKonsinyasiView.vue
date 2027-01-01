<script setup lang="ts">
import { ref, watch } from "vue";
import { useRouter } from "vue-router";
import BaseBrowse from "@/components/BaseBrowse.vue";
import DsDatePicker from "@/components/DsDatePicker.vue";
import { useBrowse } from "@/composables/useBrowse";
import {
  generatePoBpbKonsinyasiApi,
  type GenerateKonsinyasiBrowseRow,
} from "@/api/pembelian/generatePoBpbKonsinyasiApi";
import { IconFileSpreadsheet } from "@tabler/icons-vue";

const router = useRouter();

const STORAGE_KEY = "pembelian_periode_gen_po_bpb_konsinyasi";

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

const browseStartDate = ref(saved?.startDate ?? getLocalDate(firstDay));
const browseEndDate = ref(saved?.endDate ?? getLocalDate(now));

const {
  items,
  isLoading,
  selected,
  canInsert,
  canEdit,
  isExporting,
  exportHeaderOnly,
  fetchData,
} = useBrowse<GenerateKonsinyasiBrowseRow>({
  fetchApi: () =>
    generatePoBpbKonsinyasiApi.getBrowse(browseStartDate.value, browseEndDate.value),
  exportTitle: "Generate PO & BPB Konsinyasi",
  columns: [
    { key: "po_nomor", title: "Nomor PO", width: 20 },
    { key: "po_tanggal", title: "Tgl PO", width: 12, align: "center" },
    { key: "bpb_nomor", title: "Nomor BPB", width: 20 },
    { key: "bpb_tanggal", title: "Tgl BPB", width: 12, align: "center" },
    { key: "inv_nomor", title: "Nomor Invoice", width: 20 },
    { key: "supplier", title: "Supplier", width: 28 },
    { key: "gudang", title: "Gudang", width: 20 },
    { key: "jml_fp", title: "Jml FP", width: 10, align: "right" },
    { key: "pajak", title: "Pajak", width: 10, align: "center" },
    { key: "ppn", title: "PPN", width: 14, numFmt: "#,##0" },
    { key: "total_po", title: "Total PO", width: 16, numFmt: "#,##0" },
    { key: "status_po", title: "Status PO", width: 12, align: "center" },
    { key: "memo", title: "Memo", width: 30 },
  ],
});

watch([browseStartDate, browseEndDate], ([s, e]) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ startDate: s, endDate: e }));
  } catch {
    /* ignore */
  }
});

const headers = [
  { title: "Nomor PO", key: "po_nomor", width: "155px" },
  { title: "Tgl PO", key: "po_tanggal", width: "100px", align: "center" },
  { title: "Nomor BPB", key: "bpb_nomor", width: "155px" },
  { title: "Tgl BPB", key: "bpb_tanggal", width: "100px", align: "center" },
  { title: "No. Invoice", key: "inv_nomor", width: "155px" },
  { title: "Supplier", key: "supplier", minWidth: "180px" },
  { title: "Gudang", key: "gudang", width: "150px" },
  { title: "Jml FP", key: "jml_fp", width: "75px", align: "right" },
  { title: "Pajak", key: "pajak", width: "80px", align: "center" },
  { title: "PPN", key: "ppn", width: "110px", align: "right" },
  { title: "Total PO", key: "total_po", width: "125px", align: "right" },
  { title: "Status", key: "status_po", width: "85px", align: "center" },
  { title: "Memo", key: "memo", minWidth: "170px" },
];

const fmtMoney = (v?: number | null) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(v || 0));

const fmtDate = (val?: string | null) => {
  if (!val) return "";
  const clean = String(val).slice(0, 10);
  const parts = clean.split("-");
  return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : clean;
};

const onAdd = () => {
  router.push({ name: "generatePoBpbKonsinyasiCreate" });
};

const onEdit = (row: GenerateKonsinyasiBrowseRow) => {
  if (!row?.po_nomor) return;
  router.push({
    name: "generatePoBpbKonsinyasiEdit",
    params: { nomor: encodeURIComponent(row.po_nomor) },
  });
};
</script>

<template>
  <BaseBrowse
    title="Generate PO & BPB Konsinyasi"
    :headers="headers"
    :items="items"
    :is-loading="isLoading"
    search-placeholder="Cari nomor PO, BPB, supplier..."
    item-value="po_nomor"
    v-model:selected="selected"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="false"
    :can-export="false"
    :show-refresh="true"
    @refresh="fetchData"
    @add="onAdd"
    @edit="onEdit"
  >
    <template #filter-left>
      <div class="filter-group">
        <span class="filter-lbl">Periode PO</span>
        <DsDatePicker v-model="browseStartDate" variant="toolbar" />
        <span class="filter-sep">s/d</span>
        <DsDatePicker v-model="browseEndDate" variant="toolbar" />
      </div>
    </template>

    <template #extra-actions>
      <v-btn
        size="small"
        class="tb-btn tb-btn-success"
        data-fkey="export"
        :loading="isExporting"
        @click="exportHeaderOnly('PO_BPB_Konsinyasi')"
      >
        <template #prepend><IconFileSpreadsheet :size="13" :stroke-width="1.8" /></template>
        <span class="tb-fkey">[F8]</span> Export
      </v-btn>
    </template>

    <template #item.po_nomor="{ value }"><span class="mono bold">{{ value }}</span></template>
    <template #item.po_tanggal="{ value }">{{ fmtDate(value) }}</template>
    <template #item.bpb_nomor="{ value }"><span class="mono">{{ value || "-" }}</span></template>
    <template #item.bpb_tanggal="{ value }">{{ fmtDate(value) }}</template>
    <template #item.ppn="{ value }"><span class="num-cell">{{ fmtMoney(value) }}</span></template>
    <template #item.total_po="{ value }"><span class="num-cell bold">{{ fmtMoney(value) }}</span></template>
    <template #item.status_po="{ value }">
      <span :class="value === 'Closed' ? 'badge-closed' : 'badge-open'">{{ value }}</span>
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
.num-cell {
  font-variant-numeric: tabular-nums;
}
.mono {
  font-family: monospace;
}
.bold {
  font-weight: 700;
}
.badge-closed {
  display: inline-block;
  background: #dcfce7;
  color: #15803d;
  padding: 1px 8px;
  font-size: 10px;
  font-weight: 700;
}
.badge-open {
  display: inline-block;
  background: #e0f2fe;
  color: #0369a1;
  padding: 1px 8px;
  font-size: 10px;
  font-weight: 700;
}
</style>
