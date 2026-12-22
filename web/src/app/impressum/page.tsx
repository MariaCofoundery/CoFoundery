import type { Metadata } from "next";
import Link from "next/link";
import { getPublicLegalText } from "@/features/legal/legalData";
import { LegalTextBody } from "@/features/legal/LegalTextBody";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Impressum" };

/**
 * Impressum aus dem Admin (Rechtstexte, 20270704120000): die neueste veroeffentlichte Fassung. Antwortet die Datenbank
 * nicht, steht unten der bisherige Text als Rueckfall - ein Impressum muss immer erreichbar sein.
 */
export default async function ImpressumPage() {
  const text = await getPublicLegalText("imprint");
  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-6 py-12">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-[0.06em] text-slate-900">Impressum</h1>
        <Link
          href="/"
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700"
        >
          Zurück
        </Link>
      </header>

      {text?.state === "published" ? (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-8" data-legal-source="admin">
          <LegalTextBody body={text.body} />
        </section>
      ) : (
      <section className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-8 text-sm leading-7 text-slate-700">
        <p>
          Angaben gemäß § 5 DDG
        </p>

        <div>
          <p className="font-semibold text-slate-900">Maria Schulz</p>
          <p>Einzelunternehmen</p>
          <p>Am Juliusturm 89, 13597 Berlin</p>
          <p>Deutschland</p>
        </div>

        <div>
          <p className="font-semibold text-slate-900">Kontakt</p>
          <p>Telefon: +49176 76 467099</p>
          <p>E-Mail: hello@cofoundery.de</p>
        </div>

        <div>
          <p className="font-semibold text-slate-900">Umsatzsteuer-ID</p>
          <p>Umsatzsteuer-Identifikationsnummer gemäß § 27a Umsatzsteuergesetz: DE340583737</p>
        </div>

        <div>
          <p className="font-semibold text-slate-900">Hinweis</p>
          <p>Made2Found wird als Einzelunternehmen betrieben. Das Angebot ist bisher nicht kommerziell: Es gibt derzeit weder Einnahmen noch Werbung noch andere Angebote, die Geld einbringen.</p>
        </div>
      </section>
      )}
    </main>
  );
}
