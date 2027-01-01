<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { isAuthExpiredError } from "@/api/axios";
import BaseForm from "@/components/BaseForm.vue";
import DsDatePicker from "@/components/DsDatePicker.vue";
import SearchModal from "@/components/SearchModal.vue";
import { useAfterSave } from "@/composables/useAfterSave";
import {
  generatePoBpbKonsinyasiApi,
  type GudangOption,
  type PreviewBpbItem,
  type PreviewPoItem,
  type SourceFpItem,
  type SourceKey,
  type SupplierIzinOption,
} from "@/api/pembelian/generatePoBpbKonsinyasiApi";
import {
  IconRefresh,
  IconSearch,
  IconAlertTriangle,
  IconFileText,
} from "@tabler/icons-vue";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const isEdit = computed(() => !!route.params.nomor);
const editPoNomor = computed(() =>
  route.params.nomor ? decodeURIComponent(String(route.params.nomor)) : ""
);

const getLocalDate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};

const now = new Date();
const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
const todayStr = getLocalDate(now);

// ── State ─────────────────────────────────────────────────────────────
const isLoading = ref(false);
const isPreviewLoading = ref(false);
const isSaving = ref(false);

const genStartDate = ref(getLocalDate(firstDay));
const genEndDate = ref(todayStr);
const selectedSupplier = ref<SupplierIzinOption | null>(null);
const poNomorSaved = ref("");
const bpbNomorSaved = ref("");
const invNomorSaved = ref("");
const statusClosed = ref(0);
const isInvoice = ref(0);
const tanggalPO = ref(todayStr);
const datelinePO = ref(todayStr);
const tanggalBPB = ref(todayStr);
const gdgKode = ref("GDG001");
const gdgNamaSaved = ref("");
const isTax = ref(true);
const memo = ref("");

const gudangOptions = ref<GudangOption[]>([]);
const showSupplierModal = ref(false);
const supplierOptions = ref<SupplierIzinOption[]>([]);
const supplierLoading = ref(false);

const hasFetched = ref(false);
const sourceRowCount = ref(0);
const sourceFps = ref<SourceFpItem[]>([]);
const sourceKeys = ref<SourceKey[]>([]);
const poItems = ref<PreviewPoItem[]>([]);
const bpbItems = ref<PreviewBpbItem[]>([]);

const fmtMoney = (v?: number | null) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(v || 0));

const fmtQty = (v?: number | null) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(Number(v || 0));

const lineTotal = (row: PreviewPoItem) => {
  const qty = Number(row.qtyNeto) || 0;
  const harga = Number(row.hargaBeli) || 0;
  const disc = Number(row.discPr) || 0;
  return Math.round(qty * harga * ((100 - disc) / 100) * 100) / 100;
};

const dpp = computed(() =>
  Math.round(poItems.value.reduce((s, r) => s + lineTotal(r), 0) * 100) / 100
);
const ppn = computed(() => (isTax.value ? Math.round(dpp.value * 0.11 * 100) / 100 : 0));
const grandTotal = computed(() => Math.round((dpp.value + ppn.value) * 100) / 100);

const resetForm = () => {
  const today = getLocalDate(new Date());
  const first = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  genStartDate.value = getLocalDate(first);
  genEndDate.value = today;
  selectedSupplier.value = null;
  poNomorSaved.value = "";
  bpbNomorSaved.value = "";
  invNomorSaved.value = "";
  tanggalPO.value = today;
  datelinePO.value = today;
  tanggalBPB.value = today;
  gdgKode.value = gudangOptions.value.some((g) => g.kode === "GDG001")
    ? "GDG001"
    : gudangOptions.value[0]?.kode || "GDG001";
  isTax.value = true;
  memo.value = "";
  hasFetched.value = false;
  sourceRowCount.value = 0;
  sourceFps.value = [];
  sourceKeys.value = [];
  poItems.value = [];
  bpbItems.value = [];
};

const { handlePostSave } = useAfterSave({ onReset: resetForm });

// ── Lookups ───────────────────────────────────────────────────────────
const loadGudang = async () => {
  try {
    gudangOptions.value = await generatePoBpbKonsinyasiApi.getGudang();
    if (!isEdit.value) {
      if (gudangOptions.value.some((g) => g.kode === "GDG001")) {
        gdgKode.value = "GDG001";
      } else if (gudangOptions.value.length > 0) {
        gdgKode.value = gudangOptions.value[0].kode;
      }
    }
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error("Gagal memuat daftar gudang.");
  }
};

const searchSupplier = async (query: string) => {
  supplierLoading.value = true;
  try {
    supplierOptions.value = await generatePoBpbKonsinyasiApi.getSuppliers(query || "");
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error("Gagal memuat daftar supplier.");
  } finally {
    supplierLoading.value = false;
  }
};

const selectSupplier = (sup: SupplierIzinOption) => {
  selectedSupplier.value = sup;
  showSupplierModal.value = false;
  hasFetched.value = false;
  poItems.value = [];
  bpbItems.value = [];
  sourceFps.value = [];
  sourceKeys.value = [];
  sourceRowCount.value = 0;
  if (sup.izinBlocked) {
    toast.warning(sup.izinMessage);
  }
};

// ── Load Saved Detail (Mode Ubah) ─────────────────────────────────────
const loadDetail = async () => {
  if (!isEdit.value) return;
  isLoading.value = true;
  try {
    const data = await generatePoBpbKonsinyasiApi.getDetail(editPoNomor.value);
    poNomorSaved.value = data.poNomor;
    bpbNomorSaved.value = data.bpbNomor;
    invNomorSaved.value = data.invNomor || "";
    statusClosed.value = Number(data.isClosed) || 0;
    isInvoice.value = Number(data.isInvoice) || 0;
    tanggalPO.value = data.tanggalPO || todayStr;
    datelinePO.value = data.datelinePO || todayStr;
    tanggalBPB.value = data.tanggalBPB || todayStr;
    gdgKode.value = data.gdgKode || "";
    gdgNamaSaved.value = data.gdgNama || "";
    isTax.value = Number(data.isTax) === 1;
    memo.value = data.memo || "";
    selectedSupplier.value = {
      kode: data.supKode,
      nama: data.supNama,
      alamat: "",
      telp: "",
      masaPbf: "",
      masaCdob: "",
      masaSipa: "",
      izinBlocked: false,
      izinStatus: "Aman",
      izinMessage: "",
    };
    poItems.value = data.poItems || [];
    bpbItems.value = data.bpbItems || [];
    sourceFps.value = data.sourceFps || [];
    sourceRowCount.value = (data.sourceFps || []).length;
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal memuat detail PO & BPB Konsinyasi.");
    router.push({ name: "generatePoBpbKonsinyasi" });
  } finally {
    isLoading.value = false;
  }
};

// ── Tarik Data Penjualan Konsinyasi (Mode New) ────────────────────────
const tarikData = async () => {
  if (isEdit.value) return;
  if (!selectedSupplier.value) {
    toast.warning("Pilih supplier terlebih dahulu.");
    return;
  }
  isPreviewLoading.value = true;
  try {
    const res = await generatePoBpbKonsinyasiApi.previewSales({
      startDate: genStartDate.value,
      endDate: genEndDate.value,
      supKode: selectedSupplier.value.kode,
    });
    selectedSupplier.value = res.supplier;
    sourceRowCount.value = res.sourceRowCount;
    sourceFps.value = res.sourceFps;
    sourceKeys.value = res.sourceKeys || [];
    poItems.value = res.poItems;
    bpbItems.value = res.bpbItems;
    hasFetched.value = true;

    if (res.poItems.length === 0) {
      toast.info(
        "Tidak ada penjualan konsinyasi yang belum diproses untuk supplier dan periode ini."
      );
    } else {
      toast.success(
        `Berhasil menarik ${res.sourceRowCount} baris penjualan (${res.poItems.length} SKU, ${res.bpbItems.length} baris batch/ED).`
      );
    }
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal menarik data penjualan konsinyasi.");
  } finally {
    isPreviewLoading.value = false;
  }
};

// ── Simpan (Mode New) ─────────────────────────────────────────────────
const onSave = async (action: "new" | "close") => {
  if (isEdit.value) {
    openPoForm();
    return;
  }
  if (!selectedSupplier.value) {
    toast.warning("Pilih supplier terlebih dahulu.");
    return;
  }
  if (selectedSupplier.value.izinBlocked) {
    toast.error(selectedSupplier.value.izinMessage);
    return;
  }
  if (!poItems.value.length || !bpbItems.value.length || !sourceKeys.value.length) {
    toast.warning("Tarik data penjualan konsinyasi terlebih dahulu.");
    return;
  }
  if (isSaving.value) return;

  isSaving.value = true;
  try {
    const res = await generatePoBpbKonsinyasiApi.saveGenerate({
      startDate: genStartDate.value,
      endDate: genEndDate.value,
      supKode: selectedSupplier.value.kode,
      tanggalPO: tanggalPO.value,
      datelinePO: datelinePO.value,
      tanggalBPB: tanggalBPB.value,
      gdgKode: gdgKode.value,
      isTax: isTax.value ? 1 : 0,
      memo: memo.value,
      poItems: poItems.value,
      bpbItems: bpbItems.value,
      sourceKeys: sourceKeys.value,
    });
    toast.success(
      `Berhasil menyimpan PO ${res.poNomor}, BPB ${res.bpbNomor}${res.invNomor ? `, dan Invoice ${res.invNomor}` : ""}.`
    );
    handlePostSave(action, res.poNomor);
  } catch (e: any) {
    if (isAuthExpiredError(e)) return;
    toast.error(e.response?.data?.message || "Gagal menyimpan PO & BPB Konsinyasi.");
  } finally {
    isSaving.value = false;
  }
};

const openPoForm = () => {
  if (!poNomorSaved.value) return;
  router.push({
    name: "poEdit",
    params: { nomor: encodeURIComponent(poNomorSaved.value) },
  });
};

const openBpbForm = () => {
  if (!bpbNomorSaved.value) return;
  router.push({
    name: "bpbEdit",
    params: { nomor: encodeURIComponent(bpbNomorSaved.value) },
  });
};

const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === "F5" && !isEdit.value) {
    e.preventDefault();
    tarikData();
  }
};

onMounted(async () => {
  await loadGudang();
  await loadDetail();
  window.addEventListener("keydown", onKeyDown);
});

onUnmounted(() => {
  window.removeEventListener("keydown", onKeyDown);
});
</script>

<template>
  <BaseForm
    :title="isEdit ? `Detail PO & BPB Konsinyasi (${editPoNomor})` : 'Tambah Generate PO & BPB Konsinyasi'"
    :icon="IconRefresh"
    :is-loading="isLoading || isPreviewLoading"
    :is-saving="isSaving"
    :disabled="isEdit"
    @save-action="onSave"
  >
    <template v-if="isEdit" #header-actions>
      <v-btn size="small" class="tb-btn tb-btn-primary" @click="openPoForm">
        <template #prepend><IconFileText :size="13" /></template>
        Buka Form PO
      </v-btn>
      <v-btn
        size="small"
        class="tb-btn tb-btn-ubah"
        :disabled="!bpbNomorSaved"
        @click="openBpbForm"
      >
        <template #prepend><IconFileText :size="13" /></template>
        Buka Form BPB
      </v-btn>
    </template>

    <div class="gen-page">
      <!-- Mode Edit: Info Nomor PO & BPB -->
      <fieldset v-if="isEdit" class="group-box">
        <legend>Ringkasan Transaksi Tersimpan</legend>
        <div class="form-grid three-col">
          <div class="field-row">
            <label class="field-label">Nomor PO</label>
            <input :value="poNomorSaved" class="field-input readonly mono" readonly />
          </div>
          <div class="field-row">
            <label class="field-label">Nomor BPB</label>
            <input :value="bpbNomorSaved || '-'" class="field-input readonly mono" readonly />
          </div>
          <div class="field-row">
            <label class="field-label">Nomor Invoice</label>
            <input :value="invNomorSaved || '-'" class="field-input readonly mono" readonly />
          </div>
          <div class="field-row">
            <label class="field-label">Supplier</label>
            <input
              :value="selectedSupplier ? `${selectedSupplier.kode} - ${selectedSupplier.nama}` : ''"
              class="field-input readonly"
              readonly
            />
          </div>
          <div class="field-row">
            <label class="field-label">Tanggal PO</label>
            <input :value="tanggalPO" class="field-input readonly" readonly />
          </div>
          <div class="field-row">
            <label class="field-label">Tanggal BPB</label>
            <input :value="tanggalBPB" class="field-input readonly" readonly />
          </div>
          <div class="field-row">
            <label class="field-label">Gudang BPB</label>
            <input :value="`${gdgKode}${gdgNamaSaved ? ' - ' + gdgNamaSaved : ''}`" class="field-input readonly" readonly />
          </div>
          <div class="field-row">
            <label class="field-label">Pajak</label>
            <input :value="isTax ? 'PPN 11%' : 'Non PPN'" class="field-input readonly" readonly />
          </div>
          <div class="field-row">
            <label class="field-label">Status</label>
            <input :value="statusClosed === 1 ? 'Closed' : 'Open'" class="field-input readonly" readonly />
          </div>
          <div class="field-row">
            <label class="field-label">Memo</label>
            <input :value="memo" class="field-input readonly" readonly />
          </div>
        </div>
      </fieldset>

      <!-- Mode New: Filter Penarikan -->
      <fieldset v-if="!isEdit" class="group-box">
        <legend>Filter Penarikan Penjualan Konsinyasi</legend>
        <div class="form-grid">
          <div class="field-row">
            <label class="field-label">Supplier <span class="req">*</span></label>
            <div class="search-wrap">
              <input
                :value="selectedSupplier ? `${selectedSupplier.kode} - ${selectedSupplier.nama}` : ''"
                class="field-input readonly"
                readonly
                placeholder="Pilih supplier..."
              />
              <button
                type="button"
                class="btn-search"
                @click="showSupplierModal = true; searchSupplier('')"
              >
                <IconSearch :size="13" />
              </button>
            </div>
          </div>

          <div class="field-row">
            <label class="field-label">Periode Faktur</label>
            <div class="date-range">
              <DsDatePicker v-model="genStartDate" variant="form" />
              <span class="sep">s/d</span>
              <DsDatePicker v-model="genEndDate" variant="form" />
              <button
                type="button"
                class="btn-load"
                :disabled="isPreviewLoading"
                @click="tarikData"
              >
                <IconRefresh :size="13" />
                [F5] Tarik Data
              </button>
            </div>
          </div>
        </div>

        <div v-if="selectedSupplier?.izinBlocked" class="warn-box">
          <IconAlertTriangle :size="14" />
          <span>{{ selectedSupplier.izinMessage }}</span>
        </div>
      </fieldset>

      <!-- Mode New: Parameter PO & BPB -->
      <fieldset v-if="!isEdit" class="group-box">
        <legend>Parameter PO &amp; BPB</legend>
        <div class="form-grid three-col">
          <div class="field-row">
            <label class="field-label">Tanggal PO</label>
            <DsDatePicker v-model="tanggalPO" variant="form" />
          </div>
          <div class="field-row">
            <label class="field-label">Dateline PO</label>
            <DsDatePicker v-model="datelinePO" variant="form" />
          </div>
          <div class="field-row">
            <label class="field-label">Tanggal BPB</label>
            <DsDatePicker v-model="tanggalBPB" variant="form" />
          </div>
          <div class="field-row">
            <label class="field-label">Gudang BPB</label>
            <select v-model="gdgKode" class="field-input">
              <option v-for="g in gudangOptions" :key="g.kode" :value="g.kode">
                {{ g.kode }} - {{ g.nama }}
              </option>
            </select>
          </div>
          <div class="field-row">
            <label class="field-label">Pajak</label>
            <label class="check-lbl">
              <input v-model="isTax" type="checkbox" />
              PPN 11%
            </label>
          </div>
          <div class="field-row">
            <label class="field-label">Memo</label>
            <input
              v-model="memo"
              class="field-input"
              maxlength="100"
              placeholder="Opsional..."
            />
          </div>
        </div>
      </fieldset>

      <div v-if="!isEdit && hasFetched && !poItems.length" class="info-box">
        Tidak ditemukan data penjualan konsinyasi (<code>brg_iskonsinyasi = 1</code>) dengan
        <code>brg_prc_kode = {{ selectedSupplier?.kode }}</code> yang belum memiliki
        <code>fpd_po_nomor</code> pada periode ini.
      </div>

      <!-- Detail PO -->
      <fieldset class="group-box">
        <legend>Detail PO (1 Baris per SKU) — {{ poItems.length }} SKU</legend>
        <div class="tbl-wrap">
          <table class="grid-table">
            <thead>
              <tr>
                <th class="tc" style="width: 40px">No</th>
                <th style="width: 75px">SKU</th>
                <th style="min-width: 200px">Nama Barang</th>
                <th class="tc" style="width: 65px">Satuan</th>
                <th v-if="!isEdit" class="tr" style="width: 80px">Bruto</th>
                <th v-if="!isEdit" class="tr" style="width: 70px">Retur</th>
                <th class="tr" style="width: 85px">Qty</th>
                <th class="tr" style="width: 125px">Harga Beli</th>
                <th class="tr" style="width: 80px">Disc (%)</th>
                <th class="tr" style="width: 125px">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, idx) in poItems" :key="r.brgKode">
                <td class="tc">{{ idx + 1 }}</td>
                <td class="mono">{{ r.brgKode }}</td>
                <td>{{ r.brgNama }}</td>
                <td class="tc">{{ r.satuan }}</td>
                <td v-if="!isEdit" class="tr">{{ fmtQty(r.qtyBruto) }}</td>
                <td v-if="!isEdit" class="tr">{{ fmtQty(r.qtyRetur) }}</td>
                <td class="tr bold">{{ fmtQty(r.qtyNeto) }}</td>
                <td class="tr">
                  <input
                    v-if="!isEdit"
                    v-model.number="r.hargaBeli"
                    type="number"
                    min="0"
                    class="cell-inp tr"
                  />
                  <span v-else>{{ fmtMoney(r.hargaBeli) }}</span>
                </td>
                <td class="tr">
                  <input
                    v-if="!isEdit"
                    v-model.number="r.discPr"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    class="cell-inp tr"
                  />
                  <span v-else>{{ r.discPr }}%</span>
                </td>
                <td class="tr bold">{{ fmtMoney(lineTotal(r)) }}</td>
              </tr>
              <tr v-if="!poItems.length">
                <td :colspan="isEdit ? 8 : 10" class="empty-row">
                  {{ isEdit ? "Tidak ada detail PO." : "Pilih supplier & periode lalu klik [F5] Tarik Data." }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="totals-bar">
          <span>DPP: <strong>{{ fmtMoney(dpp) }}</strong></span>
          <span>PPN (11%): <strong>{{ fmtMoney(ppn) }}</strong></span>
          <span>Grand Total: <strong class="accent">{{ fmtMoney(grandTotal) }}</strong></span>
        </div>
      </fieldset>

      <!-- Detail BPB -->
      <fieldset class="group-box">
        <legend>
          Detail BPB (SKU + Expired + Batch) — {{ bpbItems.length }} Baris
        </legend>
        <div class="tbl-wrap">
          <table class="grid-table">
            <thead>
              <tr>
                <th class="tc" style="width: 40px">No</th>
                <th style="width: 75px">SKU</th>
                <th style="min-width: 200px">Nama Barang</th>
                <th class="tc" style="width: 65px">Satuan</th>
                <th class="tc" style="width: 130px">Expired</th>
                <th style="width: 135px">ID Batch</th>
                <th class="tr" style="width: 85px">Qty</th>
                <th v-if="!isEdit" style="min-width: 170px">No. Faktur Asal</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(r, idx) in bpbItems"
                :key="`${r.brgKode}-${r.expired}-${r.idBatch}-${idx}`"
              >
                <td class="tc">{{ idx + 1 }}</td>
                <td class="mono">{{ r.brgKode }}</td>
                <td>{{ r.brgNama }}</td>
                <td class="tc">{{ r.satuan }}</td>
                <td class="tc">
                  <input v-if="!isEdit" v-model="r.expired" type="date" class="cell-inp" />
                  <span v-else>{{ r.expired || "-" }}</span>
                </td>
                <td>
                  <input v-if="!isEdit" v-model="r.idBatch" type="text" maxlength="50" class="cell-inp" />
                  <span v-else class="mono">{{ r.idBatch || "-" }}</span>
                </td>
                <td class="tr bold">{{ fmtQty(r.qtyNeto) }}</td>
                <td v-if="!isEdit" class="mono dim">{{ r.fpNomors.join(", ") }}</td>
              </tr>
              <tr v-if="!bpbItems.length">
                <td :colspan="isEdit ? 7 : 8" class="empty-row">Belum ada baris detail BPB.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </fieldset>
    </div>
  </BaseForm>

  <!-- SearchModal Supplier -->
  <SearchModal
    v-model="showSupplierModal"
    title="Pilih Supplier"
    :items="supplierOptions"
    :loading="supplierLoading"
    :columns="[
      { key: 'kode', title: 'Kode', width: '110px' },
      { key: 'nama', title: 'Nama Supplier' },
      { key: 'izinStatus', title: 'Status Izin', width: '165px' },
    ]"
    :server-search="true"
    search-placeholder="Cari supplier..."
    @search="searchSupplier"
    @select="selectSupplier"
  />
</template>

<style scoped>
.gen-page {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  height: 100%;
  overflow-y: auto;
  background: #f8fafc;
}
.warn-box {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 6px;
  padding: 7px 10px;
  background: #fee2e2;
  border: 1px solid #ef4444;
  color: #991b1b;
  font-size: 12px;
}
.info-box {
  padding: 8px 10px;
  background: #e0f2fe;
  border: 1px solid #38bdf8;
  color: #075985;
  font-size: 12px;
}
.group-box {
  border: 1px solid var(--ds-border, #a0aab8);
  background: #ffffff;
  padding: 8px 10px;
}
.group-box legend {
  font-size: 11px;
  font-weight: 700;
  color: var(--ds-primary, #0284c7);
  padding: 0 6px;
  text-transform: uppercase;
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 16px;
}
.form-grid.three-col {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.field-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.field-label {
  width: 95px;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  color: #374151;
}
.field-input {
  flex: 1;
  min-width: 0;
  height: 26px;
  border: 1px solid var(--ds-border, #a0aab8);
  padding: 0 6px;
  font-size: 12px;
  background: #fff;
  outline: none;
}
.field-input.readonly {
  background: #f3f4f6;
}
.search-wrap,
.date-range {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
}
.btn-search {
  width: 28px;
  height: 26px;
  background: var(--ds-primary, #0284c7);
  color: #fff;
  border: 1px solid var(--ds-primary-dark, #0369a1);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.btn-load {
  height: 26px;
  padding: 0 10px;
  background: var(--ds-primary, #0284c7);
  color: #fff;
  border: 1px solid var(--ds-primary-dark, #0369a1);
  font-size: 11px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  white-space: nowrap;
}
.sep {
  font-size: 11px;
  color: #6b7280;
}
.req {
  color: #dc2626;
}
.check-lbl {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #1f2937;
}
.tbl-wrap {
  max-height: 260px;
  overflow: auto;
  border: 1px solid var(--ds-border, #a0aab8);
}
.grid-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11.5px;
}
.grid-table thead tr {
  background: var(--ds-primary, #0284c7);
  color: #fff;
}
.grid-table th {
  padding: 5px 6px;
  text-align: left;
  font-size: 10.5px;
  font-weight: 700;
  white-space: nowrap;
}
.grid-table td {
  padding: 4px 6px;
  border-bottom: 1px solid #e5e7eb;
  vertical-align: middle;
}
.cell-inp {
  width: 100%;
  height: 22px;
  border: 1px solid var(--ds-border, #a0aab8);
  padding: 0 4px;
  font-size: 11px;
}
.totals-bar {
  display: flex;
  justify-content: flex-end;
  gap: 20px;
  padding: 6px 2px 0;
  font-size: 12px;
}
.tc { text-align: center !important; }
.tr { text-align: right !important; font-variant-numeric: tabular-nums; }
.mono { font-family: monospace; }
.bold { font-weight: 700; }
.dim { color: #6b7280; font-size: 10.5px; }
.accent { color: var(--ds-primary, #0284c7); }
.empty-row {
  text-align: center !important;
  color: #9ca3af;
  font-style: italic;
  padding: 14px !important;
}
</style>
