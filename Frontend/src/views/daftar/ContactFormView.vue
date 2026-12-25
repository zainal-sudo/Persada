<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { isAuthExpiredError } from "@/api/axios";
import BaseForm from "@/components/BaseForm.vue";
import SearchModal from "@/components/SearchModal.vue";
import { useAfterSave } from "@/composables/useAfterSave";
import {
  contactFormApi,
  type ContactForm,
  type ContactOutlet,
} from "@/api/daftar/contactFormApi";
import { IconUsers, IconPlus, IconTrash } from "@tabler/icons-vue";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const isEdit = computed(() => !!route.params.id);
const editId = computed(() => Number(route.params.id) || 0);
const isLoading = ref(false);
const isSaving = ref(false);

const form = ref<ContactForm>({
  isEdit: false,
  id: 0,
  nama: "",
  alamat: "",
});
const linkedOutlets = ref<ContactOutlet[]>([]);

const showOutletModal = ref(false);
const outletOptions = ref<ContactOutlet[]>([]);
const outletLoading = ref(false);

const resetForm = () => {
  form.value = { isEdit: false, id: 0, nama: "", alamat: "" };
  linkedOutlets.value = [];
};

const { handlePostSave } = useAfterSave({ onReset: resetForm });

const loadData = async () => {
  if (!isEdit.value) return;
  isLoading.value = true;
  try {
    const data = await contactFormApi.getDetailForm(editId.value);
    form.value = {
      isEdit: true,
      id: data.id,
      nama: data.nama || "",
      alamat: data.alamat || "",
    };
    linkedOutlets.value = Array.isArray(data.outlets) ? data.outlets : [];
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal memuat data contact.");
    router.push({ name: "contactBrowse" });
  } finally {
    isLoading.value = false;
  }
};

const searchOutlets = async (query: string) => {
  outletLoading.value = true;
  try {
    outletOptions.value = await contactFormApi.getOutlets(query || "");
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error("Gagal memuat daftar outlet.");
  } finally {
    outletLoading.value = false;
  }
};

const selectOutlet = (outlet: ContactOutlet) => {
  if (linkedOutlets.value.some((o) => o.kode === outlet.kode)) {
    toast.info(`Outlet ${outlet.nama} sudah ditambahkan.`);
    return;
  }
  linkedOutlets.value.push(outlet);
  showOutletModal.value = false;
};

const removeOutlet = (kode: string) => {
  linkedOutlets.value = linkedOutlets.value.filter((o) => o.kode !== kode);
};

const confirmSave = async (action: "new" | "close") => {
  if (!form.value.nama.trim()) {
    toast.warning("Nama contact wajib diisi.");
    return;
  }
  if (isSaving.value) return;

  isSaving.value = true;
  try {
    const res = await contactFormApi.save({
      ...form.value,
      isEdit: isEdit.value,
      outletKodes: linkedOutlets.value.map((o) => o.kode),
    });
    const savedId = res?.data?.id ?? form.value.id;
    handlePostSave(action, String(savedId || ""));
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal menyimpan data contact.");
  } finally {
    isSaving.value = false;
  }
};

onMounted(() => {
  loadData();
});
</script>

<template>
  <BaseForm
    :title="isEdit ? 'Ubah Contact' : 'Tambah Contact Baru'"
    :icon="IconUsers"
    :is-loading="isLoading"
    :is-saving="isSaving"
    @save-action="confirmSave"
  >
    <div class="contact-form">
      <div class="form-row">
        <label class="form-label">Nama Contact <span class="req">*</span></label>
        <input
          v-model="form.nama"
          class="form-input"
          maxlength="50"
          placeholder="Nama contact..."
        />
      </div>
      <div class="form-row">
        <label class="form-label">Alamat</label>
        <input
          v-model="form.alamat"
          class="form-input"
          maxlength="100"
          placeholder="Alamat contact..."
        />
      </div>
    </div>

    <div class="rel-section">
      <div class="rel-header">
        <span class="rel-title">Outlet Terkait ({{ linkedOutlets.length }})</span>
        <button
          type="button"
          class="btn-add-rel"
          @click="showOutletModal = true; searchOutlets('')"
        >
          <IconPlus :size="13" />
          Tambah Outlet
        </button>
      </div>
      <div class="rel-table-wrap">
        <table class="rel-table">
          <thead>
            <tr>
              <th style="width: 45px" class="tc">No</th>
              <th style="width: 130px">Kode Outlet</th>
              <th style="min-width: 200px">Nama Outlet</th>
              <th style="min-width: 220px">Alamat</th>
              <th style="width: 120px">Kota</th>
              <th style="width: 70px" class="tc">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(o, idx) in linkedOutlets" :key="o.kode">
              <td class="tc">{{ idx + 1 }}</td>
              <td class="mono">{{ o.kode }}</td>
              <td>{{ o.nama }}</td>
              <td>{{ o.alamat }}</td>
              <td>{{ o.kota }}</td>
              <td class="tc">
                <button
                  type="button"
                  class="btn-del-rel"
                  title="Hapus relasi"
                  @click="removeOutlet(o.kode)"
                >
                  <IconTrash :size="13" />
                </button>
              </td>
            </tr>
            <tr v-if="!linkedOutlets.length">
              <td colspan="6" class="empty-rel">
                Belum ada outlet terkait. Klik <strong>Tambah Outlet</strong> untuk menambahkan.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </BaseForm>

  <SearchModal
    v-model="showOutletModal"
    title="Pilih Outlet"
    :items="outletOptions"
    :loading="outletLoading"
    :columns="[
      { key: 'kode', title: 'Kode', width: '120px' },
      { key: 'nama', title: 'Nama Outlet' },
      { key: 'kota', title: 'Kota', width: '120px' },
    ]"
    :server-search="true"
    search-placeholder="Cari outlet..."
    @search="searchOutlets"
    @select="selectOutlet"
  />
</template>

<style scoped>
.contact-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  background: white;
  border-bottom: 1px solid #e0e0e0;
  flex-shrink: 0;
}
.form-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.form-label {
  width: 115px;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  color: #374151;
}
.req {
  color: red;
}
.form-input {
  flex: 1;
  max-width: 460px;
  height: 28px;
  border: 1px solid var(--ds-border, #a0aab8);
  padding: 0 8px;
  font-size: 12px;
  outline: none;
  background: white;
}
.form-input:focus {
  border-color: var(--ds-primary, #0284c7);
}
.readonly {
  background: #f3f4f6;
  color: #6b7280;
}
.rel-section {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 200px;
  padding: 12px 16px;
  background: #ffffff;
  overflow: hidden;
}
.rel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.rel-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--ds-primary, #0284c7);
  text-transform: uppercase;
}
.btn-add-rel {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 10px;
  font-size: 11px;
  font-weight: 600;
  color: #ffffff;
  background: var(--ds-primary, #0284c7);
  border: 1px solid var(--ds-primary-dark, #0369a1);
  cursor: pointer;
}
.rel-table-wrap {
  flex: 1;
  overflow: auto;
  border: 1px solid var(--ds-border, #a0aab8);
}
.rel-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.rel-table thead tr {
  background: var(--ds-primary, #0284c7);
  color: #ffffff;
}
.rel-table th {
  padding: 6px 8px;
  text-align: left;
  font-size: 11px;
  font-weight: 700;
}
.rel-table td {
  padding: 5px 8px;
  border-bottom: 1px solid #e5e7eb;
}
.btn-del-rel {
  background: none;
  border: 1px solid #fca5a5;
  color: #b91c1c;
  padding: 2px 6px;
  cursor: pointer;
}
.btn-del-rel:hover {
  background: #fee2e2;
}
.tc { text-align: center !important; }
.mono { font-family: monospace; }
.empty-rel {
  text-align: center !important;
  color: #9ca3af;
  font-style: italic;
  padding: 16px !important;
}
</style>
