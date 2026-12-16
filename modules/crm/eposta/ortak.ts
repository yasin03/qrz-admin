// CRM e-posta işleyicilerinin ortak sunucu yardımcıları: kişi kaydı, il
// adları, aktivite kaydı. Ekranla aynı SP'ler kullanılır (CrmKisi_SELECT,
// Il_SELECTByIDUlke, CrmAktivite_INSERT). Sadece sunucuda kullanılır.

import { ExecuteQueryRecordsets } from "@/lib/db";
import { exec, sqlDate, sqlInt, sqlNStr, sqlStr } from "@/lib/sql";
import type { CrmKisiRow } from "@/modules/crm/types/kisiler";

type DbDeger = string | number | null | undefined;

/**
 * DB satırları → ekranın API'den aldığı biçim. mssql tarih kolonlarını Date
 * nesnesi döndürür; ekran ise JSON'dan "2026-12-16T00:00:00.000Z" metni alır
 * ve lib fonksiyonları (gunFormat, hesapEkstresi ...) metin bekler. Sunucuda
 * aynı fonksiyonlar kullanıldığı için satırlar önce aynı biçime çevrilir
 * (yoksa PDF'te tarihler "-" çıkar).
 */
export const jsonBicimi = <T>(v: unknown): T => JSON.parse(JSON.stringify(v ?? null)) as T;

/**
 * Kişi kaydı (adres, il, vergi no ... PDF'teki müşteri kartı için). Teklif
 * kontağa da gidebildiği için önce müşteriler, sonra kontaklar aranır.
 * Bulunamazsa null (PDF sadece adla üretilir).
 */
export async function crmKisiBul(IDSirket: DbDeger, IDCrmKisi: DbDeger): Promise<CrmKisiRow | null> {
  for (const Tip of ["Musteri", "Kontak"]) {
    const rs = await ExecuteQueryRecordsets(exec("CrmKisi_SELECT", { IDSirket: sqlInt(IDSirket), Tip: sqlStr(Tip) }));
    const kisi = (rs[0] as CrmKisiRow[] | undefined)?.find((k) => String(k.IDCrmKisi) === String(IDCrmKisi));
    if (kisi) return jsonBicimi<CrmKisiRow>(kisi);
  }
  return null;
}

type IlRow = { IlKodu: string | null; IlAdi: string | null };
let ilCache: { at: number; liste: IlRow[] } | null = null;
const IL_CACHE_SURE = 60 * 60 * 1000;
const TURKIYE_ID_ULKE = 38;

/** Türkiye il listesi (adreste il adı için). Nadiren değiştiği için 1 saat önbellekte. */
export async function iller(): Promise<IlRow[]> {
  if (ilCache && Date.now() - ilCache.at < IL_CACHE_SURE) return ilCache.liste;
  try {
    // Eski SP, isimli parametre adı bilinmediği için sıralı çağrılır (sabit değer).
    const rs = await ExecuteQueryRecordsets(`EXEC [dbo].[Il_SELECTByIDUlke] '${TURKIYE_ID_ULKE}'`);
    const liste = ((rs[0] ?? []) as IlRow[]).filter((il) => il.IlAdi?.trim() && il.IlKodu?.trim() && il.IlKodu.trim() !== "0");
    ilCache = { at: Date.now(), liste };
    return liste;
  } catch {
    // İl adı bulunamazsa adres il adı olmadan yazılır; gönderim engellenmez.
    return [];
  }
}

/**
 * Şu an, TR saatiyle "yyyy-MM-ddTHH:mm:ss". DB'deki tarihler TR yerel saati
 * (DATEADD(HOUR, 3, SYSUTCDATETIME())); sunucunun saat dilimine güvenilmez.
 */
export const trSimdi = () => new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 19);

/** Kişinin zaman çizelgesine "yapıldı" aktivitesi (Durum 1, görüşme aracı E-POSTA). */
export async function crmAktiviteEkle(g: {
  IDSirket: DbDeger;
  IDKullanici: DbDeger;
  IDCrmKisi: DbDeger;
  Konu: string;
  Aciklama?: string | null;
}) {
  await ExecuteQueryRecordsets(
    exec("CrmAktivite_INSERT", {
      IDCrmKisi: sqlInt(g.IDCrmKisi),
      IDSirket: sqlInt(g.IDSirket),
      IDKullanici: sqlInt(g.IDKullanici),
      Durum: "1",
      Tarih: sqlDate(trSimdi()),
      GorusmeAraci: sqlStr("E-POSTA"),
      Konu: sqlNStr(g.Konu.slice(0, 250)),
      Aciklama: sqlNStr(g.Aciklama),
    }),
  );
}
