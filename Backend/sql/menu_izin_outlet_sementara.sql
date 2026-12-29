-- =============================================================================
-- Migration: Tambah cus_masa_sementara & cus_alasan_perpanjangan pada tcustomer
-- dan daftarkan menu 'Izin Outlet Sementara' di bawah grup Daftar (men_parent_id = 5)
-- Idempotent (aman dijalankan berulang kali)
-- =============================================================================

ALTER TABLE tcustomer
  ADD COLUMN IF NOT EXISTS cus_masa_sementara DATE NULL DEFAULT NULL COMMENT 'Batas tanggal perpanjangan izin sementara',
  ADD COLUMN IF NOT EXISTS cus_alasan_perpanjangan VARCHAR(100) NULL DEFAULT NULL COMMENT 'Alasan perpanjangan izin sementara';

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
  'frmIzinOutletSementara',
  'Izin Outlet Sementara',
  1,
  'dxIzinOutletSementara',
  'IzinOutletSementara1',
  'Izin Outlet Sementara',
  NULL,
  '/daftar/izin-outlet-sementara',
  5,
  NULL,
  12,
  'daftar/IzinOutletSementaraView'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM tmenu WHERE men_route = '/daftar/izin-outlet-sementara'
);

SET @menu_id := (SELECT MEN_ID FROM tmenu WHERE men_route = '/daftar/izin-outlet-sementara' LIMIT 1);

INSERT INTO thakuser (HAK_USER_KODE, HAK_MEN_ID, hak_men_insert, hak_men_edit, hak_men_delete)
SELECT h.HAK_USER_KODE, @menu_id, h.hak_men_insert, h.hak_men_edit, h.hak_men_delete
FROM thakuser h
WHERE h.HAK_MEN_ID = 5
  AND @menu_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM thakuser x
    WHERE x.HAK_USER_KODE = h.HAK_USER_KODE AND x.HAK_MEN_ID = @menu_id
  );

INSERT INTO thakuser (HAK_USER_KODE, HAK_MEN_ID, hak_men_insert, hak_men_edit, hak_men_delete)
SELECT u.USER_KODE, @menu_id, 'Y', 'Y', 'Y'
FROM tuser u
WHERE u.USER_KODE IN ('admin', 'FINANCE')
  AND @menu_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM thakuser x
    WHERE x.HAK_USER_KODE = u.USER_KODE AND x.HAK_MEN_ID = @menu_id
  );
