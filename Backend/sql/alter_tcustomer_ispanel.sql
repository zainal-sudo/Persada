-- =============================================================================
-- Migration: Tambah kolom cus_ispanel (BOOLEAN) pada tabel tcustomer
-- Idempotent (aman dijalankan berulang kali)
-- =============================================================================

ALTER TABLE tcustomer
  ADD COLUMN IF NOT EXISTS cus_ispanel BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Status Outlet Panel (1=Ya, 0=Tidak)';
