-- Migration: Tambahkan kolom so_cont_id pada tabel tso_hdr
ALTER TABLE `tso_hdr`
  ADD COLUMN IF NOT EXISTS `so_cont_id` INT(11) NULL DEFAULT NULL COMMENT 'Relasi opsional ke tcontact.cont_id';
