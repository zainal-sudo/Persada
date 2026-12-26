<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { isAuthExpiredError } from "@/api/axios";
import BaseForm from "@/components/BaseForm.vue";
import { useAfterSave } from "@/composables/useAfterSave";
import {
  settingHargaApi,
  type SettingHargaPayload,
} from "@/api/daftar/settingHargaApi";
import { IconCalculator } from "@tabler/icons-vue";

const route = useRoute();
const router = useRouter();
const toast = useToast();
const isEdit = computed(() => !!route.params.id);
const editId = computed(() => Number(route.params.id) || 0);
const isLoading = ref(false);
const isSaving = ref(false);
const contohDasar = ref(10000);

const form = ref<SettingHargaPayload>({
  kode: "",
  nama: "",
  operasi: "KALI",
  nilai: 1.2,
  pembulatan: 0,
});

const resetForm = () => {
  form.value = {
    kode: "",
    nama: "",
    operasi: "KALI",
    nilai: 1.2,
    pembulatan: 0,
  };
};

const { handlePostSave } = useAfterSave({ onReset: resetForm });

const loadData = async () => {
  if (!isEdit.value) return;
  isLoading.value = true;
  try {
    const data = await settingHargaApi.getDetail(editId.value);
    form.value = {
      kode: data.kode || "",
      nama: data.nama || "",
      operasi: data.operasi === "BAGI" ? "BAGI" : "KALI",
      nilai: Number(data.nilai) || 1,
      pembulatan: Number(data.pembulatan) || 0,
    };
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal memuat data setting harga.");
    router.push({ name: "settingHargaBrowse" });
  } finally {
    isLoading.value = false;
  }
};

onMounted(() => {
  loadData();
});

const rumusPreview = computed(() => {
  const op = form.value.operasi === "BAGI" ? "/" : "*";
  const expr = `Harga Dasar ${op} ${Number(form.value.nilai) || 0}`;
  return Number(form.value.pembulatan) > 0
    ? `CEILING(${expr}, ${Number(form.value.pembulatan)})`
    : expr;
});

const hasilSimulasi = computed(() => {
  const dasar = Number(contohDasar.value) || 0;
  const nilai = Number(form.value.nilai) || 0;
  const bulat = Number(form.value.pembulatan) || 0;
  if (dasar <= 0 || nilai <= 0) return 0;

  const raw = form.value.operasi === "BAGI" ? dasar / nilai : dasar * nilai;
  if (bulat > 0) {
    return Math.ceil(raw / bulat) * bulat;
  }
  return Math.round(raw * 100) / 100;
});

const formatRp = (n: number) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(n);

const confirmSave = async (action: "new" | "close") => {
  if (!form.value.kode.trim()) {
    toast.warning("Kode setting harga wajib diisi.");
    return;
  }
  if (!form.value.nama.trim()) {
    toast.warning("Nama setting harga wajib diisi.");
    return;
  }
  if (!Number.isFinite(Number(form.value.nilai)) || Number(form.value.nilai) <= 0) {
    toast.warning("Nilai/faktor harus lebih dari 0.");
    return;
  }
  if (!Number.isInteger(Number(form.value.pembulatan)) || Number(form.value.pembulatan) < 0) {
    toast.warning("Pembulatan harus bilangan bulat >= 0.");
    return;
  }
  if (isSaving.value) return;

  isSaving.value = true;
  try {
    const payload: SettingHargaPayload = {
      kode: form.value.kode.trim().toUpperCase(),
      nama: form.value.nama.trim(),
      operasi: form.value.operasi,
      nilai: Number(form.value.nilai),
      pembulatan: Number(form.value.pembulatan) || 0,
    };
    const res = isEdit.value
      ? await settingHargaApi.update(editId.value, payload)
      : await settingHargaApi.create(payload);
    const savedId = res?.data?.id ?? editId.value ?? "";
    handlePostSave(action, String(savedId));
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal menyimpan setting harga.");
  } finally {
    isSaving.value = false;
  }
};
</script>

<template>
  <BaseForm
    :title="isEdit ? 'Ubah Setting Harga' : 'Tambah Setting Harga Baru'"
    :icon="IconCalculator"
    :is-loading="isLoading"
    :is-saving="isSaving"
    @save-action="confirmSave"
  >
    <div class="sh-form">
      <fieldset class="sh-group">
        <legend class="sh-legend">Setting Harga</legend>
        <div class="sh-body">
          <div class="form-row">
            <label class="form-label">Kode <span class="req">*</span></label>
            <input
              v-model="form.kode"
              class="form-input"
              maxlength="20"
              placeholder="Contoh: HARGA_G"
            />
          </div>
          <div class="form-row">
            <label class="form-label">Nama Setting <span class="req">*</span></label>
            <input
              v-model="form.nama"
              class="form-input"
              maxlength="50"
              placeholder="Contoh: Harga G"
            />
          </div>
          <div class="form-row">
            <label class="form-label">Operasi <span class="req">*</span></label>
            <select v-model="form.operasi" class="form-input">
              <option value="KALI">KALI (Harga Dasar * Nilai)</option>
              <option value="BAGI">BAGI (Harga Dasar / Nilai)</option>
            </select>
          </div>
          <div class="form-row">
            <label class="form-label">Nilai / Faktor <span class="req">*</span></label>
            <input
              v-model.number="form.nilai"
              type="number"
              step="0.001"
              min="0.000001"
              class="form-input"
              placeholder="Contoh: 1.2 atau 0.76"
            />
          </div>
          <div class="form-row">
            <label class="form-label">Pembulatan</label>
            <input
              v-model.number="form.pembulatan"
              type="number"
              step="100"
              min="0"
              class="form-input"
              placeholder="0 = tanpa pembulatan, 100 = kelipatan 100"
            />
            <span class="hint">0 = tanpa pembulatan, 100 = CEILING(..., 100)</span>
          </div>
        </div>
      </fieldset>

      <fieldset class="sh-group">
        <legend class="sh-legend">Preview Rumus & Simulasi</legend>
        <div class="sh-body">
          <div class="form-row">
            <label class="form-label">Rumus</label>
            <span class="rumus-box">{{ rumusPreview }}</span>
          </div>
          <div class="form-row">
            <label class="form-label">Contoh Harga Dasar</label>
            <input
              v-model.number="contohDasar"
              type="number"
              min="0"
              step="500"
              class="form-input"
            />
            <span class="sim-result">= Rp {{ formatRp(hasilSimulasi) }}</span>
          </div>
        </div>
      </fieldset>
    </div>
  </BaseForm>
</template>

<style scoped>
.sh-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 16px;
  background: #fdfdfe;
  height: 100%;
  overflow-y: auto;
}
.sh-group {
  border: 1px solid var(--ds-border, #a0aab8);
  padding: 0;
  margin: 0;
}
.sh-legend {
  font-size: 12px;
  font-weight: 700;
  color: var(--ds-primary, #0284c7);
  text-transform: uppercase;
  padding: 2px 6px;
  margin-left: 8px;
  background: #fdfdfe;
}
.sh-body {
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.form-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.form-label {
  width: 140px;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  color: #374151;
}
.req {
  color: red;
}
.form-input {
  width: 280px;
  height: 28px;
  border: 1px solid var(--ds-border, #a0aab8);
  padding: 0 8px;
  font-size: 12px;
  background: white;
  outline: none;
}
.form-input:focus {
  border-color: var(--ds-primary, #0284c7);
}
.hint {
  font-size: 11px;
  color: #6b7280;
}
.rumus-box {
  font-family: monospace;
  font-size: 12px;
  font-weight: 700;
  color: #0369a1;
  background: #e0f2fe;
  padding: 4px 10px;
  border-radius: 3px;
}
.sim-result {
  font-size: 13px;
  font-weight: 700;
  color: #15803d;
}
</style>
