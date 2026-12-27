<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { useToast } from "vue-toastification";
import { isAuthExpiredError } from "@/api/axios";
import BaseBrowse from "@/components/BaseBrowse.vue";
import MsIcon from "@/components/MsIcon.vue";
import {
  pencapaianFormasiApi,
  type PencapaianFormasiRow,
  type PencapaianFormasiSummary,
} from "@/api/laporan/pencapaianFormasiApi";
import { exportStyledHeader, type ExportColumn } from "@/utils/styledExport";
import { IconStack2, IconFileSpreadsheet } from "@tabler/icons-vue";

interface TreeMeta {
  depth: number;
  hasChildren: boolean;
  isExpanded: boolean;
  childCount: number;
}

const toast = useToast();

const STORAGE_KEY = "laporan_periode_pencapaianFormasi";
const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
const now = new Date();
const tahunOptions = Array.from(
  { length: 6 },
  (_, i) => now.getFullYear() - 4 + i,
);

const getSaved = () => {
  try {
    const s = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    if (s?.bulan && s?.tahun) return s;
  } catch {}
  return null;
};
const saved = getSaved();

const tahun = ref<number>(saved?.tahun ?? now.getFullYear());
const bulan = ref<number>(saved?.bulan ?? now.getMonth() + 1);
const ready = ref(false);

watch([bulan, tahun], ([b, t]) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ bulan: b, tahun: t }));
  } catch {}
  if (ready.value) loadData();
});

const filterValues = computed(() => ({ bulan: bulan.value, tahun: tahun.value }));

// ── Data ──────────────────────────────────────────────────────────────
const items = ref<PencapaianFormasiRow[]>([]);
const summary = ref<PencapaianFormasiSummary>({
  totalTarget: 0,
  totalRealisasiFormasi: 0,
  unmappedRealisasi: 0,
  totalRealisasiAll: 0,
  selisihFormasi: 0,
  pencapaianFormasi: 0,
  pencapaianAll: 0,
});
const isLoading = ref(false);

const loadData = async () => {
  isLoading.value = true;
  try {
    const res = await pencapaianFormasiApi.getBrowse({
      bulan: bulan.value,
      tahun: tahun.value,
    });
    items.value = res.items || [];
    summary.value = res.summary || {
      totalTarget: 0,
      totalRealisasiFormasi: 0,
      unmappedRealisasi: 0,
      totalRealisasiAll: 0,
      selisihFormasi: 0,
      pencapaianFormasi: 0,
      pencapaianAll: 0,
    };
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message ?? "Gagal memuat data.");
  } finally {
    isLoading.value = false;
  }
};

onMounted(async () => {
  if (!saved) {
    try {
      const def = await pencapaianFormasiApi.getDefaultPeriod();
      if (def?.bulan && def?.tahun) {
        bulan.value = def.bulan;
        tahun.value = def.tahun;
      }
    } catch {
      // fallback ke bulan & tahun saat ini
    }
  }
  ready.value = true;
  await loadData();
});

// ── Headers (hierarki formasi — non-sortable agar urutan tree terjaga) ──
const headers = [
  { key: "nama", title: "Nama Formasi", minWidth: "260px", sortable: false },
  { key: "divisi", title: "Principal", width: "95px", sortable: false },
  { key: "type", title: "Type", width: "70px", sortable: false },
  { key: "salesman", title: "Salesman", minWidth: "160px", sortable: false },
  {
    key: "jumlahArea",
    title: "Jml Area",
    width: "80px",
    align: "center" as const,
    sortable: false,
  },
  {
    key: "target",
    title: "Target",
    width: "140px",
    align: "end" as const,
    sortable: false,
  },
  {
    key: "realisasi",
    title: "Realisasi (Excl. PPN)",
    width: "160px",
    align: "end" as const,
    sortable: false,
  },
  {
    key: "selisih",
    title: "Selisih",
    width: "140px",
    align: "end" as const,
    sortable: false,
  },
  {
    key: "pencapaian",
    title: "Pencapaian (%)",
    width: "120px",
    align: "end" as const,
    sortable: false,
  },
];

// ── Tree Builder (relasi tf_parent_id, paritas FormasiView.vue) ───────
const collapsedIds = ref<Set<number>>(new Set());

const treeData = computed(() => {
  const rows = items.value ?? [];
  const nodeMap = new Map<number, PencapaianFormasiRow>();
  const childrenMap = new Map<number, PencapaianFormasiRow[]>();

  for (const r of rows) {
    nodeMap.set(r.id, r);
  }

  const roots: PencapaianFormasiRow[] = [];
  for (const r of rows) {
    const pid = r.parentId;
    if (pid && pid !== r.id && nodeMap.has(pid)) {
      if (!childrenMap.has(pid)) childrenMap.set(pid, []);
      childrenMap.get(pid)!.push(r);
    } else {
      roots.push(r);
    }
  }

  // Taruh induk yang memiliki anak terlebih dahulu pada level yang sama
  roots.sort((a, b) => {
    const aHas = (childrenMap.get(a.id)?.length || 0) > 0 ? 0 : 1;
    const bHas = (childrenMap.get(b.id)?.length || 0) > 0 ? 0 : 1;
    return aHas - bHas;
  });

  const flat: PencapaianFormasiRow[] = [];
  const fullFlat: PencapaianFormasiRow[] = [];
  const metaMap = new Map<number, TreeMeta>();
  const visited = new Set<number>();

  const walk = (node: PencapaianFormasiRow, depth: number, visible: boolean) => {
    if (visited.has(node.id)) return;
    visited.add(node.id);

    const children = childrenMap.get(node.id) ?? [];
    const hasChildren = children.length > 0;
    const isExpanded = !collapsedIds.value.has(node.id);

    metaMap.set(node.id, {
      depth,
      hasChildren,
      isExpanded,
      childCount: children.length,
    });
    fullFlat.push(node);
    if (visible) flat.push(node);

    for (const ch of children) {
      walk(ch, depth + 1, visible && isExpanded);
    }
  };

  for (const root of roots) {
    walk(root, 0, true);
  }

  return { flat, fullFlat, metaMap, parentIds: Array.from(childrenMap.keys()) };
});

const treeItems = computed(() => treeData.value.flat);
const getMeta = (id: number): TreeMeta =>
  treeData.value.metaMap.get(id) ?? {
    depth: 0,
    hasChildren: false,
    isExpanded: true,
    childCount: 0,
  };

const toggleExpand = (id: number) => {
  const next = new Set(collapsedIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  collapsedIds.value = next;
};

const expandAll = () => {
  collapsedIds.value = new Set();
};

const collapseAll = () => {
  collapsedIds.value = new Set(treeData.value.parentIds);
};

const rowPropsFn = (data: any) => {
  const row = data?.item?.raw ?? data?.item ?? data;
  const meta = getMeta(row?.id);
  if (meta.hasChildren) {
    return { style: "background: #f8fafc; font-weight: 600;" };
  }
  return {};
};

// ── Formatting & Warna ────────────────────────────────────────────────
const fmt = (v: number) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(v || 0);
const fmtPct = (v: number) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v || 0);

const pctClass = (v: number, target: number) => {
  if (target <= 0) return "c-muted";
  if (v < 70) return "c-red";
  if (v < 100) return "c-purple";
  return "c-green";
};

// ── Footer Total (dari root formasi, agar tidak double count) ─────────
const footerValues = computed<Record<string, string>>(() => ({
  target: fmt(summary.value.totalTarget),
  realisasi: fmt(summary.value.totalRealisasiFormasi),
  selisih: fmt(summary.value.selisihFormasi),
  pencapaian: `${fmtPct(summary.value.pencapaianFormasi)}%`,
}));

// ── Export Excel ──────────────────────────────────────────────────────
const isExporting = ref(false);
const doExport = () => {
  const rows = treeData.value.fullFlat;
  if (!rows.length) {
    toast.info("Tidak ada data untuk diexport.");
    return;
  }
  isExporting.value = true;
  try {
    const columns: ExportColumn[] = [
      { key: "namaDisplay", title: "Nama Formasi", width: 28 },
      { key: "divisi", title: "Principal", width: 12 },
      { key: "type", title: "Type", width: 10, align: "center" },
      { key: "salesman", title: "Salesman", width: 24 },
      { key: "jumlahArea", title: "Jml Area", width: 10, numFmt: "#,##0" },
      { key: "target", title: "Target", width: 18, numFmt: "#,##0" },
      { key: "realisasi", title: "Realisasi (Excl. PPN)", width: 20, numFmt: "#,##0" },
      { key: "selisih", title: "Selisih", width: 18, numFmt: "#,##0" },
      { key: "pencapaian", title: "Pencapaian (%)", width: 15, numFmt: "0.00" },
    ];

    const exportItems = rows.map((r) => {
      const d = getMeta(r.id).depth;
      const prefix = d > 0 ? `${"  ".repeat(d)}└ ` : "";
      return {
        ...r,
        namaDisplay: `${prefix}${r.nama}`,
        pencapaian: Number((r.pencapaian || 0).toFixed(2)),
      };
    });

    exportStyledHeader({
      title: "Laporan Pencapaian Penjualan Formasi (Exclude PPN)",
      subtitle: `Periode ${MONTHS[bulan.value - 1]} ${tahun.value}`,
      columns,
      items: exportItems as unknown as Record<string, any>[],
      fileName: `PencapaianFormasi_${tahun.value}-${String(bulan.value).padStart(2, "0")}.xlsx`,
    });
  } finally {
    isExporting.value = false;
  }
};
</script>

<template>
  <BaseBrowse
    title="Laporan Pencapaian Penjualan Formasi"
    :icon="IconStack2"
    :headers="headers"
    :items="treeItems"
    :is-loading="isLoading"
    :fixed-layout="false"
    item-value="id"
    :filter-values="filterValues"
    :auto-refresh="false"
    :show-pagination="false"
    :row-props-fn="rowPropsFn"
    :footer-values="footerValues"
    footer-label="TOTAL FORMASI"
    search-placeholder="Cari formasi / salesman..."
    @refresh="loadData"
  >
    <template #filter-left>
      <div class="filter-group">
        <span class="filter-lbl">Periode</span>
        <select v-model="bulan" class="sel-inp">
          <option v-for="(m, i) in MONTHS" :key="i" :value="i + 1">
            {{ m }}
          </option>
        </select>
        <select v-model="tahun" class="sel-inp">
          <option v-for="t in tahunOptions" :key="t" :value="t">
            {{ t }}
          </option>
        </select>
      </div>
    </template>

    <template #extra-actions>
      <v-btn size="small" class="tb-btn tb-btn-neutral" @click="expandAll">
        Buka Semua
      </v-btn>
      <v-btn size="small" class="tb-btn tb-btn-neutral" @click="collapseAll">
        Tutup Semua
      </v-btn>
      <v-btn
        size="small"
        class="tb-btn tb-btn-success"
        data-fkey="export"
        :loading="isExporting"
        @click="doExport"
      >
        <template #prepend>
          <IconFileSpreadsheet :size="13" :stroke-width="1.8" />
        </template>
        <span class="tb-fkey">[F8]</span> Export
      </v-btn>
    </template>

    <template #item.nama="{ item }">
      <div
        class="tree-cell"
        :style="{ paddingLeft: `${getMeta(item.id).depth * 18}px` }"
      >
        <span v-if="getMeta(item.id).depth > 0" class="tree-branch">└</span>
        <button
          v-if="getMeta(item.id).hasChildren"
          type="button"
          class="tree-toggle"
          :title="
            getMeta(item.id).isExpanded
              ? 'Tutup anak formasi'
              : 'Buka anak formasi'
          "
          @click.stop="toggleExpand(item.id)"
        >
          <MsIcon
            :name="
              getMeta(item.id).isExpanded ? 'expand_more' : 'chevron_right'
            "
            :size="15"
          />
        </button>
        <span v-else class="tree-leaf-spacer" />
        <span
          :class="['tree-name', { 'tree-parent': getMeta(item.id).hasChildren }]"
        >
          {{ item.nama }}
        </span>
        <span v-if="getMeta(item.id).hasChildren" class="tree-badge">
          {{ getMeta(item.id).childCount }}
        </span>
      </div>
    </template>

    <template #item.jumlahArea="{ value }">
      <span>{{ value || "" }}</span>
    </template>

    <template #item.target="{ value }">
      <span class="num-cell">{{ fmt(value) }}</span>
    </template>

    <template #item.realisasi="{ value }">
      <span class="num-cell">{{ fmt(value) }}</span>
    </template>

    <template #item.selisih="{ value }">
      <span
        class="num-cell"
        :class="value >= 0 ? 'c-green' : 'c-red'"
      >
        {{ fmt(value) }}
      </span>
    </template>

    <template #item.pencapaian="{ item, value }">
      <span class="num-cell pct-val" :class="pctClass(value, item.target)">
        {{ fmtPct(value) }}%
      </span>
    </template>

    <template #summary-row>
      <span class="summary-lbl">Target</span>
      <span class="summary-val">{{ fmt(summary.totalTarget) }}</span>

      <span class="summary-lbl" style="margin-left: 18px">Realisasi Formasi (Excl. PPN)</span>
      <span class="summary-val">{{ fmt(summary.totalRealisasiFormasi) }}</span>

      <span class="summary-lbl" style="margin-left: 18px">Pencapaian</span>
      <span
        class="summary-val"
        :class="pctClass(summary.pencapaianFormasi, summary.totalTarget)"
      >
        {{ fmtPct(summary.pencapaianFormasi) }}%
      </span>

      <template v-if="Math.round(summary.unmappedRealisasi) !== 0">
        <span class="summary-lbl" style="margin-left: 18px">Belum Terpetakan Formasi</span>
        <span class="summary-val c-muted">{{ fmt(summary.unmappedRealisasi) }}</span>

        <span class="summary-lbl" style="margin-left: 18px">Total Penjualan (Excl. PPN)</span>
        <span class="summary-val">{{ fmt(summary.totalRealisasiAll) }}</span>
      </template>
    </template>
  </BaseBrowse>
</template>

<style scoped>
.filter-group {
  display: flex;
  align-items: center;
  gap: 6px;
}
.filter-lbl {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
  white-space: nowrap;
}
.sel-inp {
  height: 26px;
  border: 1px solid var(--ds-border, #a0aab8);
  border-radius: 0;
  padding: 0 6px;
  font-size: 12px;
  background: white;
  color: #1f2937;
  outline: none;
  cursor: pointer;
}
.sel-inp:focus {
  border-color: var(--ds-primary, #0284c7);
}

.tree-cell {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 22px;
  white-space: nowrap;
}
.tree-branch {
  color: #94a3b8;
  font-family: "Consolas", monospace;
  font-size: 12px;
  line-height: 1;
  user-select: none;
}
.tree-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  cursor: pointer;
  flex-shrink: 0;
}
.tree-toggle:hover {
  border-color: var(--ds-primary, #0284c7);
  color: var(--ds-primary, #0284c7);
}
.tree-leaf-spacer {
  display: inline-block;
  width: 18px;
  flex-shrink: 0;
}
.tree-name {
  font-size: 12px;
}
.tree-parent {
  font-weight: 700;
  color: #0f172a;
}
.tree-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 15px;
  padding: 0 4px;
  font-size: 10px;
  font-weight: 700;
  background: #e0f2fe;
  color: #0369a1;
}

.num-cell {
  font-variant-numeric: tabular-nums;
}
.pct-val {
  font-weight: 700;
}
.c-red {
  color: #dc2626;
}
.c-purple {
  color: #7c3aed;
}
.c-green {
  color: #059669;
}
.c-muted {
  color: #6b7280;
}

.summary-lbl {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
}
.summary-val {
  font-size: 12px;
  font-weight: 700;
  color: var(--ds-primary, #0284c7);
  margin-left: 8px;
}
</style>
