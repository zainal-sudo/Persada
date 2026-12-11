-- =============================================================================
-- Migration: Daftarkan menu "Laporan Tracking Faktur" di grup Laporan (MP_ID = 11)
-- Idempotent (aman dijalankan berulang kali)
-- =============================================================================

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
  'frmLapTrackingFaktur',
  'Laporan Tracking Faktur',
  1,
  'dxLapTrackingFaktur',
  'LapTrackingFaktur1',
  'Laporan Tracking Faktur',
  NULL,
  '/laporan/tracking-faktur',
  0,
  11,
  27,
  'laporan/TrackingFakturView'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM tmenu WHERE men_route = '/laporan/tracking-faktur'
);

SET @menu_id := (SELECT MEN_ID FROM tmenu WHERE men_route = '/laporan/tracking-faktur' LIMIT 1);

-- Salin hak akses dari menu List Penjualan per Faktur (MEN_ID = 32)
INSERT INTO thakuser (HAK_USER_KODE, HAK_MEN_ID, hak_men_insert, hak_men_edit, hak_men_delete)
SELECT h.HAK_USER_KODE, @menu_id, h.hak_men_insert, h.hak_men_edit, h.hak_men_delete
FROM thakuser h
WHERE h.HAK_MEN_ID = 32
  AND @menu_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM thakuser x
    WHERE x.HAK_USER_KODE = h.HAK_USER_KODE AND x.HAK_MEN_ID = @menu_id
  );

-- Pastikan user admin & FINANCE memiliki hak akses menu ini
INSERT INTO thakuser (HAK_USER_KODE, HAK_MEN_ID, hak_men_insert, hak_men_edit, hak_men_delete)
SELECT u.USER_KODE, @menu_id, 'N', 'N', 'N'
FROM tuser u
WHERE u.USER_KODE IN ('admin', 'FINANCE')
  AND @menu_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM thakuser x
    WHERE x.HAK_USER_KODE = u.USER_KODE AND x.HAK_MEN_ID = @menu_id
  );
