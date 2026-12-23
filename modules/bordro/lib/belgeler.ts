/**
 * Belge şablonları: Belgeler sayfası ve personel "Özlük Belgeleri" dialog'u
 * aynı listeyi kullanır. key = templates/ozluk-belgeler/<key>.docx dosya adı;
 * personel verisiyle doldurma: app/api/(bordro)/belge/route.js.
 */
export type Belge = {
  key: string;
  label: string;
  type: "file";
  /** true → belge bir aya aittir, indirirken yıl/ay seçilir (puantaj verisi) */
  donemli?: boolean;
};

export const BELGE_DATA: Belge[] = [
  { key: "AileYardimiBildirimi", label: "Aile Yardım Bildirimi", type: "file" },
  {
    key: "AylikPuantajCetveli",
    label: "Aylık Puantaj Cetveli",
    type: "file",
    donemli: true,
  },
  {
    key: "BelirliSureliIsSozlesmesi",
    label: "Belirli Süreli İş Sözleşmesi",
    type: "file",
  },
  {
    key: "BelirsizSureliISSozlesmesi",
    label: "Belirsiz Süreli İş Sözleşmesi",
    type: "file",
  },
  { key: "CalismaBelgesi", label: "Çalışma Belgesi", type: "file" },
  { key: "ElemanIStekFormu", label: "Eleman İş Teklif Formu", type: "file" },
  {
    key: "FesihBildirimiAlmama",
    label: "Fesih Bildirimi Almama",
    type: "file",
  },
  { key: "Ibraname", label: "İbraname", type: "file" },
  {
    key: "IsBasvuruveBilgiFormu",
    label: "İş Başvuru ve Bilgi Formu",
    type: "file",
  },
  {
    key: "IsciOzlukDosyasindaOlmasiGerekenler",
    label: "İşçi Özlük Dosyasında Olması Gerekenler",
    type: "file",
  },
  { key: "IseAlimFormu", label: "İşe Alım Formu", type: "file" },
  { key: "IseDavetYazisi", label: "İşe Davet Yazısı", type: "file" },
  {
    key: "IseGelmemeNoterTebligati",
    label: "İşe Gelmeme Noter Tebligatı",
    type: "file",
  },
  {
    key: "IseGelmemeNoterTutanagi",
    label: "İşe Gelmeme Noter Tutanağı",
    type: "file",
  },
  {
    key: "IseIzinsizGecGelmeTutanagi",
    label: "İşe İzinsiz Geç Gelme Tutanağı",
    type: "file",
  },
  { key: "IsTalepFormu", label: "İş Talep Formu", type: "file" },
  {
    key: "UcretliIzinIstekFormu",
    label: "Ücretli İzin İstek Formu",
    type: "file",
  },
  {
    key: "YillikUcretliIzinCetveli",
    label: "Yıllık Ücretli İzin Cetveli",
    type: "file",
  },
  {
    key: "BirdenFazlaIsverendeCalismaTaahhutnamesi",
    label:
      "Birden Fazla İşverende Çalışan Ücretlinin Vergi İndirim Taahhütnamesi",
    type: "file",
  },
];

/* ------------------------------------------------------------------ */
/* Dönemli belgeler (Aylık Puantaj Cetveli) için yıl / ay seçimi       */
/* ------------------------------------------------------------------ */

export type BelgeDonemForm = { Yil: string; Ay: string };

/** Bu yıl ve önceki 4 yıl */
export const BELGE_YIL_SECENEKLERI = Array.from({ length: 5 }, (_, i) => {
  const yil = String(new Date().getFullYear() - i);
  return { value: yil, label: yil };
});

/** Varsayılan dönem: içinde bulunulan ay ("01".."12") */
export const belgeDonemVarsayilan = (): BelgeDonemForm => {
  const bugun = new Date();
  return {
    Yil: String(bugun.getFullYear()),
    Ay: String(bugun.getMonth() + 1).padStart(2, "0"),
  };
};
