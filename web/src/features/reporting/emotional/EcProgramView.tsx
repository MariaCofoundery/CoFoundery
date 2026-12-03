import { getTranslations } from "next-intl/server";
import "@/features/reporting/emotional/ec-report.css";
import { EcBetaNote } from "@/features/instruments/emotional/EcBetaNote";
import { EC_FAMILIES, EC_FAMILY_COLOR, type EcFamily } from "@/features/reporting/emotional/families";
import { EcWays } from "@/features/reporting/emotional/EcWays";
import { buildEcReport, ecAreaTop } from "@/features/reporting/emotional/model";
import type { ProgramEmotional } from "@/features/reporting/emotional/programData";

/**
 * Emotionale Kompetenzen einer Person, wie das Programm sie sieht (seit 02.12.2026). Dritte Person statt "du": die sieben Wege (seit 03.12.2026 statt der Landkarte), wie oft
 * welche Vorgehensweise gewaehlt wurde, je Bereich die haeufigste und Fragen fuer das Gespraech mit dem Team. Deutlich Beta; kein Urteil,
 * keine Stufe, nicht fuer die Auswahl. Belastung/Erholung und Vertrauen kommen hier nie an (die Datenbank liefert sie nicht).
 */
const AREAS = ["WAHR", "REG", "KON", "FB", "REF"] as const;
const agrees = (value: number | null | undefined) => (value ?? 0) >= 4;

export async function EcProgramView({ data, name, locale }: { data: ProgramEmotional; name: string; locale: string }) {
  const t = await getTranslations("emotional.report");
  const tp = await getTranslations("emotional.report.program");
  const names = Object.fromEntries(EC_FAMILIES.map((f) => [f, t(`families.${f}.name`)])) as Record<EcFamily, string>;
  const head = (
    <>
      <EcBetaNote badge={tp("beta")} text={tp("betaText", { name })} />
      <p className="mt-2 text-xs leading-5 text-slate-500">{tp("never")}</p>
    </>
  );
  if (data.answers.length === 0) return <div data-ec-program>{head}<p className="mt-3 text-sm text-slate-600">{tp("none", { name })}</p></div>;
  const m = buildEcReport(data.answers, null);
  if (!m.enough) return <div data-ec-program>{head}<p className="mt-3 text-sm text-slate-600">{tp("notEnough", { name })}</p></div>;
  const by = new Map(data.answers.map((a) => [a.item_key, a]));
  const uns = (["caught", "spreading", "sharing", "steadying"] as const).filter((q) => agrees(by.get({ caught: "UNS-01", spreading: "UNS-04", sharing: "UNS-02", steadying: "UNS-03" }[q])?.scale_value));
  const date = data.submittedAt ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(data.submittedAt)) : null;

  return (
    <div className="ec-report ec-program" data-ec-program>
      {head}
      {date ? <p className="mt-2 text-xs text-slate-500">{tp("submitted", { date })}</p> : null}

      <section className="ec-block" aria-label={tp("mapTitle", { name })}>
        <h3>{tp("mapTitle", { name })}</h3>
        <EcWays t={t} families={m.families} stateLabels={{ oft: tp("state.oft"), manchmal: tp("state.manchmal"), selten: tp("state.selten") }} withShort={false} />
      </section>

      <section className="ec-block-plain">
        <h3>{tp("areasTitle", { name })}</h3>
        <div className="ec-areas">
          {AREAS.map((area) => {
            const top = ecAreaTop(data.answers, area);
            const label = area === "REF" ? t(`team.refGroup.${top}`) : top === "mixed" ? t("arc.mixedName") : names[top as EcFamily];
            return (
              <article key={area} className="ec-area" style={{ borderTopColor: top !== "mixed" && top in EC_FAMILY_COLOR ? EC_FAMILY_COLOR[top as EcFamily] : "#94a3b8" }} data-ec-program-area={area}>
                <h4>{t(`areas.${area}.title`)}</h4>
                <p><b>{label}</b></p>
                <div className="ec-think"><div><span>{tp("talkTitle")}</span>{t(`team.talk.${area}`)}</div></div>
              </article>
            );
          })}
          <article className="ec-area" style={{ borderTopColor: "#7c3aed" }} data-ec-program-area="UNS">
            <h4>{tp("unsTitle")}</h4>
            <p>{uns.length > 0 ? uns.map((q) => t(`areas.UNS.quad.${q}.name`)).join(" · ") : "–"}</p>
            <div className="ec-think"><div><span>{tp("talkTitle")}</span>{t("team.talk.UNS")}</div></div>
          </article>
        </div>
      </section>
    </div>
  );
}
