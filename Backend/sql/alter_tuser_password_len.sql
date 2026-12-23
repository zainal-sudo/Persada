-- =============================================================================
-- Migration: Perluas kolom USER_PASSWORD pada tuser menjadi VARCHAR(255)
-- agar hash bcryptjs (60 karakter) tidak terpotong di varchar(40).
-- =============================================================================

ALTER TABLE tuser
  MODIFY COLUMN USER_PASSWORD VARCHAR(255) NULL DEFAULT NULL;
