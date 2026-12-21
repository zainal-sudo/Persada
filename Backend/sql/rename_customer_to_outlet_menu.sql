-- =============================================================================
-- Migration: Ubah caption menu 'Customer' menjadi 'Outlet' di tabel tmenu
-- Idempotent (aman dijalankan berulang kali)
-- =============================================================================

UPDATE tmenu
SET MEN_KETERANGAN = 'Master Outlet',
    MEN_NAMA2 = 'Outlet'
WHERE MEN_ID = 5 AND men_route = '/daftar/customer';

UPDATE tmenu
SET MEN_KETERANGAN = 'Master Jenis Outlet',
    MEN_NAMA2 = 'Jenis Outlet'
WHERE MEN_ID = 6 AND men_route = '/daftar/jenis-customer';

UPDATE tmenu
SET MEN_KETERANGAN = 'Penerimaan Outlet',
    MEN_NAMA2 = 'Penerimaan Outlet'
WHERE MEN_ID = 21 AND men_route = '/penjualan/bayar-customer';

UPDATE tmenu
SET MEN_KETERANGAN = 'List Transaksi Harian by Outlet',
    MEN_NAMA2 = 'Transaksi Harian by Outlet'
WHERE MEN_ID = 52 AND men_route = '/laporan/transaksi-harian2';
