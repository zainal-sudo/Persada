-- =============================================================================
-- Migration: Tambah 5 kolom dokumen BLOB perizinan pada tabel tcustomer
-- Tipe LONGBLOB agar mendukung file hingga 5 MB (PDF, JPG, PNG, WEBP)
-- Idempotent (aman dijalankan berulang kali)
-- =============================================================================

ALTER TABLE tcustomer
  ADD COLUMN IF NOT EXISTS cus_blob_sia LONGBLOB NULL DEFAULT NULL COMMENT 'Dokumen SIA/SIOP',
  ADD COLUMN IF NOT EXISTS cus_blob_sipa LONGBLOB NULL DEFAULT NULL COMMENT 'Dokumen SIPA/APJ',
  ADD COLUMN IF NOT EXISTS cus_blob_spesimen LONGBLOB NULL DEFAULT NULL COMMENT 'Dokumen Spesimen',
  ADD COLUMN IF NOT EXISTS cus_blob_npwp LONGBLOB NULL DEFAULT NULL COMMENT 'Dokumen NPWP',
  ADD COLUMN IF NOT EXISTS cus_blob_ktp LONGBLOB NULL DEFAULT NULL COMMENT 'Dokumen KTP';
