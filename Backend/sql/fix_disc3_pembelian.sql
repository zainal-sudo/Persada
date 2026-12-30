-- =============================================================
-- Perbaikan dukungan diskon item 3 tingkat (invd_discpr, invd_discpr2, invd_discpr3)
-- pada trigger tinv_dtl_after_insert & stored procedure jurnal_inv / preview_jurnal_bulanan.
-- Idempoten: aman dijalankan ulang.
-- =============================================================

DROP TRIGGER IF EXISTS tinv_dtl_after_insert;
CREATE TRIGGER tinv_dtl_after_insert AFTER INSERT ON tinv_dtl
FOR EACH ROW
BEGIN
  DECLARE atotaldiscfaktur, adiscperitem DOUBLE;
  DECLARE ahargapokok DOUBLE;
  DECLARE anilai DOUBLE;
  DECLARE anoreferensi VARCHAR(20);
  DECLARE agudang VARCHAR(10);
  DECLARE atanggal DATE;

  SELECT inv_bpb_nomor, bpb_gdg_kode, inv_tanggal
    INTO anoreferensi, agudang, atanggal
    FROM tinv_hdr
    INNER JOIN tbpb_hdr ON inv_bpb_nomor = bpb_nomor AND inv_nomor = NEW.invd_inv_nomor;

  SELECT (((inv_amount - inv_taxamount) + inv_disc_faktur) / (100 - inv_disc_fakturpr) * 100),
         (inv_amount - inv_taxamount) - (((inv_amount - inv_taxamount) + inv_disc_faktur) / (100 - inv_disc_fakturpr) * 100)
    INTO anilai, atotaldiscfaktur
    FROM tinv_hdr
   WHERE inv_nomor = NEW.INVD_INV_NOMOR;

  SET ahargapokok = NEW.invd_harga
    * (100 - IFNULL(NEW.invd_discpr, 0)) / 100
    * (100 - IFNULL(NEW.invd_discpr2, 0)) / 100
    * (100 - IFNULL(NEW.invd_discpr3, 0)) / 100;

  INSERT INTO tmasterstok
    (mst_brg_kode, mst_gdg_kode, mst_stok_in, mst_stok_out, mst_expired_date,
     mst_noreferensi, mst_hargabeli, mst_tanggal, mst_idbatch)
  VALUES
    (NEW.invd_brg_kode, agudang, NEW.invd_qty, 0, NEW.invd_expired,
     anoreferensi, ahargapokok, atanggal, IFNULL(NEW.invd_idbatch, ''))
  ON DUPLICATE KEY UPDATE tmasterstok.mst_hargabeli = ahargapokok;

  UPDATE tbarang
     SET brg_stok = brg_stok + NEW.invd_qty
   WHERE brg_kode = NEW.invd_brg_kode;

  IF ahargapokok > 1 THEN
    UPDATE tbarang
       SET brg_hrgbeli = ahargapokok, brg_lastcost = ahargapokok
     WHERE brg_kode = NEW.invd_brg_kode;
  END IF;
END;
