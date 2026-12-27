<script setup lang="ts">
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import BaseBrowse from "@/components/BaseBrowse.vue";
import MsIcon from "@/components/MsIcon.vue";
import { formasiApi, type FormasiRow } from "@/api/daftar/formasiApi";
import { useBrowse } from "@/composables/useBrowse";
import { IconStack2, IconFileSpreadsheet } from "@tabler/icons-vue";

interface TreeMeta {
  depth: number;
  hasChildren: boolean;
  isExpanded: boolean;
  childCount: number;
}

const router = useRouter();

const {
  items,
  isLoading,
  selected,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  handleExport,
  deleteData,
  fetchData,
} = useBrowse<FormasiRow>({
  fetchApi: () => formasiApi.getBrowse(),
  deleteApi: (id: string) => formasiApi.delete(Number(id)),
  immediate: true,
  exportTitle: "Formasi",
  columns: [
    { key: "Nama", title: "Nama Formasi", width: 24 },
    { key: "Divisi", title: "Principal", width: 14 },
    { key: "Type", title: "Type", width: 10 },
    { key: "Salesman", title: "Salesman", width: 18 },
    { key: "JumlahArea", title: "Jml Area", width: 10 },
    { key: "Area", title: "Area/Rayon", width: 40 },
  ],
});

const headers = [
  { key: "Nama", title: "Nama Formasi", minWidth: "260px", sortable: false },
  { key: "Divisi", title: "Principal", width: "110px", sortable: false },
  { key: "Type", title: "Type", width: "80px", sortable: false },
  { key: "Salesman", title: "Salesman", width: "150px", sortable: false },
  { key: "JumlahArea", title: "Jml Area", width: "90px", align: "center" as const, sortable: false },
  { key: "Area", title: "Area/Rayon", minWidth: "240px", sortable: false },
];

// ── Tree Builder (relasi tf_parent_id) ────────────────────────────────
const collapsedIds = ref<Set<number>>(new Set());

const treeData = computed(() => {
  const rows = items.value ?? [];
  const nodeMap = new Map<number, FormasiRow>();
  const childrenMap = new Map<number, FormasiRow[]>();

  for (const r of rows) {
    nodeMap.set(r.id, r);
  }

  const roots: FormasiRow[] = [];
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

  const flat: FormasiRow[] = [];
  const metaMap = new Map<number, TreeMeta>();
  const visited = new Set<number>();

  const walk = (node: FormasiRow, depth: number) => {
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
    flat.push(node);

    if (hasChildren && isExpanded) {
      for (const ch of children) {
        walk(ch, depth + 1);
      }
    }
  };

  for (const root of roots) {
    walk(root, 0);
  }

  return { flat, metaMap, parentIds: Array.from(childrenMap.keys()) };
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

const onAdd = () => {
  router.push({ name: "formasiCreate" });
};

const onEdit = (item: FormasiRow) => {
  router.push({
    name: "formasiEdit",
    params: { id: String(item.id) },
  });
};
</script>

<template>
  <BaseBrowse
    title="Formasi"
    :icon="IconStack2"
    :headers="headers"
    :items="treeItems"
    :is-loading="isLoading"
    :selected="selected"
    @update:selected="selected = $event"
    item-value="id"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    :show-pagination="false"
    :row-props-fn="rowPropsFn"
    search-placeholder="formasi..."
    @refresh="fetchData"
    @add="onAdd"
    @edit="onEdit"
    @delete="deleteData(String($event.id))"
  >
    <template #extra-actions>
      <v-btn size="small" class="tb-btn tb-btn-neutral" @click="expandAll">
        Buka Semua
      </v-btn>
      <v-btn size="small" class="tb-btn tb-btn-neutral" @click="collapseAll">
        Tutup Semua
      </v-btn>
      <v-btn size="small" class="tb-btn tb-btn-success" data-fkey="export" @click="handleExport()">
        <template #prepend><IconFileSpreadsheet :size="13" :stroke-width="1.8" /></template>
        <span class="tb-fkey">[F8]</span> Export
      </v-btn>
    </template>

    <template #item.Nama="{ item }">
      <div
        class="tree-cell"
        :style="{ paddingLeft: `${getMeta(item.id).depth * 18}px` }"
      >
        <span v-if="getMeta(item.id).depth > 0" class="tree-branch">└</span>
        <button
          v-if="getMeta(item.id).hasChildren"
          type="button"
          class="tree-toggle"
          :title="getMeta(item.id).isExpanded ? 'Tutup anak formasi' : 'Buka anak formasi'"
          @click.stop="toggleExpand(item.id)"
        >
          <MsIcon
            :name="getMeta(item.id).isExpanded ? 'expand_more' : 'chevron_right'"
            :size="15"
          />
        </button>
        <span v-else class="tree-leaf-spacer" />
        <span :class="['tree-name', { 'tree-parent': getMeta(item.id).hasChildren }]">
          {{ item.Nama }}
        </span>
        <span v-if="getMeta(item.id).hasChildren" class="tree-badge">
          {{ getMeta(item.id).childCount }}
        </span>
      </div>
    </template>
  </BaseBrowse>
</template>

<style scoped>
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
  border: 1px solid #cbd5e1;
  background: white;
  color: #334155;
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
}

.tree-toggle:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.tree-leaf-spacer {
  display: inline-block;
  width: 18px;
  flex-shrink: 0;
}

.tree-name {
  overflow: hidden;
  text-overflow: ellipsis;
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
  font-size: 9px;
  font-weight: 700;
  background: #e0f2fe;
  color: #0369a1;
  border-radius: 8px;
  flex-shrink: 0;
}
</style>
