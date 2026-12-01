-- =============================================================
-- Menu: Laporan Penjualan Barang Konsinyasi (grup "Laporan")
-- Merujuk menu List Jual per Item (/penjualan/list-jual-per-item)
--
-- Jalankan per database cabang (dan database pusat bila perlu).
-- Idempoten: aman diulang.
-- =============================================================

SET @ref_menu    := (SELECT MEN_ID         FROM tmenu WHERE men_route = '/penjualan/list-jual-per-item' LIMIT 1);
SET @ref_parent  := (SELECT men_parent_id  FROM tmenu WHERE men_route = '/penjualan/list-jual-per-item' LIMIT 1);
SET @ref_parent2 := (SELECT men_parent_id2 FROM tmenu WHERE men_route = '/penjualan/list-jual-per-item' LIMIT 1);
SET @ref_order   := (SELECT IFNULL(MAX(men_order), 0) FROM tmenu WHERE men_parent_id2 = @ref_parent2);

SET @menu_id := (SELECT MEN_ID FROM tmenu WHERE men_route = '/laporan/penjualan-konsinyasi' LIMIT 1);
SET @next_id := (SELECT IFNULL(MAX(MEN_ID), 0) + 1 FROM tmenu);

INSERT INTO tmenu
  (MEN_ID, MEN_NAMA, MEN_KETERANGAN, MEN_NAMA2, men_route, men_icon,
   men_parent_id, men_parent_id2, men_order, men_view, men_modul)
SELECT @next_id,
       'frmLapJualKonsinyasi',
       'Laporan Penjualan Konsinyasi',
       'Laporan Penjualan Barang Konsinyasi',
       '/laporan/penjualan-konsinyasi',
       'pi pi-box',
       @ref_parent,
       @ref_parent2,
       @ref_order + 1,
       'laporan/PenjualanKonsinyasiView',
       1
 WHERE @menu_id IS NULL AND @ref_parent2 IS NOT NULL;

SET @menu_id := (SELECT MEN_ID FROM tmenu WHERE men_route = '/laporan/penjualan-konsinyasi' LIMIT 1);

UPDATE tmenu
   SET MEN_NAMA2      = 'Laporan Penjualan Barang Konsinyasi',
       MEN_KETERANGAN = 'Laporan Penjualan Konsinyasi',
       men_view       = 'laporan/PenjualanKonsinyasiView'
 WHERE men_route = '/laporan/penjualan-konsinyasi';

-- Samakan hak akses dengan menu acuan (List Jual per Item)
INSERT INTO thakuser (HAK_USER_KODE, HAK_MEN_ID, hak_men_insert, hak_men_edit, hak_men_delete)
SELECT h.HAK_USER_KODE, @menu_id, h.hak_men_insert, h.hak_men_edit, h.hak_men_delete
  FROM thakuser h
 WHERE h.HAK_MEN_ID = @ref_menu
   AND @menu_id IS NOT NULL
   AND NOT EXISTS (
     SELECT 1 FROM thakuser x
      WHERE x.HAK_USER_KODE = h.HAK_USER_KODE
        AND x.HAK_MEN_ID = @menu_id
   );

-- Verifikasi
SELECT MEN_ID, MEN_NAMA, MEN_KETERANGAN, MEN_NAMA2, men_route, men_parent_id, men_parent_id2, men_order, men_view, men_modul
  FROM tmenu
 WHERE men_route IN ('/penjualan/list-jual-per-item', '/laporan/penjualan-konsinyasi');

SELECT HAK_USER_KODE, HAK_MEN_ID, hak_men_insert, hak_men_edit, hak_men_delete
  FROM thakuser
 WHERE HAK_MEN_ID = @menu_id;
