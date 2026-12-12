-- =============================================================================
-- Migration: Tambah 9 kolom izin & catatan pada tabel tsupplier
-- Idempotent (aman dijalankan berulang kali)
-- =============================================================================

ALTER TABLE tsupplier
  ADD COLUMN IF NOT EXISTS sup_no_ipak VARCHAR(20) NULL DEFAULT NULL COMMENT 'No. Izin IPAK/IDAK',
  ADD COLUMN IF NOT EXISTS sup_no_pbf VARCHAR(20) NULL DEFAULT NULL COMMENT 'No. Izin PBF',
  ADD COLUMN IF NOT EXISTS sup_masa_pbf DATE NULL DEFAULT NULL COMMENT 'Masa Berlaku Izin PBF',
  ADD COLUMN IF NOT EXISTS sup_no_cdob VARCHAR(20) NULL DEFAULT NULL COMMENT 'No. Izin CDOB/CDAKB',
  ADD COLUMN IF NOT EXISTS sup_masa_cdob DATE NULL DEFAULT NULL COMMENT 'Masa Berlaku Izin CDOB/CDAKB',
  ADD COLUMN IF NOT EXISTS sup_nama_apj VARCHAR(20) NULL DEFAULT NULL COMMENT 'Nama APJ',
  ADD COLUMN IF NOT EXISTS sup_no_sipa VARCHAR(20) NULL DEFAULT NULL COMMENT 'No. SIPA',
  ADD COLUMN IF NOT EXISTS sup_masa_sipa DATE NULL DEFAULT NULL COMMENT 'Masa Berlaku SIPA',
  ADD COLUMN IF NOT EXISTS sup_catatan VARCHAR(100) NULL DEFAULT NULL COMMENT 'Catatan';
