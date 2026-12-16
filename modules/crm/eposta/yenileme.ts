// Abonelik yenileme hatırlatması (YENILEME_HATIRLATMA): bugün hatırlatma
// gidecek abonelikleri bulur (EpostaOtomasyon_SELECT_YenilemeAdaylari) ve
// kuralın şablonuyla gönderir. Hangi kuralın gideceğini SP seçer (bkz.
// sql/eposta_otomasyon.sql başı). Aynı kural + satış için ikinci gönderimi
// EpostaLog'daki unique index engeller; tarama iki kez çalışsa da mail
// bir kez gider.
//
// Çağıranlar: Windows Görev Zamanlayıcı → app/api/(global)/eposta-is
// (günde bir) ve Sistem → E-posta Otomasyonları ekranı (deneme / elle).
// Sadece sunucuda kullanılır.

import { ExecuteQueryRecordsets } from "@/lib/db";
import { EpostaZatenGonderildi, epostaGonder } from "@/lib/eposta/gonder";
import { epostaOlustur } from "@/lib/eposta/olustur";
import { exec, sqlInt } from "@/lib/sql";
import { SATIS_TIPI_ETIKET } from "@/modules/crm/lib/satis";
import { gunFormat } from "@/modules/crm/lib/teklif";
import type { SatisTipi } from "@/modules/crm/types/satis";

import { crmAktiviteEkle, jsonBicimi } from "./ortak";

type DbDeger = string | number | null | undefined;

/** EpostaOtomasyon_SELECT_YenilemeAdaylari satırı. */
type YenilemeAdayi = {
  IDCrmSatis: number | string;
  IDEpostaOtomasyon: number | string;
  KuralAdi: string;
  GunFarki: number;
  IDEpostaSablon: number | string | null;
  IDSirket: number | string;
  IDCrmKisi: number | string;
  IDKullanici: number | string;
  SatisNo: string;
  SatisTipi: SatisTipi;
  Konu: string;
  BaslangicTarihi: string | null;
  BitisTarihi: string;
  YenilemeGunKalan: number;
  KisiAdi: string | null;
  YetkiliKisi: string | null;
  YetkiliKisiEPostaAdresi: string | null;
};

export type YenilemeSonucDurum = "gonderildi" | "gonderilecek" | "eposta_yok" | "zaten_gonderildi" | "hata";

export type YenilemeSonucSatir = {
  IDCrmSatis: number | string;
  SatisNo: string;
  KisiAdi: string | null;
  Alici: string | null;
  Paket: string;
  BitisTarihi: string;
  KalanGun: number;
  Kural: string;
  Durum: YenilemeSonucDurum;
  Hata?: string;
};

export type YenilemeTaramaSonucu = {
  /** true → hiçbir şey gönderilmedi, sadece liste. */
  Deneme: boolean;
  Aday: number;
  Gonderilen: number;
  EpostaYok: number;
  Hatali: number;
  /** Limit yüzünden bu çalışmada işlenmeyen (sonraki taramada gider). */
  Kalan: number;
  Satirlar: YenilemeSonucSatir[];
};

/** "30 gün kaldı", "yarın sona eriyor", "bugün sona eriyor", "2 gün önce sona erdi" */
export function kalanGunMetni(gun: number) {
  if (gun > 1) return `${gun} gün kaldı`;
  if (gun === 1) return "yarın sona eriyor";
  if (gun === 0) return "bugün sona eriyor";
  return `${-gun} gün önce sona erdi`;
}

const gun = (v: string | null) => (v ? gunFormat(String(v).slice(0, 10)) : "");

function sablonVerisi(a: YenilemeAdayi) {
  return {
    MusteriAdi: a.KisiAdi ?? "",
    YetkiliAdi: a.YetkiliKisi ?? "",
    PaketAdi: a.Konu,
    AbonelikNo: a.SatisNo,
    AbonelikTipi: SATIS_TIPI_ETIKET[a.SatisTipi] ?? "",
    BaslangicTarihi: gun(a.BaslangicTarihi),
    BitisTarihi: gun(a.BitisTarihi),
    KalanGun: String(a.YenilemeGunKalan),
    KalanGunMetni: kalanGunMetni(a.YenilemeGunKalan),
    SuresiDoldu: a.YenilemeGunKalan < 0 ? "evet" : "",
  };
}

const EN_FAZLA = Number(process.env.EPOSTA_OTOMASYON_LIMIT) || 100;

/**
 * Bugünkü yenileme hatırlatmaları.
 * @param deneme true → gönderme, sadece kimlere gideceğini listele.
 */
export async function yenilemeHatirlatmalariniGonder(g: {
  IDSirket: DbDeger;
  deneme: boolean;
}): Promise<YenilemeTaramaSonucu> {
  const rs = await ExecuteQueryRecordsets(
    exec("EpostaOtomasyon_SELECT_YenilemeAdaylari", { IDSirket: sqlInt(g.IDSirket) }),
  );
  const adaylar = jsonBicimi<YenilemeAdayi[]>(rs[0] ?? []);
  const islenecek = adaylar.slice(0, EN_FAZLA);

  const sonuc: YenilemeTaramaSonucu = {
    Deneme: g.deneme,
    Aday: adaylar.length,
    Gonderilen: 0,
    EpostaYok: 0,
    Hatali: 0,
    Kalan: adaylar.length - islenecek.length,
    Satirlar: [],
  };

  for (const a of islenecek) {
    const alici = a.YetkiliKisiEPostaAdresi?.trim() || null;
    const satir: YenilemeSonucSatir = {
      IDCrmSatis: a.IDCrmSatis,
      SatisNo: a.SatisNo,
      KisiAdi: a.KisiAdi,
      Alici: alici,
      Paket: a.Konu,
      BitisTarihi: a.BitisTarihi,
      KalanGun: a.YenilemeGunKalan,
      Kural: a.KuralAdi,
      Durum: "gonderilecek",
    };
    sonuc.Satirlar.push(satir);

    if (!alici) {
      satir.Durum = "eposta_yok";
      sonuc.EpostaYok++;
      continue;
    }
    if (g.deneme) continue;

    try {
      const eposta = await epostaOlustur({
        IDSirket: a.IDSirket,
        olay: "YENILEME_HATIRLATMA",
        IDEpostaSablon: a.IDEpostaSablon,
        veri: sablonVerisi(a),
        gonderenAdi: "QR Zaman",
      });
      await epostaGonder({
        IDSirket: a.IDSirket,
        IDKullanici: null,
        olay: "YENILEME_HATIRLATMA",
        IDEpostaSablon: eposta.IDEpostaSablon,
        kaynak: "CrmSatis",
        kaynakId: a.IDCrmSatis,
        IDEpostaOtomasyon: a.IDEpostaOtomasyon,
        alici: [alici],
        konu: eposta.konu,
        html: eposta.html,
        metin: eposta.metin,
      });
      satir.Durum = "gonderildi";
      sonuc.Gonderilen++;

      // Mail gitti; aktivite yazılamazsa tarama durmasın, sadece loglansın.
      await crmAktiviteEkle({
        IDSirket: a.IDSirket,
        IDKullanici: a.IDKullanici,
        IDCrmKisi: a.IDCrmKisi,
        Konu: `Abonelik yenileme hatırlatması gönderildi (${a.KuralAdi})`,
        Aciklama: `${a.SatisNo} · ${a.Konu} · Bitiş: ${gun(a.BitisTarihi)} · Alıcı: ${alici}`,
      }).catch((err) => console.error("Yenileme aktivitesi yazılamadı:", err));
    } catch (err) {
      if (err instanceof EpostaZatenGonderildi) {
        satir.Durum = "zaten_gonderildi";
        continue;
      }
      // Bir müşterinin hatası diğerlerini durdurmaz; log satırı Durum 3, sonraki taramada tekrar denenir.
      satir.Durum = "hata";
      satir.Hata = err instanceof Error ? err.message : String(err);
      sonuc.Hatali++;
      console.error(`Yenileme hatırlatması gönderilemedi (${a.SatisNo}):`, err);
    }
  }

  return sonuc;
}
