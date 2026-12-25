import { getTranslations } from "next-intl/server";
import { KodexList } from "@/features/kodex/KodexList";

/**
 * Marias Begruessung.
 *
 * Bewusst ein Brief und kein Werbetext: erste Person, ihre Geschichte, was ihr
 * an dem Ort hier wichtig ist.
 *
 * Brief und Kodex (25.12.2026 mit Maria): Bis dahin standen hier vier eigene Umgangsregeln - doppelt zum Kodex und
 * anders formuliert. Jetzt steht an ihrer Stelle der Kodex selbst (kompakt), er ist die verbindliche Fassung. Im
 * Einstieg steht der Brief nicht mehr ganz, sondern sein Anfang (WelcomeLetterOpening) direkt ueber dem Kodex - seit
 * der Kartenreise (14.11.2026) hatten neue Konten den Brief gar nicht mehr gesehen. Der Text bleibt Wort fuer Wort,
 * nur der Rest klappt auf.
 *
 * Das Foto liegt in /public/brand (quadratisch zugeschnitten, 720 px). Ist
 * keins eingetragen, steht eine Kreisflaeche mit dem Anfangsbuchstaben da.
 *
 * `wide` (seit 04.11.2026, Feedback an Maria: "muss auf einen Screen passen"): fuer den einmaligen
 * Brief und das Postfach. Am Rechner steht der Brief in zwei Textspalten, daneben Regeln und Hinweise -
 * auf einem Laptop ohne Scrollen. Am Handy bleibt alles untereinander. Der Einstieg (`/welcome`)
 * nutzt die schmale Fassung.
 */
const MARIA_PHOTO_SRC: string | null = "/brand/maria.jpg";

const STORY = ["story1", "story2", "story3", "story4", "story5", "story6", "story7"] as const;
/** Im Einstieg sichtbar; der Rest des Briefs klappt mit "Weiterlesen" auf. */
const OPENING_VISIBLE = 2;

function MariaPhoto({ alt, size }: { alt: string; size: "md" | "lg" }) {
  const box = size === "lg" ? "h-20 w-20 text-2xl" : "h-16 w-16 text-xl";
  return MARIA_PHOTO_SRC ? (
    // eslint-disable-next-line @next/next/no-img-element -- ein festes Bild aus /public
    <img src={MARIA_PHOTO_SRC} alt={alt} className={`${box} shrink-0 rounded-full object-cover`} />
  ) : (
    <span aria-hidden="true" className={`${box} flex shrink-0 items-center justify-center rounded-full bg-action-soft font-semibold text-action-ink`}>
      M
    </span>
  );
}

/**
 * Der Briefanfang im Kodex-Schritt des Einstiegs: Foto, "Hi, ich bin Maria.", die ersten beiden Absaetze. Der Rest
 * (und der Gruss) klappt auf - ohne JavaScript (details/summary), damit der Knopf darunter nicht weit weg rutscht.
 * Im Programm-Einstieg (h2) steht er unter der Begruessung des Programms, die dort die Seitenueberschrift ist.
 */
export async function WelcomeLetterOpening({ heading = "h1" }: { heading?: "h1" | "h2" } = {}) {
  const Heading = heading;
  const t = await getTranslations("profile.welcomeLetter");
  const story = (key: (typeof STORY)[number]) => (
    <p key={key} className="text-body text-ink-soft">
      {t.rich(key, { em: (chunks) => <em>{chunks}</em> })}
    </p>
  );
  return (
    <section data-welcome-letter-opening>
      <div className="flex items-center gap-4">
        <MariaPhoto alt={t("photoAlt")} size="md" />
        <div className="min-w-0">
          <p className="text-micro font-semibold text-muted">{t("fromLabel")}</p>
          <Heading className="mt-1 text-title font-bold text-ink">{t("greeting")}</Heading>
        </div>
      </div>
      <div className="mt-4 grid gap-3">
        {STORY.slice(0, OPENING_VISIBLE).map(story)}
        <details className="group">
          <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-small font-semibold text-action-ink [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">{t("readMore")}</span>
            <span className="hidden group-open:inline">{t("readLess")}</span>
            <span aria-hidden="true" className="transition-transform group-open:rotate-90">›</span>
          </summary>
          <div className="mt-2 grid gap-3">
            {STORY.slice(OPENING_VISIBLE).map(story)}
            <p className="text-body font-semibold text-ink">{t("signoff")}</p>
          </div>
        </details>
      </div>
    </section>
  );
}

export async function WelcomeLetter({ wide = false }: { wide?: boolean } = {}) {
  const t = await getTranslations("profile.welcomeLetter");

  return (
    <div
      className={`mt-5 grid gap-5 text-left ${
        wide ? "lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)] lg:items-start" : "md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:items-start"
      }`}
    >
      <article className={`flex min-w-0 flex-col rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 ${wide ? "gap-3" : "gap-4"}`}>
        <div className="flex items-center gap-4">
          <MariaPhoto alt={t("photoAlt")} size="lg" />
          <div className="min-w-0">
            <p className="text-micro font-semibold text-slate-500">{t("fromLabel")}</p>
            <h3 className="mt-1 text-2xl font-semibold text-slate-950">{t("greeting")}</h3>
          </div>
        </div>
        <div className={wide ? "lg:columns-2 lg:gap-8" : "flex flex-col gap-4"}>
          {STORY.map((key) => (
            <p
              key={key}
              className={`text-[15px] text-slate-700 ${wide ? "mb-3 break-inside-avoid leading-[1.65]" : "leading-7"}`}
            >
              {t.rich(key, { em: (chunks) => <em>{chunks}</em> })}
            </p>
          ))}
          <p className={`text-lg font-semibold text-slate-950 ${wide ? "break-inside-avoid" : ""}`}>{t("signoff")}</p>
        </div>
      </article>

      <div className={`flex min-w-0 flex-col ${wide ? "gap-4" : "gap-5"}`}>
        {/* Der Kodex statt eigener Regeln (25.12.2026): eine Fassung, nicht zwei. */}
        <section className="rounded-3xl border border-violet-200 bg-violet-50/60 p-5 sm:p-6" data-welcome-letter-kodex>
          <h3 className="text-lg font-semibold text-slate-950">{t("valuesTitle")}</h3>
          <p className="mt-1 text-small text-ink-soft">{t("kodexIntro")}</p>
          <div className="mt-3">
            <KodexList compact />
          </div>
          <a href="/kodex" target="_blank" rel="noopener" className="mt-3 inline-block text-small font-semibold text-violet-700 underline underline-offset-2">
            {t("kodexLink")}
          </a>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
          <h3 className="text-lg font-semibold text-slate-950">{t("goodToKnowTitle")}</h3>
          <ul className="mt-3 grid gap-3 text-[15px] leading-6 text-slate-700">
            <li>
              <strong className="font-semibold text-slate-950">{t("phone.title")}</strong> {t("phone.text")}{" "}
              <a href="/made2found-aufs-handy.pdf" target="_blank" rel="noopener" className="font-semibold text-violet-700 underline underline-offset-2">
                {t("phone.link")}
              </a>
            </li>
            <li>
              <strong className="font-semibold text-slate-950">{t("feedback.title")}</strong> {t("feedback.text")}
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
