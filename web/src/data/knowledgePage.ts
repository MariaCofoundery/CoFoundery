// Oeffentliche Seite "Wissen" (/wissen), 28.12.2026, nach dem Signature-Entwurf vom 27.12.2026: Blog, Podcast,
// Newsletter an einem Ort.
//
// Bewusst anders als im Entwurf: keine erfundenen Blogbeitraege. Die Seite zeigt die echten neuesten Beitraege aus
// dem Blog (in der eingestellten Sprache) und sagt ehrlich, wenn es noch keine gibt. Der Newsletter verspricht keine
// Podcast-Folgen, solange der Podcast noch entsteht. Die Anmeldung ist dieselbe wie im Blog (ohne Konto, mit
// Bestaetigungsmail); ihre Hinweise kommen aus features/blog/blogModel.ts, damit sie ueberall gleich lauten.

const de = {
  seoTitle: "Wissen: Blog, Podcast und Newsletter – Made2Found",
  seoDescription: "Was beim Gründen zwischen Menschen passiert: Blogbeiträge, der Podcast Founder Friction und alle zwei Wochen ein Newsletter über Erwartungen, Streit, Geld und Druck im Gründungsteam.",

  hero: {
    label: "Wissen",
    title: ["Was beim Gründen", "zwischen Menschen passiert."],
    sub: "Blog, Podcast und Newsletter. Über Erwartungen, Streit, Geld, Druck und die Gespräche, die Teams zusammenhalten.",
    primary: "Newsletter abonnieren",
    secondary: "Zum Blog",
    trust: "Alle zwei Wochen · jederzeit abbestellbar",
  },

  blog: {
    title: "Aus dem Blog.",
    accent: "Blog.",
    lead: "Die neuesten Beiträge über das, was zwischen Gründenden passiert.",
    all: "Alle Beiträge",
    empty: "Die ersten Beiträge sind gerade in Arbeit. Bis dahin bringt dir der Newsletter die Gedanken direkt ins Postfach.",
  },

  podcast: {
    label: "Der Podcast",
    title: "Founder Friction",
    accent: "Friction",
    text: "Scheiter heiter und mach weiter. Ehrliche Gespräche über das, was beim Gründen knirscht.",
    soon: "Der Podcast ist gerade im Entstehen. Bald überall, wo es Podcasts gibt.",
    coverAlt: "Podcast-Cover Founder Friction: Maria im Ledersessel, mit skeptischem Blick",
  },

  newsletter: {
    label: "Newsletter",
    title: "Alle zwei Wochen ein guter Gedanke.",
    accent: "ein guter Gedanke.",
    text: "Zu Zusammenarbeit, Konflikten und Führung im Gründungsteam, dazu neue Beiträge und was gerade bei Made2Found passiert. Kurz, ehrlich und ohne Werbeflut.",
  },

  final: {
    title: ["Lesen ist gut.", "Reden ist besser."],
    text: "Wenn ein Beitrag etwas bei euch angestoßen hat: Made2Found hilft euch, das Gespräch zu führen.",
    primary: "Jetzt starten",
    workshops: "Workshops ansehen",
    founders: "Für Gründende",
  },
};

const en: typeof de = {
  seoTitle: "Knowledge: blog, podcast and newsletter – Made2Found",
  seoDescription: "What happens between people when you found a company: blog posts, the Founder Friction podcast and a newsletter every two weeks about expectations, conflict, money and pressure in founding teams.",

  hero: {
    label: "Knowledge",
    title: ["What happens between people", "when you found a company."],
    sub: "Blog, podcast and newsletter. About expectations, conflict, money, pressure and the conversations that hold teams together.",
    primary: "Subscribe to the newsletter",
    secondary: "Go to the blog",
    trust: "Every two weeks · unsubscribe anytime",
  },

  blog: {
    title: "From the blog.",
    accent: "blog.",
    lead: "The latest posts about what happens between founders.",
    all: "All posts",
    empty: "The first posts are in the works. Until then, the newsletter brings the thoughts straight to your inbox.",
  },

  podcast: {
    label: "The podcast",
    title: "Founder Friction",
    accent: "Friction",
    text: "Fail cheerfully and carry on. Honest conversations about what grinds when you found a company. In German.",
    soon: "The podcast is in the making. Soon wherever you get your podcasts.",
    coverAlt: "Founder Friction podcast cover: Maria in a leather armchair, looking skeptical",
  },

  newsletter: {
    label: "Newsletter",
    title: "Every two weeks, one good thought.",
    accent: "one good thought.",
    text: "On working together, conflict and leadership in founding teams, plus new posts and what is happening at Made2Found. Short, honest and no ad flood.",
  },

  final: {
    title: ["Reading is good.", "Talking is better."],
    text: "If a post sparked something for you: Made2Found helps you have the conversation.",
    primary: "Get started",
    workshops: "See the workshops",
    founders: "For founders",
  },
};

export function getKnowledgePageContent(locale: string) {
  return locale === "en" ? en : de;
}
