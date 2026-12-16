// HESAP_EKSTRESI olay işleyicisi: müşterinin satış ve tahsilatlarını
// ekrandaki ekstreyle aynı SP'lerden okur ve aynı fonksiyonla
// (lib/finans → ekstrePdfVerisi) PDF'i üretir; müşteriye giden ekstre
// önizlemedekiyle aynı olur. Ekstre verisi istemciden alınmaz.
// Gönderimden sonra kişinin zaman çizelgesine aktivite yazılır.
// Sadece sunucuda kullanılır.

import { ExecuteQueryRecordsets } from "@/lib/db";
import type { EpostaIsleyici } from "@/lib/eposta/isleyici";
import { GecersizIstek, bos, exec, gunAl, sqlBitN, sqlInt } from "@/lib/sql";
import { ekstrePdfBuffer } from "@/modules/crm/lib/belge-pdf-sunucu";
import { ekstreBakiyeMetni, ekstrePdfDosyaAdi, ekstrePdfVerisi } from "@/modules/crm/lib/finans";
import { belgePdfKisiEk, gunFormat } from "@/modules/crm/lib/teklif";
import type { CrmFinansSatisRow, CrmTahsilatRow } from "@/modules/crm/types/finans";

import { crmAktiviteEkle, crmKisiBul, iller, jsonBicimi, trSimdi } from "./ortak";

export const hesapEkstresiEpostaIsleyici: EpostaIsleyici = {
  async hazirla({ IDSirket, IDKullanici, params }) {
    if (bos(params.IDCrmKisi)) throw new GecersizIstek("Müşteri seçilmedi.");

    // Boş → sınırsız (ekrandaki "Tümü" dönemi).
    const aralik = { Baslangic: gunAl(params.Baslangic) ?? "", Bitis: gunAl(params.Bitis) ?? "" };
    if (aralik.Baslangic && aralik.Bitis && aralik.Bitis < aralik.Baslangic) {
      throw new GecersizIstek("Bitiş tarihi başlangıçtan önce olamaz.");
    }

    const IDCrmKisi = params.IDCrmKisi as string | number;
    // Ekrandaki ekstreyle aynı sorgular: ödenmişler dahil tüm satışlar, tüm tahsilat / iadeler.
    const [satisRs, tahsilatRs, kisi, ilListesi] = await Promise.all([
      ExecuteQueryRecordsets(
        exec("CrmFinans_SELECT_Alacak", { IDSirket: sqlInt(IDSirket), IDCrmKisi: sqlInt(IDCrmKisi), SadeceAcik: sqlBitN(0) }),
      ),
      ExecuteQueryRecordsets(exec("CrmTahsilat_SELECT", { IDSirket: sqlInt(IDSirket), IDCrmKisi: sqlInt(IDCrmKisi) })),
      crmKisiBul(IDSirket, IDCrmKisi),
      iller(),
    ]);
    if (!kisi) throw new GecersizIstek("Müşteri bulunamadı.");

    const kisiAdi = kisi.Kurum?.trim() || kisi.YetkiliKisi?.trim() || "";
    const bugun = trSimdi().slice(0, 10);
    const pdfVeri = ekstrePdfVerisi({
      kisi,
      kisiEk: belgePdfKisiEk(kisi, ilListesi),
      ad: kisiAdi,
      satislar: jsonBicimi<CrmFinansSatisRow[]>(satisRs[0] ?? []),
      tahsilatlar: jsonBicimi<CrmTahsilatRow[]>(tahsilatRs[0] ?? []),
      aralik,
      tarih: bugun,
    });
    const dosyaAdi = ekstrePdfDosyaAdi(kisiAdi, bugun);

    return {
      kaynak: "CrmKisi",
      kaynakId: IDCrmKisi,
      veri: {
        KisiAdi: kisiAdi,
        YetkiliAdi: kisi.YetkiliKisi ?? "",
        Donem: pdfVeri.Donem,
        Bakiye: ekstreBakiyeMetni(pdfVeri.Hesaplar),
        Tarih: gunFormat(bugun),
      },
      varsayilanAlici: kisi.YetkiliKisiEPostaAdresi?.trim() || null,
      ekAdlari: [dosyaAdi],
      ekler: async () => [{ dosyaAdi, icerik: await ekstrePdfBuffer(pdfVeri), contentType: "application/pdf" }],
      sonrasinda: (alicilar) =>
        crmAktiviteEkle({
          IDSirket,
          IDKullanici,
          IDCrmKisi,
          Konu: "Hesap ekstresi e-postayla gönderildi",
          Aciklama: `Dönem: ${pdfVeri.Donem} · Bakiye: ${ekstreBakiyeMetni(pdfVeri.Hesaplar)} · Alıcı: ${alicilar.join(", ")}`,
        }),
    };
  },
};
