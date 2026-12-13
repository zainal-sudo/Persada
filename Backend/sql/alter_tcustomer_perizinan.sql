-- =============================================================================
-- Migration: Tambah 6 kolom perizinan pada tabel tcustomer
-- Idempotent (aman dijalankan berulang kali)
-- =============================================================================

ALTER TABLE tcustomer
  ADD COLUMN IF NOT EXISTS cus_no_sipnap VARCHAR(20) NULL DEFAULT NULL COMMENT 'No. SIPNAP',
  ADD COLUMN IF NOT EXISTS cus_no_sia VARCHAR(20) NULL DEFAULT NULL COMMENT 'No. Izin SIA/SIOP',
  ADD COLUMN IF NOT EXISTS cus_masa_sia DATE NULL DEFAULT NULL COMMENT 'Masa berlaku SIA/SIOP',
  ADD COLUMN IF NOT EXISTS cus_nama_apj VARCHAR(20) NULL DEFAULT NULL COMMENT 'Nama APJ',
  ADD COLUMN IF NOT EXISTS cus_no_sipa VARCHAR(20) NULL DEFAULT NULL COMMENT 'No. SIPA APJ',
  ADD COLUMN IF NOT EXISTS cus_masa_sipa DATE NULL DEFAULT NULL COMMENT 'Masa berlaku SIPA';
