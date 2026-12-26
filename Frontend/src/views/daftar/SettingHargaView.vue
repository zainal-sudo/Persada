<script setup lang="ts">
import { useRouter } from "vue-router";
import BaseBrowse from "@/components/BaseBrowse.vue";
import {
  settingHargaApi,
  type SettingHargaRow,
} from "@/api/daftar/settingHargaApi";
import { useBrowse } from "@/composables/useBrowse";
import { IconCalculator, IconFileSpreadsheet } from "@tabler/icons-vue";

const router = useRouter();

const formatRumus = (row: SettingHargaRow) => {
  const op = row.Operasi === "BAGI" ? "/" : "*";
  const expr = `Harga Dasar ${op} ${Number(row.Nilai)}`;
  return Number(row.Pembulatan) > 0
    ? `CEILING(${expr}, ${Number(row.Pembulatan)})`
    : expr;
};

const {
  items,
  isLoading,
  selected,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  isExporting,
  handleExport,
  deleteData,
  fetchData,
} = useBrowse<SettingHargaRow>({
  fetchApi: () => settingHargaApi.getBrowse(),
  deleteApi: (id: string) => settingHargaApi.delete(id),
  immediate: true,
  exportTitle: "Setting Harga Jual",
  columns: [
    { key: "Kode", title: "Kode", width: 16 },
    { key: "Nama", title: "Nama Setting", width: 24 },
    { key: "Operasi", title: "Operasi", width: 10, align: "center" },
    { key: "Nilai", title: "Nilai / Faktor", width: 14, align: "right" },
    { key: "Pembulatan", title: "Pembulatan", width: 14, align: "right" },
  ],
});

const headers = [
  { key: "Kode", title: "Kode", width: "130px" },
  { key: "Nama", title: "Nama Setting Harga", width: "220px" },
  { key: "Operasi", title: "Operasi", width: "90px", align: "center" as const },
  { key: "Nilai", title: "Faktor", width: "110px", align: "right" as const },
  { key: "Pembulatan", title: "Pembulatan", width: "120px", align: "right" as const },
  { key: "Rumus", title: "Rumus", minWidth: "260px" },
];

const onAdd = () => {
  router.push({ name: "settingHargaCreate" });
};

const onEdit = (item: SettingHargaRow) => {
  router.push({
    name: "settingHargaEdit",
    params: { id: String(item.Id) },
  });
};

const onDelete = async (item: SettingHargaRow) => {
  await deleteData(String(item.Id));
};
</script>

<template>
  <BaseBrowse
    title="Setting Harga Jual"
    :icon="IconCalculator"
    :headers="headers"
    :items="items"
    :is-loading="isLoading"
    v-model:selected="selected"
    item-value="Id"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    search-placeholder="Cari setting harga..."
    @refresh="fetchData"
    @add="onAdd"
    @edit="onEdit"
    @delete="onDelete"
  >
    <template #item.Nilai="{ item }">
      {{ Number(item.Nilai) }}
    </template>
    <template #item.Pembulatan="{ item }">
      {{ Number(item.Pembulatan) > 0 ? Number(item.Pembulatan) : "-" }}
    </template>
    <template #item.Rumus="{ item }">
      <span class="rumus-chip">{{ formatRumus(item) }}</span>
    </template>

    <template #extra-actions>
      <v-btn
        size="small"
        class="tb-btn tb-btn-success"
        data-fkey="export"
        :loading="isExporting"
        @click="handleExport()"
      >
        <template #prepend><IconFileSpreadsheet :size="13" :stroke-width="1.8" /></template>
        <span class="tb-fkey">[F8]</span> Export
      </v-btn>
    </template>
  </BaseBrowse>
</template>

<style scoped>
.rumus-chip {
  font-family: monospace;
  font-size: 11px;
  color: #0369a1;
  background: #e0f2fe;
  padding: 2px 6px;
  border-radius: 3px;
}
</style>
