-- Migration: Tambah kolom brg_bpom (VARCHAR(50)) pada tabel tbarang
ALTER TABLE `tbarang`
  ADD COLUMN IF NOT EXISTS `brg_bpom` VARCHAR(50) NULL DEFAULT '';
