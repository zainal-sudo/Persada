const db = require("../../config/database");

const getBrowse = async () => {
  const [rows] = await db.query(
    `SELECT
       prc_kode,
       IFNULL(prc_nama, '') AS prc_nama,
       IFNULL(prc_prefix, '') AS prc_prefix,
       IFNULL(prc_isdefault, 0) AS prc_isdefault
     FROM tprincipal
     ORDER BY prc_kode`
  );
  return rows;
};

module.exports = { getBrowse };
