// TEKLIF_GONDER olay işleyicisi: teklifi okur, şablon değişkenlerini ve PDF
// ekini hazırlar. Gönderimden sonra taslak teklif "Gönderildi" olur
// (CrmTeklif_UPDATE_Gonder, kişiye aktivite yazar); zaten gönderilmiş teklif
// ya da kabul edilmiş teklif tekrar gönderilirse durum değişmez, sadece aktivite eklenir.
// Sadece sunucuda kullanılır.

import { ExecuteQueryRecordsets } from "@/lib/db";
import type { EpostaIsleyici } from "@/lib/eposta/isleyici";
import { GecersizIstek, bos, exec, ilk, sqlInt } from "@/lib/sql";
import { belgePdfBuffer } from "@/modules/crm/lib/belge-pdf-sunucu";
import {
  belgePdfKisiEk,
  gunFormat,
  paraFormat,
  teklifPdfDosyaAdi,
  teklifPdfVerisiDetaydan,
} from "@/modules/crm/lib/teklif";
import type { TeklifDetay, TeklifKalemRow, TeklifRow } from "@/modules/crm/types/teklif";

import { crmAktiviteEkle, crmKisiBul, iller, jsonBicimi } from "./ortak";

/** 0 Taslak, 1 Gönderildi, 2 Kabul. Red / iptal / revize edilmiş teklif gönderilmez (lib/teklif → teklifIzin.eposta). */
const GONDERILEBILIR = [0, 1, 2];

export const teklifEpostaIsleyici: EpostaIsleyici = {
  async hazirla({ IDSirket, IDKullanici, params }) {
    if (bos(params.IDCrmTeklif)) throw new GecersizIstek("Teklif seçilmedi.");

    // Başka şirketin teklifinde SP 50001 fırlatır (route 403'e çevirir).
    const rs = jsonBicimi<unknown[][]>(
      await ExecuteQueryRecordsets(
        exec("CrmTeklif_SELECT_ByID", { IDCrmTeklif: sqlInt(params.IDCrmTeklif), IDSirket: sqlInt(IDSirket) }),
      ),
    );
    const t = ilk(rs) as TeklifRow | null;
    if (!t) throw new GecersizIstek("Teklif bulunamadı.");

    const detay: TeklifDetay = { ...t, Kalemler: (rs[1] ?? []) as TeklifKalemRow[] };
    if (!GONDERILEBILIR.includes(Number(t.Durum))) {
      throw new GecersizIstek("Reddedilmiş, iptal edilmiş veya revize edilmiş teklif e-postayla gönderilemez.");
    }
    if (!detay.Kalemler.length) throw new GecersizIstek("Kalemi olmayan teklif gönderilemez.");

    const [kisi, ilListesi] = await Promise.all([crmKisiBul(IDSirket, t.IDCrmKisi), iller()]);
    const pdfVeri = teklifPdfVerisiDetaydan(detay, belgePdfKisiEk(kisi, ilListesi));
    const dosyaAdi = teklifPdfDosyaAdi(t.TeklifNoTam);

    return {
      kaynak: "CrmTeklif",
      kaynakId: t.IDCrmTeklif,
      veri: {
        KisiAdi: t.KisiAdi ?? "",
        YetkiliAdi: t.YetkiliKisi ?? "",
        TeklifNo: t.TeklifNoTam,
        TeklifKonu: t.Konu,
        TeklifTarihi: gunFormat(t.TeklifTarihi),
        GecerlilikTarihi: t.GecerlilikTarihi ? gunFormat(t.GecerlilikTarihi) : "",
        GenelToplam: paraFormat(t.GenelToplam, t.ParaBirimi),
        HazirlayanAdi: t.Ad ?? "",
      },
      varsayilanAlici: t.YetkiliKisiEPostaAdresi?.trim() || null,
      ekAdlari: [dosyaAdi],
      ekler: async () => [{ dosyaAdi, icerik: await belgePdfBuffer(pdfVeri), contentType: "application/pdf" }],
      sonrasinda: async (alicilar) => {
        if (Number(t.Durum) === 0) {
          await ExecuteQueryRecordsets(
            exec("CrmTeklif_UPDATE_Gonder", {
              IDCrmTeklif: sqlInt(t.IDCrmTeklif),
              IDSirket: sqlInt(IDSirket),
              IDKullanici: sqlInt(IDKullanici),
            }),
          );
          return;
        }
        await crmAktiviteEkle({
          IDSirket,
          IDKullanici,
          IDCrmKisi: t.IDCrmKisi,
          Konu: `Teklif ${t.TeklifNoTam} tekrar e-postayla gönderildi`,
          Aciklama: `Alıcı: ${alicilar.join(", ")}`,
        });
      },
    };
  },
};
