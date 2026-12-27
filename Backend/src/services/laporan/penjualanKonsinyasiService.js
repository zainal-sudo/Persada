// services/laporan/penjualanKonsinyasiService.js
// Laporan Penjualan Barang Konsinyasi — merujuk query List Jual Per Item
// (listJualPerItemService.js), difilter khusus barang konsinyasi (brg_iskonsinyasi = 1)
// beserta returnya.
const db = require("../../config/database");
const aiCfg = require("../../config/ai");

const getBrowse = async (params, user = {}) => {
  const {
    startDate,
    endDate,
    customerCode,
    customerName,
    barangName,
    isProductFocus,
    isKontrak,
    byInkaso,
    linkMarketing,
    salesman,
    rayon,
  } = params;

  // HPP & Margin hanya untuk user FINANCE (paritas listJualPerItemService)
  const isFinance = aiCfg.isFinanceUser(user);

  const smarginRetur = isFinance
    ? ", -IFNULL(SUM(retjd_qty * ms.mst_hargabeli), 0) hpp" +
      ", -SUM((100 - fpd_discpr) * (fpd_harga * IFNULL(retjd_qty, 0)) / 100)" +
      " + IFNULL(SUM(retjd_qty * ms.mst_hargabeli), 0) margin"
    : "";

  // Kolom Principal beda antar database cabang: BRG_DIVISI vs brg_prc_kode
  const [divCols] = await db.query(
    "SELECT COLUMN_NAME FROM information_schema.COLUMNS" +
      " WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tbarang'" +
      " AND COLUMN_NAME = 'BRG_DIVISI'"
  );
  const divisiExpr = divCols.length ? "BRG_DIVISI Divisi" : "brg_prc_kode Divisi";

  const selectBase = [
    "fp_nomor Nomor",
    'date_format(fp_tanggal,"%Y-%m-%d") Tanggal',
    "month(fp_tanggal) Bulan",
    "year(fp_tanggal) Tahun",
    '(SELECT pmh_nama FROM tprodukmarketing_hdr INNER JOIN tprodukmarketing_dtl ON pmd_pmh_nomor=pmh_nomor WHERE pmd_brg_kode=brg_kode LIMIT 1) Group_produk',
    "(SELECT sls_nama FROM tsalesman INNER JOIN tsalescustomer ON sls_kode=sc_sls_kode WHERE sc_cus_kode=fp_cus_kode LIMIT 1) Marketing",
    "sls_nama Rayon",
    '(SELECT sla_nama FROM tsalesmanaktif WHERE sla_kode = COALESCE(NULLIF(so_sla_kode, ""), fp_sla_kode) LIMIT 1) Salesman',
    "cus_nama Outlet",
    "cus_gc_kode Golongan",
    "jc_nama JenisCustomer",
    "brg_kode Kode",
    "brg_nama Nama",
    "brg_merk Merk",
    "ktg_nama Kategori",
    '(SELECT ktg_nama FROM tkategori WHERE ktg_kode=SUBSTRING_INDEX(brg_ktg_kode, ".", 2)) SubDepartemen',
    '(SELECT ktg_nama FROM tkategori WHERE ktg_kode=SUBSTRING_INDEX(brg_ktg_kode, ".", 1)) Departemen',
    divisiExpr,
    "fpd_brg_satuan Satuan",
    "GROUP_CONCAT(DISTINCT NULLIF(COALESCE(gdg_nama, fpd_gdg_kode), '') ORDER BY fpd_gdg_kode SEPARATOR ', ') Gudang",
    'if(brg_isproductfocus=1,"Ya","Tidak") IsPf',
    'if(fp_isecer=0,"Tidak","Ya") Eceran',
    'if(fp_iscatalog=1,"Ya","Tidak") isCatalog',
    "fpd_cn",
    "sum(fpd_qty) Qty",
    'sum((100-fpd_discpr)*(fpd_harga*fpd_qty)/100*if(fp_istax=1,if(fp_tanggal<"2022/04/01",1.1,1.11),1)) Nilai',
    "sum((100-fpd_discpr)*(fpd_harga*fpd_qty)/100) Nilaiblmppn",
    "sum(fpd_cn*((100-fpd_discpr)*fpd_harga/100)*fpd_qty/100) Kontrak",
  ];

  const smarginParts = isFinance
    ? [
        "sum(ifnull(fpd_hpp,0)) hpp",
        "sum((100-fpd_discpr)*(fpd_harga*fpd_qty)/100) - " +
          "sum(fpd_cn*((100-fpd_discpr)*fpd_harga/100)*fpd_qty/100) - " +
          "sum(ifnull(fpd_hpp,0)) margin",
      ]
    : [];

  const selectTail = [
    "SUM( (fpd_qty * (((100 - fpd_discpr) * fpd_harga / 100) * fpd_bp_pr / 100)) + (fpd_qty * fpd_bp_rp) ) AS biaya_promosi",
    "SUM( (fpd_qty * (((100 - fpd_discpr) * fpd_harga / 100) * fpd_bp_pr2 / 100)) + (fpd_qty * fpd_bp_rp2) ) AS fee_marketing",
    "( SUM( (100 - fpd_discpr) * (fpd_harga * fpd_qty) / 100 )" +
      " - SUM( fpd_cn * ((100 - fpd_discpr) * fpd_harga / 100) * fpd_qty / 100 )" +
      " - SUM( (fpd_qty * (((100 - fpd_discpr) * fpd_harga / 100) * fpd_bp_pr / 100)) + (fpd_qty * fpd_bp_rp) )" +
      " - SUM( (fpd_qty * (((100 - fpd_discpr) * fpd_harga / 100) * fpd_bp_pr2 / 100)) + (fpd_qty * fpd_bp_rp2) )" +
      " ) AS Nilai_Net",
    "fp_istax Pajak",
    'if ((fpd_harga*(100-fpd_discpr)/100)-(fpd_cn*((100-fpd_discpr)*fpd_harga/100)/100)- (((100-fpd_discpr)*fpd_harga/100)*fpd_bp_pr/100)-fpd_bp_rp <fpd_hrg_min,"Bawah Het","Diatas HET") StatusHet',
  ];

  const selectAll = [...selectBase, ...smarginParts, ...selectTail];

  const fromBase = [
    "FROM tfp_dtl",
    "INNER JOIN tfp_hdr ON fpd_fp_nomor = fp_nomor",
    "INNER JOIN tbarang ON fpd_brg_kode = brg_kode",
    "INNER JOIN tcustomer ON fp_cus_kode = cus_kode",
    "LEFT JOIN tgudang ON gdg_kode = fpd_gdg_kode",
    "LEFT JOIN tjeniscustomer ON jc_kode = cus_jc_kode",
    "LEFT JOIN tdo_hdr ON do_nomor = fp_do_nomor",
    'LEFT JOIN tso_hdr ON so_nomor = COALESCE(NULLIF(fp_so_nomor, ""), do_so_nomor)',
    "LEFT JOIN tsalesman ON sls_kode = so_sls_kode",
    "LEFT JOIN tkategori ON ktg_kode = brg_ktg_kode",
  ];

  let whereClause = "WHERE IFNULL(brg_iskonsinyasi, 0) = 1 ";
  if (isKontrak === true) {
    whereClause += "AND fpd_cn > 0 AND fp_tanggal BETWEEN ? AND ?";
  } else if (byInkaso === true) {
    whereClause += "AND byc_tanggal BETWEEN ? AND ?";
  } else {
    whereClause += "AND fp_tanggal BETWEEN ? AND ?";
  }

  const fromFinal = [...fromBase];
  if (byInkaso === true) {
    fromFinal.splice(6, 0, "INNER JOIN tbayarcus_dtl ON bycd_fp_nomor = fp_nomor");
    fromFinal.splice(7, 0, "INNER JOIN tbayarcus_hdr ON bycd_byc_nomor = byc_nomor");
  }

  let extraWhere = "";
  const extraParams = [];
  if (customerCode) {
    extraWhere += " AND fp_cus_kode LIKE ? ";
    extraParams.push(customerCode + "%");
  }
  if (customerName) {
    extraWhere += " AND cus_nama LIKE ? ";
    extraParams.push("%" + customerName + "%");
  }
  if (barangName) {
    extraWhere += " AND brg_nama LIKE ? ";
    extraParams.push("%" + barangName + "%");
  }
  if (salesman) {
    extraWhere +=
      ' AND (SELECT sla_nama FROM tsalesmanaktif WHERE sla_kode = COALESCE(NULLIF(so_sla_kode, ""), fp_sla_kode) LIMIT 1) LIKE ? ';
    extraParams.push("%" + salesman + "%");
  }
  if (rayon) {
    extraWhere += " AND sls_nama LIKE ? ";
    extraParams.push("%" + rayon + "%");
  }
  if (isProductFocus === true) {
    extraWhere += " AND brg_isproductfocus = 1 ";
  }
  if (linkMarketing === true) {
    extraWhere += " AND fp_cus_kode IN (SELECT sc_cus_kode FROM tsalescustomer) ";
  }

  const groupBy =
    " GROUP BY fp_nomor, fp_tanggal, month(fp_tanggal), year(fp_tanggal), cus_nama, brg_kode, brg_nama, fpd_brg_satuan";

  const mainQuery =
    "SELECT " +
    selectAll.join(",") +
    " " +
    fromFinal.join(" ") +
    " " +
    whereClause +
    extraWhere +
    groupBy;

  const returQuery =
    'SELECT retj_nomor Nomor, date_format(retj_tanggal,"%Y-%m-%d") Tanggal,' +
    ' month(retj_tanggal) Bulan, year(retj_tanggal) Tahun, "" Group_produk,' +
    " (SELECT sls_nama FROM tsalesman INNER JOIN tsalescustomer ON sls_kode=sc_sls_kode WHERE sc_cus_kode=fp_cus_kode LIMIT 1) Marketing," +
    ' sls_nama Rayon, (SELECT sla_nama FROM tsalesmanaktif WHERE sla_kode = COALESCE(NULLIF(so_sla_kode, ""), fp_sla_kode) LIMIT 1) Salesman,' +
    ' cus_nama Outlet, "" Golongan, "" JenisCustomer, brg_kode Kode, brg_nama Nama, brg_merk Merk, ktg_nama Kategori,' +
    ' (SELECT ktg_nama FROM tkategori WHERE ktg_kode=SUBSTRING_INDEX(brg_ktg_kode, ".", 2)) SubDepartemen,' +
    ' (SELECT ktg_nama FROM tkategori WHERE ktg_kode=SUBSTRING_INDEX(brg_ktg_kode, ".", 1)) Departemen,' +
    divisiExpr +
    "," +
    " fpd_brg_satuan Satuan," +
    " GROUP_CONCAT(DISTINCT NULLIF(COALESCE(gdg_nama, fpd_gdg_kode), '') ORDER BY fpd_gdg_kode SEPARATOR ', ') Gudang," +
    ' "Tidak" IsPf, "" Eceran, "" isCatalog, 0 fpd_cn,' +
    " -sum(ifnull(retjd_qty,0)) Qty," +
    ' -sum((100-fpd_discpr)*(fpd_harga*ifnull(retjd_qty,0))/100*if(fp_istax=1,if(fp_tanggal<"2022/04/01",1.1,1.11),1)) Nilai,' +
    " -sum((100-fpd_discpr)*(fpd_harga*ifnull(retjd_qty,0))/100) Nilaiblmppn," +
    " 0 Kontrak" +
    smarginRetur +
    " ,0 biaya_promosi, 0 fee_marketing," +
    " -sum((100-fpd_discpr)*(fpd_harga*ifnull(retjd_qty,0))/100) Nilai_Net," +
    ' 0 Pajak, "" StatusHet' +
    " FROM tretj_hdr" +
    " INNER JOIN tretj_dtl ON retjd_retj_nomor = retj_nomor" +
    " INNER JOIN tfp_hdr ON retj_fp_nomor = fp_nomor" +
    " INNER JOIN tfp_dtl ON fpd_fp_nomor = fp_nomor AND fpd_brg_kode = retjd_brg_kode" +
    "   AND (fpd_expired = retjd_expired OR fpd_expired = '')" +
    " INNER JOIN tbarang ON brg_kode = retjd_brg_kode" +
    " LEFT JOIN tgudang ON gdg_kode = fpd_gdg_kode" +
    " LEFT JOIN tdo_hdr ON do_nomor = fp_do_nomor" +
    " LEFT JOIN tso_hdr ON so_nomor = COALESCE(NULLIF(fp_so_nomor, ''), do_so_nomor)" +
    " LEFT JOIN tmasterstok ms ON ms.mst_noreferensi = NULLIF(fp_do_nomor, '')" +
    "   AND ms.mst_brg_kode = retjd_brg_kode AND ms.mst_expired_date = retjd_expired" +
    " LEFT JOIN tsalesman ON sls_kode = so_sls_kode" +
    " LEFT JOIN tkategori ON ktg_kode = brg_ktg_kode" +
    " LEFT JOIN tcustomer ON cus_kode = fp_cus_kode" +
    " LEFT JOIN tjeniscustomer ON jc_kode = cus_jc_kode" +
    " WHERE IFNULL(brg_iskonsinyasi, 0) = 1 AND retj_tanggal BETWEEN ? AND ?" +
    extraWhere +
    " GROUP BY retj_nomor, retj_tanggal, cus_nama, brg_kode, brg_nama, fpd_brg_satuan";

  const fullQuery = `${mainQuery} UNION ${returQuery} ORDER BY Tanggal DESC, Nomor DESC, Nama ASC`;

  const paramsArr = [
    startDate,
    endDate,
    ...extraParams,
    startDate,
    endDate,
    ...extraParams,
  ];

  const [rows] = await db.query(fullQuery, paramsArr);
  return rows;
};

module.exports = { getBrowse };
