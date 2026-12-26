-- Tabel Master Setting Harga Jual
CREATE TABLE IF NOT EXISTS `tsettingharga` (
  `sh_id` INT(11) NOT NULL AUTO_INCREMENT,
  `sh_kode` VARCHAR(20) NOT NULL,
  `sh_nama` VARCHAR(50) NOT NULL,
  `sh_operasi` ENUM('KALI', 'BAGI') NOT NULL DEFAULT 'KALI',
  `sh_nilai` DECIMAL(12,6) NOT NULL,
  `sh_pembulatan` INT(11) NOT NULL DEFAULT 0,
  `date_create` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `user_create` VARCHAR(20) DEFAULT NULL,
  PRIMARY KEY (`sh_id`),
  UNIQUE KEY `uq_settingharga_kode` (`sh_kode`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Seed contoh setting harga A - F (idempotent)
INSERT IGNORE INTO `tsettingharga`
  (`sh_kode`, `sh_nama`, `sh_operasi`, `sh_nilai`, `sh_pembulatan`, `user_create`)
VALUES
  ('HARGA_A', 'Harga A', 'KALI', 1.200000, 0,   'admin'),
  ('HARGA_B', 'Harga B', 'KALI', 1.300000, 0,   'admin'),
  ('HARGA_C', 'Harga C', 'KALI', 1.260000, 0,   'admin'),
  ('HARGA_D', 'Harga D', 'KALI', 1.320000, 0,   'admin'),
  ('HARGA_E', 'Harga E', 'BAGI', 0.760000, 100, 'admin'),
  ('HARGA_F', 'Harga F', 'BAGI', 0.665000, 100, 'admin');

-- Registrasi Menu Setting Harga di bawah grup Daftar (men_parent_id = 5)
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
  'frmSettingHarga',
  'Setting Harga Jual',
  1,
  'dxSettingHarga',
  'SettingHarga1',
  'Setting Harga',
  NULL,
  '/daftar/setting-harga',
  5,
  NULL,
  11,
  'daftar/SettingHargaView'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM tmenu WHERE men_route = '/daftar/setting-harga'
);

SET @menu_id := (SELECT MEN_ID FROM tmenu WHERE men_route = '/daftar/setting-harga' LIMIT 1);

-- Salin hak akses dari menu Outlet (5)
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
