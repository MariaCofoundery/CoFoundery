// Autorinnen-Seite /maria-schulz (26.12.2026, auf Marias Wunsch).
//
// Quellen, beide von Maria selbst geschrieben:
//   - der Willkommensbrief in der App (messages/de/profile.json, welcomeLetter.story1-7) - die Geschichte hinter
//     Made2Found steht hier fast woertlich;
//   - ihre Ueber-mich-Seite auf shedoescoaching.de - Arbeitsweise, Qualifikationen und das Persoenliche
//     (Kaffee, Kamera, Flieder, schlechte Wortwitze), auf Gruendungsteams uebertragen.
// Bewusst NICHT uebernommen: die Partnerschafts-Geschichte (gehoert zu ihrem Coaching fuer Frauen, nicht hierher),
// Kodex: "Coaching, keine Therapie". TRE und Hypnose nach Milton Erickson stehen seit 26.12.2026 auf Marias Wunsch drin.
// Aenderungen an diesen Texten nur mit Marias Okay - es ist ihre Stimme. "accent" markiert nur, welches Satzende
// kursiv steht (seit 28.12.2026, Erscheinungsbild der oeffentlichen Seiten); der Satz selbst bleibt unveraendert.
// skills.intro stammt aus dem Signature-Entwurf, den Maria am 27.12.2026 freigegeben hat.

export type AuthorPageContent = {
  seoTitle: string;
  seoDescription: string;
  hero: { label: string; title: string; accent: string; lead: string; facts: string[]; photoAlt: string };
  story: { label: string; title: string; accent: string; paragraphs: string[]; quote: string };
  work: { label: string; title: string; accent: string; paragraphs: string[]; boundary: string };
  skills: { label: string; title: string; accent: string; intro: string; items: string[] };
  personal: { label: string; title: string; accent: string; items: string[] };
  podcast: { label: string; title: string; accent: string; text: string; soon: string; coverAlt: string };
  closing: { title: string; accent: string; text: string; primary: string; secondary: string; sig: string };
};

const de: AuthorPageContent = {
  seoTitle: "Maria Schulz – Wirtschaftspsychologin, Coachin und Gründerin von Made2Found",
  seoDescription:
    "Maria Schulz ist Wirtschaftspsychologin, Coachin und Gründerin von Made2Found. Sie hilft Gründungsteams, früh über Erwartungen, Rollen und Konflikte zu sprechen, bevor es kracht.",
  hero: {
    label: "Über Maria",
    title: "Hi, ich bin Maria.",
    accent: "Maria.",
    lead: "Wirtschaftspsychologin, Coachin und Gründerin von Made2Found. Ich helfe Gründungsteams, über das zu reden, woran Teams sonst scheitern: die ungesagten Worte.",
    facts: ["Wirtschaftspsychologin", "Coaching und Mediation", "Selbst gegründet, selbst gestolpert"],
    photoAlt: "Maria Schulz, Gründerin von Made2Found",
  },
  story: {
    label: "Warum es Made2Found gibt",
    title: "Gegründet. Gestolpert. Gelernt.",
    accent: "Gelernt.",
    paragraphs: [
      "Gründen ist eine Achterbahnfahrt – und manchmal entgleist sie. Genau das ist mir 2025 passiert: Nach Jahren als Einzelunternehmerin sowie im klassischen Job bin ich in ein Startup eingestiegen und übel auf die Nase gefallen. Vor allem, weil die Dynamik und die Kommunikation zwischen mir und meinem Mitgründer nicht gestimmt haben. Die Krise danach war mehr als schlimm.",
      "Genau aus dieser Zeit ist Made2Found entstanden. Ich bin mit 17 Mama geworden, kenne Umwege und bin fest davon überzeugt: Es gibt nicht den einen richtigen Weg zu gründen.",
      "Wenn wir früh über die richtigen Dinge sprechen, Erwartungen klären und ehrlich miteinander umgehen, wird Zusammenarbeit tragfähig. Dann tauchen Konflikte nicht erst auf, wenn es schon zu spät ist und Menschen in eine Krise rutschen. Genau das möchte ich verhindern.",
    ],
    quote: "Teams scheitern fast nie an mangelndem Willen oder einer schlechten Idee – sie scheitern an ungesagten Worten.",
  },
  work: {
    label: "Wie ich arbeite",
    title: "Ernst nehmen, ohne bierernst zu werden.",
    accent: "bierernst zu werden.",
    paragraphs: [
      "Mir ist wichtig, dass ihr bei mir einen Raum vorfindet, in dem ihr euch vom ersten Moment an sicher und verstanden fühlt. Es geht mir nie darum, euch zu bewerten oder in Schubladen zu stecken. Deshalb gibt es bei Made2Found auch keine Punkte und keine Typen.",
      "Reines Kopfwissen reicht oft nicht. Unter Druck landen wir alle in denselben alten Mustern, egal wie viele Bücher wir gelesen haben. Genau da setze ich an: verstehen, warum es passiert, und üben, was ihr stattdessen tun könnt.",
      "Dabei darf gelacht werden. Und ja, manchmal fließt auch eine Träne. Manchmal beides gleichzeitig.",
    ],
    boundary: "Coaching, keine Therapie. Wenn ich merke, dass es um mehr geht, sage ich das offen und helfe beim nächsten Schritt.",
  },
  skills: {
    label: "Was ich mitbringe",
    title: "Studium, Ausbildungen und eine ordentliche Portion Praxis.",
    accent: "Portion Praxis.",
    intro: "Was hinter den Workshops und hinter Made2Found steht.",
    items: [
      "Studium der Wirtschaftspsychologie, als Erste in meiner Familie",
      "Coaching- und Mediationsausbildung",
      "Nervensystemarbeit und traumainformierte Begleitung",
      "EMDR und EMDR Advanced für Coaches",
      "TRE (Tension & Trauma Releasing Exercises)",
      "Hypnose nach Milton Erickson",
      "Jahre als Einzelunternehmerin und im klassischen Job",
      "Ein Startup von innen, inklusive Bauchlandung",
    ],
  },
  personal: {
    label: "Noch ein bisschen was Persönliches",
    title: "Kaffee, Kamera und herrlich schlechte Wortwitze.",
    accent: "schlechte Wortwitze.",
    items: [
      "Meistens findest du mich mit einer guten Tasse Kaffee in der Hand.",
      "Oder mit der Kamera unterwegs, am liebsten draußen in der Natur.",
      "Ich liebe Gespräche mit echter Tiefe und lache unheimlich gern über herrlich schlechte Wortwitze.",
      "Große Schwäche: der Duft von Flieder im Frühling. Und kreative Herzensprojekte, wie dieses hier.",
    ],
  },
  podcast: {
    label: "Bald zu hören",
    title: "Founder Friction",
    accent: "Friction",
    text: "Scheiter heiter und mach weiter. Ehrliche Gespräche über das, was beim Gründen knirscht.",
    soon: "Der Podcast ist gerade im Entstehen.",
    coverAlt: "Podcast-Cover Founder Friction: Maria im Ledersessel, mit skeptischem Blick",
  },
  closing: {
    title: "Schreib mir gern.",
    accent: "gern.",
    text: "Ich bin in Made2Found selbst täglich unterwegs und lese jede Nachricht.",
    primary: "Made2Found ausprobieren",
    secondary: "Zum Blog",
    sig: "Schön, dass du da bist! Maria",
  },
};

const en: AuthorPageContent = {
  seoTitle: "Maria Schulz – business psychologist, coach and founder of Made2Found",
  seoDescription:
    "Maria Schulz is a business psychologist, coach and the founder of Made2Found. She helps founding teams talk early about expectations, roles and conflict, before things blow up.",
  hero: {
    label: "About Maria",
    title: "Hi, I'm Maria.",
    accent: "Maria.",
    lead: "Business psychologist, coach and founder of Made2Found. I help founding teams talk about the thing teams usually fail at: what never gets said.",
    facts: ["Business psychologist", "Coaching and mediation", "Founded, stumbled, learned"],
    photoAlt: "Maria Schulz, founder of Made2Found",
  },
  story: {
    label: "Why Made2Found exists",
    title: "Founded. Stumbled. Learned.",
    accent: "Learned.",
    paragraphs: [
      "Founding is a roller coaster, and sometimes it comes off the rails. That is exactly what happened to me in 2025: after years as a solo business owner and in regular jobs, I joined a startup and fell flat on my face. Mostly because the dynamic and the communication between me and my co-founder were off. The crisis afterwards was more than bad.",
      "Made2Found grew out of that time. I became a mom at 17, I know detours, and I am convinced there is no single right way to found a company.",
      "When we talk about the right things early, clarify expectations and are honest with each other, working together can carry weight. Then conflicts don't only surface when it is already too late and people slide into a crisis. That is what I want to prevent.",
    ],
    quote: "Teams almost never fail for lack of will or because of a bad idea. They fail because of what goes unsaid.",
  },
  work: {
    label: "How I work",
    title: "Taking things seriously without getting stiff about it.",
    accent: "getting stiff about it.",
    paragraphs: [
      "It matters to me that you find a space where you feel safe and understood from the first moment. I am never out to rate you or put you in a box. That is also why Made2Found has no points and no types.",
      "Knowing things in your head often isn't enough. Under pressure we all land in the same old patterns, no matter how many books we have read. That is where I start: understanding why it happens, and practicing what you can do instead.",
      "Laughing is allowed. And yes, sometimes there are tears. Sometimes both at once.",
    ],
    boundary: "Coaching, not therapy. If I notice it is about more than that, I say so openly and help with the next step.",
  },
  skills: {
    label: "What I bring",
    title: "A degree, trainings and a good dose of practice.",
    accent: "dose of practice.",
    intro: "What stands behind the workshops and behind Made2Found.",
    items: [
      "Degree in business psychology, the first in my family to go to university",
      "Coaching and mediation training",
      "Nervous system work and trauma-informed support",
      "EMDR and EMDR Advanced for coaches",
      "TRE (Tension & Trauma Releasing Exercises)",
      "Ericksonian hypnosis (after Milton Erickson)",
      "Years as a solo business owner and in regular jobs",
      "A startup from the inside, belly flop included",
    ],
  },
  personal: {
    label: "A little more about me",
    title: "Coffee, cameras and gloriously bad puns.",
    accent: "bad puns.",
    items: [
      "Most of the time you'll find me with a good cup of coffee in my hand.",
      "Or out with my camera, preferably somewhere in nature.",
      "I love conversations with real depth, and I laugh way too hard at gloriously bad puns.",
      "Big weakness: the smell of lilac in spring. And creative passion projects, like this one.",
    ],
  },
  podcast: {
    label: "Coming soon",
    title: "Founder Friction",
    accent: "Friction",
    text: "Fail cheerfully and carry on. Honest conversations about what grinds when you found a company. In German.",
    soon: "The podcast is in the making.",
    coverAlt: "Founder Friction podcast cover: Maria in a leather armchair, looking skeptical",
  },
  closing: {
    title: "Feel free to write to me.",
    accent: "write to me.",
    text: "I am in Made2Found myself every day and read every message.",
    primary: "Try Made2Found",
    secondary: "Read the blog",
    sig: "Glad you're here! Maria",
  },
};

export function getAuthorPageContent(locale: string): AuthorPageContent {
  return locale === "en" ? en : de;
}
