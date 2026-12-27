-- Migration: Tambah kolom prc_isdefault pada tprincipal & ubah nama menu menjadi 'Principal'
ALTER TABLE `tprincipal`
  ADD COLUMN IF NOT EXISTS `prc_isdefault` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Principal default pada modul penjualan (1=Ya, 0=Tidak)';

UPDATE `tmenu`
SET `MEN_NAMA2` = 'Principal',
    `MEN_KETERANGAN` = 'Principal'
WHERE `men_route` = '/daftar/principal';
