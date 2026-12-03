import type { getTranslations } from "next-intl/server";
import { EC_FAMILIES, EC_FAMILY_COLOR, type EcFamily } from "@/features/reporting/emotional/families";
import type { EcFamilyState } from "@/features/reporting/emotional/model";

type T = Awaited<ReturnType<typeof getTranslations>>;

/**
 * Die sieben Wege in drei Spalten (03.12.2026, statt der Landkarte mit zwei Achsen): oft / je nach Lage / selten, mit den Farben aus dem
 * Bogen. Fuer die Person selbst mit ihrem Satz je Weg (`withShort`), im Programm in der dritten Person nur mit Staerke und Grenze.
 * `t` ist der Namensraum `emotional.report`; `stateLabels` kommen vom Aufrufer, weil sie je Sicht anders klingen (du / dritte Person).
 */
export function EcWays({ t, families, stateLabels, withShort }: { t: T; families: Record<EcFamily, EcFamilyState>; stateLabels: Record<EcFamilyState, string>; withShort: boolean }) {
  return (
    <div className="ec-ways">
      {(["oft", "manchmal", "selten"] as const).map((state) => {
        const list = EC_FAMILIES.filter((f) => families[f] === state);
        return (
          <div key={state} className="ec-ways-col" data-state={state}>
            <h3>{stateLabels[state]}</h3>
            {list.length === 0 ? (
              <p className="ec-muted">–</p>
            ) : (
              <ul>
                {list.map((f) => (
                  <li key={f} data-ec-family={f} data-state={state} style={{ borderLeftColor: EC_FAMILY_COLOR[f] }}>
                    <p className="ec-ways-head"><i className="ec-ways-dot" style={{ background: EC_FAMILY_COLOR[f] }} aria-hidden="true" /><b>{t(`families.${f}.name`)}</b></p>
                    {state === "oft" ? (
                      <>
                        {withShort ? <p>{t(`families.${f}.short`)}</p> : null}
                        <p className="ec-muted"><b>{t("map.strength")}:</b> {t(`families.${f}.strength`)} <b>{t("map.limit")}:</b> {t(`families.${f}.limit`)}</p>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
