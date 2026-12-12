const db = require("../../config/database");

// Browse Supplier — SELECT Sup_kode Kode, Sup_nama Nama, ...
const getBrowse = async () => {
  const [rows] = await db.query(
    `SELECT
       Sup_kode AS Kode,
       Sup_nama AS Nama,
       IFNULL(Sup_alamat, '') AS Alamat,
       IFNULL(Sup_kota, '') AS Kota,
       IFNULL(Sup_telp, '') AS Telp,
       IFNULL(sup_no_ipak, '') AS No_IPAK,
       IFNULL(sup_no_pbf, '') AS No_PBF,
       IFNULL(DATE_FORMAT(sup_masa_pbf, '%Y-%m-%d'), '') AS Masa_PBF,
       IFNULL(sup_no_cdob, '') AS No_CDOB,
       IFNULL(DATE_FORMAT(sup_masa_cdob, '%Y-%m-%d'), '') AS Masa_CDOB,
       IFNULL(sup_nama_apj, '') AS Nama_APJ,
       IFNULL(sup_no_sipa, '') AS No_SIPA,
       IFNULL(DATE_FORMAT(sup_masa_sipa, '%Y-%m-%d'), '') AS Masa_SIPA,
       IFNULL(sup_catatan, '') AS Catatan
     FROM tsupplier
     ORDER BY Sup_kode`
  );

  return rows;
};

module.exports = { getBrowse };
