<script setup lang="ts">
import { computed } from "vue";
import type { SettingHargaOption } from "@/api/penjualan/soFormApi";

const props = defineProps<{
  modelValue: boolean;
  brgNama: string;
  loading: boolean;
  hargaDasar: number;
  sumberHargaDasar: string;
  options: SettingHargaOption[];
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "select", hargaJual: number, option: SettingHargaOption): void;
}>();

const fmt = (n: number) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(Number(n) || 0);

const hitungHarga = (opt: SettingHargaOption) => {
  const dasar = Number(props.hargaDasar) || 0;
  const nilai = Number(opt.nilai) || 0;
  const bulat = Number(opt.pembulatan) || 0;
  if (dasar <= 0 || nilai <= 0) return 0;

  const raw = opt.operasi === "BAGI" ? dasar / nilai : dasar * nilai;
  if (bulat > 0) {
    return Math.ceil(raw / bulat) * bulat;
  }
  return Math.round(raw * 100) / 100;
};

const computedRows = computed(() =>
  props.options.map((opt) => ({
    opt,
    hargaJual: hitungHarga(opt),
  }))
);

const sumberLabel = computed(() => {
  if (props.sumberHargaDasar === "tinv_dtl") return "Harga beli tertinggi (riwayat pembelian)";
  if (props.sumberHargaDasar === "tbarang") return "Harga beli master barang (belum ada riwayat pembelian)";
  return "Belum ada harga beli";
});

const onPick = (row: { opt: SettingHargaOption; hargaJual: number }) => {
  emit("select", row.hargaJual, row.opt);
  emit("update:modelValue", false);
};
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="640"
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="false">
      <v-card-title
        class="d-flex align-center pa-3"
        style="font-size: 13px; font-weight: 700; border-top: 3px solid var(--ds-primary, #0284c7);"
      >
        Pilih Setting Harga{{ brgNama ? ` — ${brgNama}` : "" }}
      </v-card-title>
      <v-card-text class="pa-3 pt-1">
        <div class="sh-info-bar">
          <div>
            <span class="sh-info-label">Harga Dasar:</span>
            <strong class="sh-info-val">Rp {{ fmt(hargaDasar) }}</strong>
          </div>
          <span class="sh-info-src">{{ sumberLabel }}</span>
        </div>

        <div v-if="loading" class="sh-loading">Memuat setting harga...</div>
        <div v-else class="sh-tbl-wrap">
          <table class="sh-tbl">
            <thead>
              <tr>
                <th>Setting Harga</th>
                <th class="tr">Harga Jual</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in computedRows"
                :key="row.opt.id"
                class="sh-row"
                @click="onPick(row)"
              >
                <td>
                  <strong>{{ row.opt.nama }}</strong>
                  <span class="sh-kode">({{ row.opt.kode }})</span>
                </td>
                <td class="tr sh-harga">Rp {{ fmt(row.hargaJual) }}</td>
              </tr>
              <tr v-if="!computedRows.length">
                <td colspan="2" class="sh-empty">
                  Belum ada data setting harga. Tambahkan di menu Daftar → Setting Harga.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </v-card-text>
      <v-card-actions class="pa-2" style="border-top: 1px solid var(--ds-border, #a0aab8);">
        <v-spacer />
        <v-btn variant="text" size="small" @click="emit('update:modelValue', false)">Tutup</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.sh-info-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  padding: 6px 10px;
  margin-bottom: 8px;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  font-size: 12px;
}
.sh-info-label {
  color: #0369a1;
  margin-right: 6px;
}
.sh-info-val {
  color: #0c4a6e;
}
.sh-info-src {
  font-size: 11px;
  color: #64748b;
}
.sh-loading {
  text-align: center;
  padding: 24px;
  font-size: 12px;
  color: #6b7280;
}
.sh-tbl-wrap {
  max-height: 320px;
  overflow-y: auto;
  border: 1px solid var(--ds-border, #a0aab8);
}
.sh-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.sh-tbl thead tr {
  background: var(--ds-primary, #0284c7);
  color: #ffffff;
}
.sh-tbl th {
  padding: 6px 8px;
  text-align: left;
  font-size: 11px;
  font-weight: 700;
}
.sh-tbl td {
  padding: 6px 8px;
  border-bottom: 1px solid #e5e7eb;
}
.sh-row {
  cursor: pointer;
}
.sh-row:hover {
  background: #e0f2fe;
}
.sh-kode {
  margin-left: 5px;
  font-size: 11px;
  color: #6b7280;
}
.sh-rumus {
  font-family: monospace;
  font-size: 11px;
  color: #0369a1;
  background: #f0f9ff;
  padding: 2px 5px;
  border-radius: 3px;
}
.sh-harga {
  font-weight: 700;
  color: #15803d;
}
.tr {
  text-align: right !important;
}
.sh-empty {
  text-align: center;
  color: #9ca3af;
  font-style: italic;
  padding: 18px !important;
}
</style>
