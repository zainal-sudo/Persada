-- =============================================================================
-- Migration: Perluas PRIMARY KEY tbpb_dtl agar menyertakan bpbd_idbatch
-- sehingga SKU + Expired sama dengan ID Batch berbeda bisa disimpan terpisah.
-- =============================================================================

ALTER TABLE tbpb_dtl
  DROP PRIMARY KEY,
  ADD PRIMARY KEY (bpbd_bpb_nomor, bpbd_brg_kode, bpbd_tgl_expired, bpbd_idbatch);
