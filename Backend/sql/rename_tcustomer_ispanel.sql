-- Migration: Ubah nama kolom tcustomer.ispanel menjadi tcustomer.cus_ispanel
ALTER TABLE tcustomer
  CHANGE COLUMN ispanel cus_ispanel TINYINT(1) NOT NULL DEFAULT 0;
