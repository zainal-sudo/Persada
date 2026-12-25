<script setup lang="ts">
import { useRouter } from "vue-router";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { contactApi, type ContactRow } from "@/api/daftar/contactApi";
import { useBrowse } from "@/composables/useBrowse";
import { IconUsers, IconFileSpreadsheet } from "@tabler/icons-vue";

const router = useRouter();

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
} = useBrowse<ContactRow>({
  fetchApi: () => contactApi.getBrowse(),
  deleteApi: (id: string) => contactApi.delete(id),
  immediate: true,
  exportTitle: "Master Contact",
  columns: [
    { key: "Nama", title: "Nama Contact", width: 30 },
    { key: "Alamat", title: "Alamat", width: 40 },
    { key: "Jml_Outlet", title: "Jml Outlet", width: 14, align: "right" },
  ],
});

const headers = [
  { key: "Nama", title: "Nama Contact", width: "260px" },
  { key: "Alamat", title: "Alamat", minWidth: "300px" },
  { key: "Jml_Outlet", title: "Jml Outlet", width: "110px", align: "right" as const },
];

const onAdd = () => {
  router.push({ name: "contactCreate" });
};

const onEdit = (item: ContactRow) => {
  router.push({
    name: "contactEdit",
    params: { id: String(item.Id) },
  });
};

const onDelete = async (item: ContactRow) => {
  await deleteData(String(item.Id));
};
</script>

<template>
  <BaseBrowse
    title="Daftar Contact"
    :icon="IconUsers"
    :headers="headers"
    :items="items"
    :is-loading="isLoading"
    v-model:selected="selected"
    item-value="Id"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    search-placeholder="Cari contact..."
    @refresh="fetchData"
    @add="onAdd"
    @edit="onEdit"
    @delete="onDelete"
  >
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
