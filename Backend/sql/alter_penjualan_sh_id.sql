-- Tambahkan kolom ID setting harga pada detail penjualan (SO & FP)
ALTER TABLE `tso_dtl`
  ADD COLUMN IF NOT EXISTS `sod_sh_id` INT(11) NULL DEFAULT NULL COMMENT 'Relasi opsional ke tsettingharga.sh_id';

ALTER TABLE `tfp_dtl`
  ADD COLUMN IF NOT EXISTS `fpd_sh_id` INT(11) NULL DEFAULT NULL COMMENT 'Relasi opsional ke tsettingharga.sh_id';
