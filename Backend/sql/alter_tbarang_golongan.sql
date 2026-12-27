-- Migration: Tambah kolom brg_golongan (VARCHAR(30)) pada tabel tbarang
ALTER TABLE `tbarang`
  ADD COLUMN IF NOT EXISTS `brg_golongan` VARCHAR(30) NULL DEFAULT '';

-- Isi data awal brg_golongan dari nama kategori (tkategori.ktg_nama)
UPDATE `tbarang` b
INNER JOIN `tkategori` k ON k.`ktg_kode` = b.`brg_ktg_kode`
SET b.`brg_golongan` = LEFT(TRIM(IFNULL(k.`ktg_nama`, '')), 30)
WHERE b.`brg_golongan` IS NULL OR b.`brg_golongan` = '';
