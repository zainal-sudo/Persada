-- =============================================================================
-- Migration: Tambah kolom cus_sls_kode pada tabel tcustomer (relasi ke tsalesman.sls_kode)
-- Idempotent (aman dijalankan berulang kali)
-- =============================================================================

ALTER TABLE tcustomer
  ADD COLUMN IF NOT EXISTS cus_sls_kode VARCHAR(10) NULL DEFAULT NULL COMMENT 'Kode Area (tsalesman.sls_kode)' AFTER cus_ray_kode;
