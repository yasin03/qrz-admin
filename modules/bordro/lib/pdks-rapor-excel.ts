/*
 * PDKS raporunun "Excel (Detaylı)" aktarımı.
 *   Sheet 1: standart PDKS raporu (Excel indir ile aynı tablo)
 *   Sheet 2: personel başına tek satır; ayın her günü için Giriş/Çıkış,
 *            kayıt olmayan günlerde puantaj kodu (HT, GT, izin...), sağda
 *            puantaj özet kolonları.
 */
import ExcelJS from "exceljs";

import { getCompanyInfo } from "@/lib/company";
import {
  type ExportColumn,
  type ExportMeta,
  withRowNumbers,
} from "@/components/export/types";
import {
  addTableSheet,
  downloadWorkbook,
  sheetAdi,
  solidFill,
  writeSheetHeader,
} from "@/components/export/exporters/xlsx-exporter";
import {
  BORDER,
  PRIMARY,
  PRIMARY_SOFT,
  ROW_ALT,
  argb,
} from "@/components/export/exporters/export-theme";
import { HAFTA_DATA } from "@/constants/data";
import type { PdksRaporResponseType } from "@/modules/bordro/types/rapor";
import type { PuantajSelectResponseType } from "@/modules/bordro/types/puantaj";
import {
  getHaftaBilgisi,
  getPuantajKodTuru,
  PUANTAJ_KOD_RENKLERI,
} from "@/modules/bordro/components/puantaj/puantaj-helpers";
import {
  TOPLAM_KOLONLARI,
  toplamDeger,
} from "@/modules/bordro/components/puantaj/puantaj-toplamlar";

/** Hafta sonu kolonlarının zemini (gridde bg-red-50 ile aynı ton) */
const HAFTA_SONU_BG = "#FEF2F2";
const HAFTA_SONU_TEXT = "#DC2626";

const ILK_GUN_KOLONU = 3; // 1: "#", 2: "Ad Soyad"

type GunKaydi = { giris: string; cikis: string };

type PersonelSatiri = {
  IDSubePersonel: string;
  AdSoyad: string;
  gunler: Map<number, GunKaydi>;
};

/** "08:00", "8:00:00", "2026-11-01T08:00:00" → "08:00"; saat yoksa olduğu gibi */
function saatAl(value: string | null | undefined): string {
  const metin = value?.trim() ?? "";
  const eslesme = /(\d{1,2}):(\d{2})/.exec(metin);
  return eslesme ? `${eslesme[1].padStart(2, "0")}:${eslesme[2]}` : metin;
}

/**
 * PDKS kayıtlarını personel → gün olarak gruplar. Aynı gün birden fazla
 * kayıt varsa ilk giriş ve son çıkış alınır.
 */
function personelSatirlari(kayitlar: PdksRaporResponseType[]): PersonelSatiri[] {
  const personeller = new Map<string, PersonelSatiri>();

  for (const kayit of kayitlar) {
    const id = String(kayit.IDSubePersonel);
    let personel = personeller.get(id);
    if (!personel) {
      personel = { IDSubePersonel: id, AdSoyad: kayit.AdSoyad, gunler: new Map() };
      personeller.set(id, personel);
    }

    // Tarih "dd.MM.yyyy"
    const gun = Number(kayit.Tarih?.slice(0, 2));
    if (!gun) continue;

    const giris = saatAl(kayit.Giris);
    const cikis = saatAl(kayit.Cikis);
    const mevcut = personel.gunler.get(gun);
    personel.gunler.set(gun, {
      giris: !mevcut?.giris || (giris && giris < mevcut.giris) ? giris : mevcut.giris,
      cikis: !mevcut?.cikis || (cikis && cikis > mevcut.cikis) ? cikis : mevcut.cikis,
    });
  }

  return [...personeller.values()].sort((a, b) =>
    a.AdSoyad.localeCompare(b.AdSoyad, "tr-TR"),
  );
}

const inceKenar: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: argb(BORDER) } },
  left: { style: "thin", color: { argb: argb(BORDER) } },
  bottom: { style: "thin", color: { argb: argb(BORDER) } },
  right: { style: "thin", color: { argb: argb(BORDER) } },
};

function addPuantajDetaySheet(
  sheet: ExcelJS.Worksheet,
  baslikSatiri: number,
  opts: {
    pdksKayitlari: PdksRaporResponseType[];
    puantajKayitlari: PuantajSelectResponseType[];
    yil: number;
    ay: number;
    tatilGunleri?: readonly number[];
  },
) {
  const { yil, ay, tatilGunleri } = opts;
  const gunSayisi = new Date(yil, ay, 0).getDate();
  const ilkToplamKolonu = ILK_GUN_KOLONU + gunSayisi * 2;
  const puantajMap = new Map(
    opts.puantajKayitlari.map((p) => [String(p.IDSubePersonel), p]),
  );
  const personeller = personelSatirlari(opts.pdksKayitlari);

  sheet.getColumn(1).width = 5;
  sheet.getColumn(2).width = 28;
  for (let c = ILK_GUN_KOLONU; c < ilkToplamKolonu; c++) {
    sheet.getColumn(c).width = 7;
  }
  TOPLAM_KOLONLARI.forEach((_, i) => {
    sheet.getColumn(ilkToplamKolonu + i).width = 12;
  });

  /* ---------------------------- Başlık (3 satır) ---------------------------- */
  const r1 = baslikSatiri;
  const r3 = baslikSatiri + 2;
  const baslikHucresi = (
    satir: number,
    kolon: number,
    deger: string,
    renk: { bg: string; text: string } = { bg: PRIMARY_SOFT, text: PRIMARY },
  ) => {
    const cell = sheet.getCell(satir, kolon);
    cell.value = deger;
    cell.font = { bold: true, size: 9, color: { argb: argb(renk.text) } };
    cell.fill = solidFill(renk.bg);
    cell.border = inceKenar;
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  };

  // "#", "Ad Soyad" ve toplam kolonları 3 satır boyunca birleşik
  const dikeyBaslik = (kolon: number, deger: string) => {
    sheet.mergeCells(r1, kolon, r3, kolon);
    baslikHucresi(r1, kolon, deger);
  };
  dikeyBaslik(1, "#");
  dikeyBaslik(2, "Ad Soyad");
  sheet.getCell(r1, 2).alignment = { horizontal: "left", vertical: "middle" };

  const haftaSonuMu: boolean[] = [];
  for (let gun = 1; gun <= gunSayisi; gun++) {
    const kolon = ILK_GUN_KOLONU + (gun - 1) * 2;
    const { isWeekend, haftaNo } = getHaftaBilgisi(yil, ay, gun, tatilGunleri);
    haftaSonuMu[gun] = isWeekend;
    const renk = isWeekend
      ? { bg: HAFTA_SONU_BG, text: HAFTA_SONU_TEXT }
      : undefined;
    const gunAdi =
      HAFTA_DATA.find((h) => Number(h.value) === haftaNo)?.label ?? "";

    sheet.mergeCells(r1, kolon, r1, kolon + 1);
    baslikHucresi(
      r1,
      kolon,
      `${String(gun).padStart(2, "0")}.${String(ay).padStart(2, "0")}.${yil}`,
      renk,
    );
    sheet.mergeCells(r1 + 1, kolon, r1 + 1, kolon + 1);
    baslikHucresi(r1 + 1, kolon, gunAdi.toLocaleUpperCase("tr-TR"), renk);
    baslikHucresi(r3, kolon, "Giriş", renk);
    baslikHucresi(r3, kolon + 1, "Çıkış", renk);
  }

  TOPLAM_KOLONLARI.forEach((k, i) => dikeyBaslik(ilkToplamKolonu + i, k.label));
  sheet.getRow(r1).height = 18;
  sheet.getRow(r1 + 1).height = 16;
  sheet.getRow(r3).height = 16;

  /* --------------------------------- Satırlar -------------------------------- */
  personeller.forEach((personel, index) => {
    const satir = r3 + 1 + index;
    const zebra = index % 2 === 1;
    const puantaj = puantajMap.get(personel.IDSubePersonel);

    const hucre = (kolon: number) => {
      const cell = sheet.getCell(satir, kolon);
      cell.font = { size: 10 };
      cell.border = inceKenar;
      cell.alignment = { horizontal: "center", vertical: "middle" };
      if (zebra) cell.fill = solidFill(ROW_ALT);
      return cell;
    };

    hucre(1).value = index + 1;
    const adCell = hucre(2);
    adCell.value = personel.AdSoyad;
    adCell.alignment = { horizontal: "left", vertical: "middle" };

    for (let gun = 1; gun <= gunSayisi; gun++) {
      const kolon = ILK_GUN_KOLONU + (gun - 1) * 2;
      const girisCell = hucre(kolon);
      const cikisCell = hucre(kolon + 1);
      if (haftaSonuMu[gun]) {
        girisCell.fill = solidFill(HAFTA_SONU_BG);
        cikisCell.fill = solidFill(HAFTA_SONU_BG);
      }

      const kayit = personel.gunler.get(gun);
      if (kayit && (kayit.giris || kayit.cikis)) {
        girisCell.value = kayit.giris;
        cikisCell.value = kayit.cikis;
        continue;
      }

      // Giriş/çıkış yoksa puantajdaki kod (HT, GT, izin...) iki hücreye
      // birleşik ve griddeki rozet renkleriyle yazılır. Saat değerleri
      // ("7.5") "diger" sayılır, PDKS kaydı olmadan gösterilmez.
      const kod = puantaj
        ? (puantaj[`G${gun}` as keyof PuantajSelectResponseType] as string | null)
        : null;
      const tur = getPuantajKodTuru(kod);
      if (!tur || tur === "diger") continue;

      const renk = PUANTAJ_KOD_RENKLERI[tur];
      sheet.mergeCells(satir, kolon, satir, kolon + 1);
      girisCell.value = kod!.trim();
      girisCell.font = { bold: true, size: 10, color: { argb: argb(renk.text) } };
      girisCell.fill = solidFill(renk.bg);
    }

    TOPLAM_KOLONLARI.forEach((k, i) => {
      const cell = hucre(ilkToplamKolonu + i);
      if (!puantaj) return;
      const deger = toplamDeger(puantaj, k.alanlar);
      if (k.tip === "saat") {
        // Excel'de süre olarak kalsın (toplanabilir); [h] 24 saati aşınca sıfırlanmaz
        cell.value = deger / 24;
        cell.numFmt = "[h]:mm";
      } else {
        cell.value = Math.round(deger * 100) / 100;
      }
    });
  });

  sheet.views = [{ state: "frozen", xSplit: 2, ySplit: r3 }];
  sheet.pageSetup.orientation = "landscape";
  sheet.pageSetup.fitToPage = true;
  sheet.pageSetup.fitToWidth = 1;
  sheet.pageSetup.fitToHeight = 0;

  return personeller.length;
}

export async function pdksDetayliExcelIndir(opts: {
  pdksKayitlari: PdksRaporResponseType[];
  puantajKayitlari: PuantajSelectResponseType[];
  /** Sheet 1'deki standart tablo kolonları ("#" kolonu burada eklenir) */
  exportColumns: ExportColumn<PdksRaporResponseType>[];
  meta: ExportMeta;
  yil: number;
  ay: number;
  /** Hafta tatili günleri (1 Pazartesi ... 7 Pazar); verilmezse Pazar */
  tatilGunleri?: readonly number[];
}) {
  const { pdksKayitlari, meta } = opts;
  const company = await getCompanyInfo();
  const workbook = new ExcelJS.Workbook();

  await addTableSheet(
    workbook,
    company,
    pdksKayitlari,
    withRowNumbers(pdksKayitlari, opts.exportColumns),
    { ...meta, orientation: "landscape" },
    "PDKS Kayıtları",
  );

  const sheet = workbook.addWorksheet(sheetAdi("Puantaj Detay"));
  const personelSayisi = new Set(
    pdksKayitlari.map((k) => String(k.IDSubePersonel)),
  ).size;
  const baslikSatiri = await writeSheetHeader(workbook, sheet, company, {
    // Şirket bilgisi ve logo ilk haftanın genişliğine yerleşsin; tüm kolon
    // sayısı (~76) verilirse logo ekranın çok sağında kalıyor
    colCount: ILK_GUN_KOLONU - 1 + 14,
    title: meta.title ?? "PDKS Raporu",
    info: [
      meta.subtitle,
      `Toplam Personel: ${personelSayisi.toLocaleString("tr-TR")}`,
    ]
      .filter(Boolean)
      .join(" · "),
  });
  addPuantajDetaySheet(sheet, baslikSatiri, opts);

  await downloadWorkbook(workbook, `${meta.fileName ?? "pdks-raporu"}-detayli`);
}
