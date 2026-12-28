import { FOUNDER_NAME } from "@/features/seo/structuredData";

/**
 * /llms.txt (SEO/GEO, 26.12.2026): eine kurze, sachliche Beschreibung fuer KI-Suchen und Sprachmodelle - was
 * Made2Found ist, wofuer es steht und welche oeffentlichen Seiten zaehlen (Vorschlag llmstxt.org). Nur oeffentliche
 * Inhalte: keine Mitglieder, keine Teams, keine geschlossenen Bereiche, nichts, was erst noch veroeffentlicht wird.
 */
export type LlmsPost = { slug: string; title: string; excerpt: string; language: string };
/** Veroeffentlichte Workshops - null, solange die Workshop-Seite nicht oeffentlich ist. */
export type LlmsWorkshop = { slug: string; title: string; focus: string | null };

const line = (value: string) => value.replace(/\s+/g, " ").trim();

export function buildLlmsTxt({ origin, posts, workshops = null }: { origin: string; posts: readonly LlmsPost[]; workshops?: readonly LlmsWorkshop[] | null }): string {
  const workshopLines = (workshops ?? [])
    .slice(0, 60)
    .map((w) => `- [${line(w.title)}](${origin}/psychologie-des-gruendens/${w.slug})${w.focus ? `: ${line(w.focus)}` : ""}`);
  const blog = posts
    .slice(0, 30)
    .map((post) => `- [${line(post.title)}](${origin}/blog/${post.slug})${post.excerpt ? `: ${line(post.excerpt)}` : ""}${post.language === "en" ? " (English)" : ""}`);
  return [
    "# Made2Found",
    "",
    "> Made2Found hilft Mitgründer:innen und Gründungsteams, früh offen über Arbeitsweise, Erwartungen und Absprachen zu sprechen, bevor aus Reibung ein Problem wird. Ohne Score, ohne Typen, ohne Ranking.",
    "",
    `Gegründet von ${FOUNDER_NAME}, Wirtschaftspsychologin, Coachin und Gründerin. Made2Found ist in der geschlossenen Beta und im Moment kostenlos. Sprache: Deutsch, vieles auch auf Englisch.`,
    "",
    "## Was Made2Found macht",
    "",
    "- Align: Jede Person beschreibt ihre Arbeitsweise. Im Team wird sichtbar, wo man ähnlich und wo man verschieden tickt, als Anlass für das Gespräch, nicht als Bewertung.",
    "- Founder Setup: 20 Themen, in denen ein Gründungsteam Rollen, Zeit, Geld und Entscheidungen festhält und gemeinsam bestätigt.",
    "- Find: Mitgründer:innen finden, nur mit eigener Zustimmung sichtbar, ohne Rangfolge nach Passung.",
    "- Connect: das kostenlose Netzwerk. Gesuche, Angebote und Probleme einstellen, Menschen und Projekte finden. Man muss nicht gründen, um mitzumachen.",
    "- Für Advisor und Accelerator: Teamraum und Programm mit Terminen und Meilensteinen. Begleitende sehen nur, was ein Team ihnen freigibt.",
    "",
    "## Grundsätze",
    "",
    "- Keine Punktzahl, keine Persönlichkeitstypen, keine Kompatibilitäts-Ampel. Unterschiede werden beschrieben, nicht bewertet.",
    "- Jede Freigabe gilt für sich und lässt sich zurücknehmen. Ein Team beizutreten gibt noch nichts frei.",
    "- Forschungsdaten bleiben getrennt und landen nie in Berichten oder bei anderen Mitgliedern.",
    "- Kodex: Rechts-, Steuer- und Gesundheitsberatung nur mit Zulassung. Coaching ist keine Therapie.",
    "",
    "## Seiten",
    "",
    `- [Startseite](${origin}/): Erst reden. Dann gründen. Was Made2Found für Mitgründer:innen tut.`,
    `- [Für Gründende](${origin}/fuer-gruendende): Find, Align, Founder Setup und Connect im Detail, mit häufigen Fragen.`,
    `- [Für Programme, Advisor und Accelerator](${origin}/fuer-programme): Gründungsteams begleiten, mit klarem Rahmen für Freigaben.`,
    `- [Für Fachleute](${origin}/fuer-fachleute): wie Fachleute aufgenommen werden, ihre Zusage, und dass Provision nur anfällt, wenn ein Team bucht.`,
    `- [Connect](${origin}/netzwerk): das Netzwerk, in dem Bedarf auf Beitrag trifft.`,
    `- [Unsere Haltung](${origin}/informierte-entscheidungen): warum informierte Entscheidungen statt perfekter Matches.`,
    ...(workshops ? [`- [Die Psychologie des Gründens](${origin}/psychologie-des-gruendens): Workshops für Gründungsteams und Programme, mit Maria Schulz. Online oder vor Ort, auf Deutsch, Vorgespräch kostenlos.`] : []),
    `- [Maria Schulz](${origin}/maria-schulz): die Gründerin - Wirtschaftspsychologin, Coachin, selbst gegründet und gestolpert.`,
    `- [Kodex](${origin}/kodex): wie wir miteinander umgehen.`,
    `- [Wissen](${origin}/wissen): Blog, Podcast Founder Friction und Newsletter an einem Ort.`,
    `- [Blog](${origin}/blog): Beiträge rund ums Gründen im Team. [RSS](${origin}/blog/feed.xml)`,
    `- [Impressum](${origin}/impressum)`,
    ...(workshopLines.length ? ["", "## Workshops", "", ...workshopLines] : []),
    ...(blog.length ? ["", "## Blog", "", ...blog] : []),
    "",
    "## English",
    "",
    "Made2Found helps co-founders and founding teams in Germany talk openly about how they work, what they expect and what they agree on, before friction becomes a problem. No scores, no personality types, no ranking. Founded by Maria Schulz, business psychologist, coach and founder. Currently in closed beta and free.",
    "",
  ].join("\n");
}
