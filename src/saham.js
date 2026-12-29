// Daftar pantauan (maks. 40). true = syariah, false = non-syariah.
// Dicek ke Lampiran DES OJK KEP-31/PM.01/2026 (berlaku 1 Desember 2026).
// Cek ulang setiap DES baru (akhir Mei dan November) atau ada perubahan insidental.
export const VERIFIKASI = "2026-12-29";
export const SAHAM = {
  BBCA:false, BBRI:false, BMRI:false, BBNI:false, BBTN:false,
  BRIS:true, BTPS:true,
  TLKM:true, ISAT:true, EXCL:true,
  ANTM:true, INCO:true, MDKA:true, MBMA:true, AMMN:true,
  ADRO:true, ADMR:true, PTBA:true, ITMG:true, BUMI:true, PGAS:true, AKRA:true, MEDC:false,
  ICBP:true, INDF:true, UNVR:true, CPIN:true, JPFA:true, AMRT:false,
  KLBF:true, ASII:false, UNTR:true,
  MAPI:true, ACES:true, GOTO:false,
  BRPT:false, TPIA:true, SMGR:true, INTP:true,
  CTRA:true
};
