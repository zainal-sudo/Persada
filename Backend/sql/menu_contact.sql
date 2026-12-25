-- =============================================================================
-- Migration: Buat tabel tcontact, tcustomercontact, dan daftarkan menu Contact
-- Catatan: cc_cust_id bertipe VARCHAR(20) mengikuti tcustomer.Cus_kode (char(20))
-- Idempotent (aman dijalankan berulang kali)
-- =============================================================================

CREATE TABLE IF NOT EXISTS tcontact (
  cont_id INT NOT NULL AUTO_INCREMENT,
  cont_nama VARCHAR(50) NOT NULL,
  cont_alamat VARCHAR(100) NULL DEFAULT NULL,
  PRIMARY KEY (cont_id)
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

CREATE TABLE IF NOT EXISTS tcustomercontact (
  cc_id INT NOT NULL AUTO_INCREMENT,
  cc_cust_id VARCHAR(20) NOT NULL COMMENT 'Relasi ke tcustomer.Cus_kode (char(20))',
  cc_cont_id INT NOT NULL COMMENT 'Relasi ke tcontact.cont_id',
  PRIMARY KEY (cc_id),
  UNIQUE KEY uq_customer_contact (cc_cust_id, cc_cont_id),
  KEY idx_cc_cont_id (cc_cont_id)
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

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
  'frmContact',
  'Master Contact',
  1,
  'dxContact',
  'Contact1',
  'Contact',
  NULL,
  '/daftar/contact',
  5,
  NULL,
  10,
  'daftar/ContactView'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM tmenu WHERE men_route = '/daftar/contact'
);

SET @menu_id := (SELECT MEN_ID FROM tmenu WHERE men_route = '/daftar/contact' LIMIT 1);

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
