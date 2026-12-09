"use server";

// Giriş sayfasındaki demo talebi → CRM Kontak. Sayfa oturumsuz olduğundan istemci
// /api/web-form'u doğrudan çağıramaz (x-api-key gerekir); anahtar yalnızca burada,
// sunucuda eklenir ve tarayıcıya hiç gitmez. Kayıt, qrz-web demo formuyla aynı
// handler üzerinden yazılır (şirket / kullanıcı / mükerrer kontrolü orada).

import { headers } from "next/headers";
import { NextRequest } from "next/server";

import { POST as webFormPost } from "@/app/api/(global)/web-form/route";
import { API_KEY_HEADER } from "@/lib/api-key";
import { ilAdi } from "@/constants/iller";
import { rateLimit } from "@/lib/rate-limit";
import {
  HONEYPOT_ALANI,
  PERSONEL_ARALIKLARI,
  demoTalepSchema,
  type DemoTalepValues,
} from "./demo-schema";

export type DemoTalepSonuc =
  | { status: "success" }
  | { status: "invalid" }
  | { status: "error"; code: "rateLimited" | "server" };

export async function demoTalepGonder(
  values: DemoTalepValues,
): Promise<DemoTalepSonuc> {
  // Bot: başarılı görünür ama kaydedilmez
  if (String(values?.[HONEYPOT_ALANI] ?? "").trim() !== "") {
    return { status: "success" };
  }

  const parsed = demoTalepSchema.safeParse(values);
  if (!parsed.success) return { status: "invalid" };
  const d = parsed.data;

  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown";
  if (!rateLimit(`demo:${ip}`)) {
    return { status: "error", code: "rateLimited" };
  }

  const apiKey = process.env.GLOBAL_API_KEY;
  if (!apiKey) {
    console.error("[demo-talep] GLOBAL_API_KEY tanımlı değil.");
    return { status: "error", code: "server" };
  }

  const phone = d.phone.replace(/\D/g, "").replace(/^90/, "").replace(/^0/, "");
  const personel =
    PERSONEL_ARALIKLARI.find((p) => p.value === d.employees)?.label ??
    d.employees;

  const aciklama = [
    ["Ad soyad", d.name],
    ["Şirket", d.company],
    ["E-posta", d.email],
    ["Telefon", phone],
    ["Personel sayısı", personel],
    ["İl", ilAdi(d.province) ?? d.province],
    ["Mesajınız", d.message],
    ["KVKK onayı", "Verildi"],
    [
      "Ticari ileti izni",
      d.marketing
        ? `Verildi (${new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}, yönetim paneli giriş sayfası)`
        : "Verilmedi",
    ],
  ]
    .map(([k, v]) => `${k}: ${v || "-"}`)
    .join("\n");

  try {
    const request = new NextRequest("http://internal/api/web-form", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [API_KEY_HEADER]: apiKey,
      },
      body: JSON.stringify({
        type: "INSERT_WEB_FORM",
        params: {
          kind: "demo",
          name: d.name,
          email: d.email,
          company: d.company,
          phone,
          ilKodu: d.province,
          iletisimIzni: d.marketing,
          konu: "Demo talebi",
          aciklama,
        },
      }),
    });

    const response = await webFormPost(request);
    if (!response.ok) {
      console.error(
        `[demo-talep] CRM kaydı başarısız (${response.status}):`,
        await response.text().catch(() => ""),
      );
      return { status: "error", code: "server" };
    }
    return { status: "success" };
  } catch (error) {
    console.error("[demo-talep] CRM kaydı yazılamadı:", error);
    return { status: "error", code: "server" };
  }
}
