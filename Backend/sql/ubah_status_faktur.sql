-- =============================================================================
-- Migration: Tambah kolom fp_sp_kembali & fp_faktur_kembali pada tfp_hdr
--            dan daftarkan menu "Ubah Status Faktur"
-- Nilai kolom: 0 = Belum, 1 = Sudah
-- Idempotent (aman dijalankan berulang kali)
-- =============================================================================

-- 1. Tambah 2 kolom INT pada tabel tfp_hdr
ALTER TABLE tfp_hdr
  ADD COLUMN IF NOT EXISTS fp_sp_kembali INT NOT NULL DEFAULT 0 COMMENT 'Surat Penawaran Kembali (0=Belum, 1=Sudah)' AFTER fp_iskembali,
  ADD COLUMN IF NOT EXISTS fp_faktur_kembali INT NOT NULL DEFAULT 0 COMMENT 'Faktur Kembali (0=Belum, 1=Sudah)' AFTER fp_sp_kembali;

-- 2. Daftarkan menu "Ubah Status Faktur" di grup Penjualan (men_parent_id = 7)
SET @next_men_id := (SELECT COALESCE(MAX(MEN_ID), 0) + 1 FROM tmenu);

INSERT INTO tmenu (
  MEN_ID,
  MEN_NAMA,
  MEN_KETERANGAN,
  men_modul,
  men_menu_name,
  men_menu_name2,
  MEN_NAMA2,
  men_icon,
  men_route,
  men_parent_id,
  men_parent_id2,
  men_order,
  men_view
)
SELECT
  @next_men_id,
  'frmUbahStatusFaktur',
  'Ubah Status Faktur',
  1,
  'dxUbahStatusFaktur',
  'UbahStatusFaktur1',
  'Ubah Status Faktur',
  'pi pi-check-square',
  '/penjualan/ubah-status-faktur',
  7,
  NULL,
  12,
  'penjualan/UbahStatusFakturView'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM tmenu WHERE men_route = '/penjualan/ubah-status-faktur'
);

-- 3. Salin hak akses dari menu Faktur Penjualan (MEN_ID = 19) + pastikan admin & FINANCE ada
SET @menu_id := (SELECT MEN_ID FROM tmenu WHERE men_route = '/penjualan/ubah-status-faktur' LIMIT 1);

INSERT INTO thakuser (HAK_USER_KODE, HAK_MEN_ID, hak_men_insert, hak_men_edit, hak_men_delete)
SELECT h.HAK_USER_KODE, @menu_id, h.hak_men_insert, h.hak_men_edit, h.hak_men_delete
FROM thakuser h
WHERE h.HAK_MEN_ID = 19
  AND @menu_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM thakuser x
    WHERE x.HAK_USER_KODE = h.HAK_USER_KODE AND x.HAK_MEN_ID = @menu_id
  );

INSERT INTO thakuser (HAK_USER_KODE, HAK_MEN_ID, hak_men_insert, hak_men_edit, hak_men_delete)
SELECT u.USER_KODE, @menu_id, 'Y', 'Y', 'N'
FROM tuser u
WHERE u.USER_KODE IN ('admin', 'FINANCE')
  AND @menu_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM thakuser x
    WHERE x.HAK_USER_KODE = u.USER_KODE AND x.HAK_MEN_ID = @menu_id
  );
