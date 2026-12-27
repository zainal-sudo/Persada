-- =============================================================================
-- Migration: Rename Divisi -> Principal (table, columns, and menu)
-- Idempotent (aman dijalankan pada DB yang belum dimigrasi)
-- =============================================================================

-- 1. Rename tabel tdivisi -> tprincipal
RENAME TABLE `tdivisi` TO `tprincipal`;

-- 2. Rename kolom pada tprincipal
ALTER TABLE `tprincipal`
  CHANGE COLUMN `div_kode` `prc_kode` CHAR(10) NOT NULL,
  CHANGE COLUMN `div_nama` `prc_nama` VARCHAR(100) NOT NULL,
  CHANGE COLUMN `div_prefix` `prc_prefix` CHAR(3) NULL DEFAULT '';

-- 3. Rename kolom relasi pada tabel transaksi & master
ALTER TABLE `tbarang`
  CHANGE COLUMN `brg_div_kode` `brg_prc_kode` CHAR(3) NULL DEFAULT NULL;

ALTER TABLE `tformasi`
  CHANGE COLUMN `tf_divisi` `tf_principal` VARCHAR(50) NOT NULL DEFAULT '';

ALTER TABLE `tso_hdr`
  CHANGE COLUMN `so_div_kode` `so_prc_kode` CHAR(3) NULL DEFAULT NULL;

-- 4. Update menu di tmenu
UPDATE `tmenu`
SET
  `MEN_NAMA` = 'ufrmMasterPrincipal',
  `MEN_KETERANGAN` = 'Master Principal',
  `men_menu_name` = 'dxPrincipal',
  `men_menu_name2` = 'Principal1',
  `MEN_NAMA2` = 'Master Principal',
  `men_route` = '/daftar/principal',
  `men_view` = 'daftar/PrincipalView'
WHERE `men_route` = '/daftar/divisi' OR `MEN_NAMA` = 'ufrmMasterDivisi';
