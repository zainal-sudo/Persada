-- =============================================================================
-- Migration: POC Generate PO & BPB Konsinyasi
-- 1. Tambah kolom fpd_po_nomor pada tfp_dtl sebagai penanda anti-duplikasi
-- 2. Daftarkan menu "Generate PO & BPB Konsinyasi" di grup Pembelian (MP_ID = 14)
-- Idempotent (aman dijalankan berulang kali)
-- =============================================================================

-- 1. Kolom penanda di tfp_dtl
ALTER TABLE tfp_dtl
  ADD COLUMN IF NOT EXISTS fpd_po_nomor VARCHAR(30) NULL DEFAULT NULL COMMENT 'Nomor PO hasil generate penjualan konsinyasi';

-- 2. Daftarkan menu baru di grup Pembelian (men_parent_id = 14)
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
  'frmGenPoBpbKonsinyasi',
  'Generate PO & BPB Konsinyasi',
  1,
  'dxGenPoBpbKonsinyasi',
  'GeneratePoBpbKonsinyasi1',
  'Generate PO & BPB Konsinyasi',
  'pi pi-sync',
  '/pembelian/generate-po-bpb-konsinyasi',
  14,
  NULL,
  6,
  'pembelian/GeneratePoBpbKonsinyasiView'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM tmenu WHERE men_route = '/pembelian/generate-po-bpb-konsinyasi'
);

-- 3. Salin hak akses dari menu Purchase Order (MEN_ID = 102) + pastikan admin & FINANCE ada
SET @menu_id := (SELECT MEN_ID FROM tmenu WHERE men_route = '/pembelian/generate-po-bpb-konsinyasi' LIMIT 1);

INSERT INTO thakuser (HAK_USER_KODE, HAK_MEN_ID, hak_men_insert, hak_men_edit, hak_men_delete)
SELECT h.HAK_USER_KODE, @menu_id, h.hak_men_insert, h.hak_men_edit, h.hak_men_delete
FROM thakuser h
WHERE h.HAK_MEN_ID = 102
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
