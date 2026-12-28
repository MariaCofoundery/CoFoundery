// Oeffentliche Seite "Fuer Fachleute" (/fuer-fachleute), 28.12.2026, nach dem Signature-Entwurf vom 27.12.2026.
//
// Mit Maria abgestimmt:
//   - der Abschnitt "Wer dich aufnimmt" ist mein Text, Maria hat "bau mit deinem Text" gesagt (28.12.2026)
//   - die Provision steht offen auf der Seite, ohne "vorlaeufig" (Maria, 28.12.2026); die Zahl kommt aus
//     features/experts/terms.ts (EXPERT_COMMISSION_PERCENT), damit Seite und Bedingungen nie auseinanderlaufen
//
// Aus dem Tool uebernommen und per Test gleich gehalten: die zehn Themenfelder (messages/<sprache>/advisor.json,
// offer.topics), die Zusage (offer.pledge.items), die faire Reihenfolge (offer.ranking), die Bedingungen
// (offer.terms: Vertrag direkt mit dem Team, Provision erst nach Zahlung, bei Absage keine Provision).
//
// Bewusst anders als im Entwurf: Vorstellen geht nicht ohne Konto (im Tool laeuft die Aufnahme ueber ein Konto mit
// Advisor-Rolle, /advisor/anbieten). Die Beispiel-Anfrage nennt keinen Teamvergleich, denn den sieht eine Fachperson
// nur, wenn das Team ihn freigibt. Keine Aussage ueber Programme, die Fachleute anfragen (im Tool nicht gebaut).

import { EXPERT_COMMISSION_PERCENT } from "@/features/experts/terms";

const euro = (locale: "de" | "en", value: number) =>
  new Intl.NumberFormat(locale === "en" ? "en-US" : "de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value);

const EXAMPLE_NET = 1000;
const exampleCut = (EXAMPLE_NET * EXPERT_COMMISSION_PERCENT) / 100;

const de = {
  seoTitle: "Für Fachleute – Made2Found",
  seoDescription: `Für Fachleute aus Finanzen, Recht, Vertrieb, Führung und Teamarbeit: Triff Gründungsteams, die vorbereitet kommen. Kuratiert, ohne Sterne, ohne Rangliste. Dabei sein kostet nichts, ${EXPERT_COMMISSION_PERCENT} % Provision nur, wenn ein Team bucht.`,

  hero: {
    label: "Für Fachleute",
    title: ["Dein Wissen.", "Für Teams, die", "vorbereitet kommen."],
    sub: "Du kennst dich aus mit Finanzen, Recht, Vertrieb, Führung oder Teams? Hier triffst du Gründende, die schon wissen, wie sie ticken und wo es hakt. Kuratiert, ohne Sterne, ohne Rangliste.",
    primary: "Als Fachperson vorstellen",
    secondary: "So läuft die Aufnahme",
    trust: "Dabei sein kostet nichts · Provision nur, wenn ein Team bucht",
  },

  profile: {
    windowLabel: "Beispielprofil einer erfundenen Fachperson",
    initial: "J",
    name: "Jana Beispiel",
    role: "Steuerberaterin für junge Teams",
    badge: "Fachperson",
    topics: ["Finanzen und Förderung", "Gründung und Organisation"],
    office: { title: "Kostenlose Sprechstunde", text: "20 Minuten, alle zwei Wochen" },
    package: { title: "Paket", text: "Erste Buchhaltung, sauber aufgesetzt" },
    request: { label: "Neue Anfrage:", text: "Ein Team aus drei Gründerinnen fragt zu Förderung an, mit einer klaren Frage." },
    example: "Beispielprofil, erfunden",
  },

  why: {
    title: "Weniger Kaltakquise. Mehr Gespräche, die zählen.",
    accent: "Mehr Gespräche, die zählen.",
    lead: "Du fängst nicht bei null an, und du musst dich nicht nach oben ranken lassen.",
    items: [
      { title: "Teams mit Klarheit", text: "Viele kennen ihr Arbeitsprofil und ihren Teamvergleich schon." },
      { title: "Fair vorgeschlagen", text: "Keine Sterne, keine Rangliste. Unter allen, die passen, kommt zuerst, wer am längsten nicht dran war." },
      { title: "Dein Vertrag, dein Geld", text: "Du schließt direkt mit dem Team ab, und das Team zahlt dich direkt. Wir vermitteln nur." },
      { title: "Pause, wann du willst", text: "Volle Auftragslage oder Urlaub? Ein Schalter, und dein Profil ruht." },
    ],
  },

  topics: {
    label: "Zehn Themenfelder",
    title: "Wobei Teams dich fragen können.",
    accent: "dich fragen können.",
    text: "Du wählst bis zu drei. Rechts-, Steuer- und Gesundheitsfragen beantworten bei uns nur Menschen mit Zulassung.",
    items: [
      "Strategie und Geschäftsmodell",
      "Finanzen und Förderung",
      "Recht und Verträge",
      "Vertrieb und erste Kunden",
      "Produkt und Technik",
      "Daten und KI",
      "Team und Zusammenarbeit",
      "Führung und Präsenz",
      "Marke und Kommunikation",
      "Gründung und Organisation",
    ],
  },

  stages: {
    title: "Drei Stufen. Ein Gespräch mit Maria.",
    accent: "Ein Gespräch mit Maria.",
    lead: "Passt es noch nicht, sagt Maria dir das mit zwei, drei Sätzen Begründung. Du kannst dich später wieder vorstellen.",
    numbers: ["eins", "zwei", "drei"],
    items: [
      { title: "Vorstellen", text: "Kodex bestätigen, kurzen Steckbrief schicken: wobei man dich fragen kann und wie du arbeitest. Den liest nur Maria." },
      { title: "Aufgenommen", text: "Nach einem Gespräch mit Maria bist du für Mitglieder sichtbar und kannst eine kostenlose Sprechstunde anbieten." },
      { title: "Fachperson", text: "Bis zu drei bezahlte Pakete mit klarem Ergebnis, Ablauf und Preis. Maria prüft jedes, bevor es sichtbar wird." },
    ],
  },

  pledge: {
    label: "Unsere Zusage",
    title: "Niemand soll bei uns ins Leere fragen.",
    accent: "ins Leere fragen.",
    text: "Alle Fachleute sagen es zu, bevor sie sichtbar werden. Es ist der Grund, warum Teams hier fragen.",
    items: [
      "Wer bei uns anfragt, wartet auf uns. Wir antworten innerhalb von drei Werktagen, auch wenn es ein Nein ist.",
      "Wir sorgen dafür, dass uns Anfragen erreichen. Die Mail dazu bleibt an, und am besten liegt Made2Found auf unserem Handy.",
      "Wenn wir gerade nicht können, stellen wir unser Profil auf Pause.",
      "Ein Nein bekommt einen Satz Begründung. Wenn wir jemanden kennen, der besser passt, sagen wir es.",
      "Zugesagte Termine halten wir. Kommt etwas dazwischen, sagen wir früh ab.",
    ],
  },

  price: {
    title: "Dabei sein kostet nichts. Ehrlich.",
    accent: "Ehrlich.",
    lead: "Wir verdienen nur, wenn du verdienst. Und erst, nachdem das Team dich bezahlt hat.",
    cards: [
      { label: "Mitmachen", amount: "0 €", text: "Konto, Profil, Sprechstunde und Anfragen. Kein Abo, keine Grundgebühr.", highlight: false },
      { label: "Wenn ein Team bucht", amount: `${EXPERT_COMMISSION_PERCENT} %`, text: "Provision vom Nettobetrag, erst nachdem das Team dich bezahlt hat. Wird abgesagt, bevor bezahlt ist, fällt nichts an.", highlight: true },
      { label: "Sprechstunde", amount: "0 €", text: "Für die kostenlose Sprechstunde fällt keine Provision an.", highlight: false },
    ],
    example: `Rechenbeispiel: Ein Paket für ${euro("de", EXAMPLE_NET)} netto, davon gehen ${euro("de", exampleCut)} an Made2Found.`,
  },

  maria: {
    label: "Wer dich aufnimmt",
    quote: "Ich lese jeden Steckbrief selbst.",
    text: "Ich bin Maria, Wirtschaftspsychologin und Gründerin von Made2Found. Ich suche Menschen, die Gründende ernst nehmen. Fachlich stark, menschlich anständig. Wenn das nach dir klingt, lass uns reden.",
    more: "Mehr über Maria",
    photoAlt: "Maria Schulz, Gründerin von Made2Found",
  },

  faq: {
    title: "Was Fachleute oft fragen.",
    accent: "oft fragen.",
    items: [
      { q: "Muss ich bezahlte Pakete anbieten?", a: "Nein. Mit Stufe zwei kannst du auch nur eine kostenlose Sprechstunde anbieten. Pakete kommen dazu, wenn du willst." },
      { q: "Wer sieht mein Profil?", a: "Nur angemeldete Mitglieder, und erst nach deiner Aufnahme. Suchmaschinen sehen es nicht." },
      { q: "Wie lange dauert die Aufnahme?", a: "Maria meldet sich nach deinem Steckbrief für ein Gespräch. Danach entscheidet sie und sagt dir, warum." },
      { q: "Ich bin Coach. Darf ich hier auch therapeutisch arbeiten?", a: "Coaching ja, Therapie nein. Rechts-, Steuer- und Gesundheitsberatung nur mit Zulassung. Das steht in unserem Kodex." },
      { q: "Ich begleite ein ganzes Programm. Bin ich hier richtig?", a: "Für Acceleratoren und Programme gibt es den Teamraum. Mehr dazu auf der Seite Für Programme." },
    ],
    programsLink: "Zur Seite Für Programme",
  },

  join: {
    label: "Loslegen",
    title: "Stell dich vor.",
    accent: "vor.",
    text: "Leg ein Konto an, bestätige einmal den Kodex und schick deinen Steckbrief. Das dauert etwa fünf Minuten, den Rest besprechen wir.",
    promises: ["Dabei sein kostet nichts", "Dein Steckbrief bleibt bei Maria", "Sichtbar erst nach dem Gespräch"],
    steps: [
      "Konto anlegen und beim Einrichten „Ich begleite Gründende“ wählen",
      "Kodex lesen und bestätigen",
      "Steckbrief schicken, Maria meldet sich",
    ],
    primary: "Konto anlegen",
    login: "Ich habe schon ein Konto",
    accessTitle: "Noch kein Zugangscode?",
    accessText: "Made2Found ist in der geschlossenen Beta. Schreib uns kurz, wer du bist und wobei du Gründenden hilfst:",
    accessCta: "Zugang per E-Mail anfragen",
  },
};

const en: typeof de = {
  seoTitle: "For experts – Made2Found",
  seoDescription: `For experts in finance, law, sales, leadership and teamwork: meet founding teams who come prepared. Curated, no stars, no ranking. Joining is free, ${EXPERT_COMMISSION_PERCENT} % commission only when a team books.`,

  hero: {
    label: "For experts",
    title: ["Your expertise.", "For teams who", "come prepared."],
    sub: "You know your way around finance, law, sales, leadership or teams? Here you meet founders who already know how they tick and where things get stuck. Curated, no stars, no ranking.",
    primary: "Introduce yourself as an expert",
    secondary: "How admission works",
    trust: "Joining is free · commission only when a team books",
  },

  profile: {
    windowLabel: "Example profile of a made-up expert",
    initial: "J",
    name: "Jana Example",
    role: "Tax advisor for young teams",
    badge: "Expert",
    topics: ["Finance and funding", "Founding and organization"],
    office: { title: "Free office hour", text: "20 minutes, every two weeks" },
    package: { title: "Package", text: "First bookkeeping, set up properly" },
    request: { label: "New request:", text: "A team of three founders asks about funding, with a clear question." },
    example: "Example profile, made up",
  },

  why: {
    title: "Less cold outreach. More conversations that count.",
    accent: "More conversations that count.",
    lead: "You don't start from zero, and you don't have to get ranked to the top.",
    items: [
      { title: "Teams with clarity", text: "Many already know their work profile and their team comparison." },
      { title: "Suggested fairly", text: "No stars, no ranking. Among everyone who fits, whoever has waited longest comes first." },
      { title: "Your contract, your money", text: "You contract directly with the team, and the team pays you directly. We only make the introduction." },
      { title: "Pause whenever you want", text: "Fully booked or on vacation? One switch, and your profile rests." },
    ],
  },

  topics: {
    label: "Ten topic areas",
    title: "What teams can ask you about.",
    accent: "ask you about.",
    text: "You choose up to three. Legal, tax and health questions are only answered by licensed professionals here.",
    items: [
      "Strategy and business model",
      "Finance and funding",
      "Law and contracts",
      "Sales and first customers",
      "Product and technology",
      "Data and AI",
      "Team and collaboration",
      "Leadership and presence",
      "Brand and communication",
      "Founding and organization",
    ],
  },

  stages: {
    title: "Three stages. One conversation with Maria.",
    accent: "One conversation with Maria.",
    lead: "If it doesn't fit yet, Maria tells you why in two or three sentences. You can introduce yourself again later.",
    numbers: ["one", "two", "three"],
    items: [
      { title: "Introduce yourself", text: "Confirm the code of conduct and send a short profile: what people can ask you about and how you work. Only Maria reads it." },
      { title: "Admitted", text: "After a conversation with Maria you are visible to members and can offer a free office hour." },
      { title: "Expert", text: "Up to three paid packages with a clear outcome, process and price. Maria reviews each one before it goes live." },
    ],
  },

  pledge: {
    label: "Our pledge",
    title: "Nobody should ask into the void here.",
    accent: "into the void here.",
    text: "Every expert commits to this before they become visible. It is the reason teams ask here.",
    items: [
      "Whoever asks us is waiting on us. We answer within three working days, even if it's a no.",
      "We make sure requests reach us. The email for it stays on, and ideally Made2Found is on our phone.",
      "If we can't right now, we pause our profile.",
      "A no comes with a sentence of explanation. If we know someone who fits better, we say so.",
      "We keep appointments we agreed to. If something comes up, we cancel early.",
    ],
  },

  price: {
    title: "Joining is free. Really.",
    accent: "Really.",
    lead: "We only earn when you earn. And only after the team has paid you.",
    cards: [
      { label: "Join", amount: "€0", text: "Account, profile, office hour and requests. No subscription, no base fee.", highlight: false },
      { label: "When a team books", amount: `${EXPERT_COMMISSION_PERCENT} %`, text: "Commission on the net amount, only after the team has paid you. If it's canceled before payment, nothing is due.", highlight: true },
      { label: "Office hour", amount: "€0", text: "No commission is due for the free office hour.", highlight: false },
    ],
    example: `Example: a package for ${euro("en", EXAMPLE_NET)} net, of which ${euro("en", exampleCut)} goes to Made2Found.`,
  },

  maria: {
    label: "Who admits you",
    quote: "I read every profile myself.",
    text: "I'm Maria, a business psychologist and the founder of Made2Found. I'm looking for people who take founders seriously. Strong in their field, decent as people. If that sounds like you, let's talk.",
    more: "More about Maria",
    photoAlt: "Maria Schulz, founder of Made2Found",
  },

  faq: {
    title: "What experts often ask.",
    accent: "often ask.",
    items: [
      { q: "Do I have to offer paid packages?", a: "No. From stage two you can offer just a free office hour. Packages come on top if you want." },
      { q: "Who sees my profile?", a: "Only signed-in members, and only after your admission. Search engines don't see it." },
      { q: "How long does admission take?", a: "Maria gets in touch after your profile to set up a conversation. Then she decides and tells you why." },
      { q: "I'm a coach. Can I work therapeutically here?", a: "Coaching yes, therapy no. Legal, tax and health advice only with a license. That is in our code of conduct." },
      { q: "I support a whole program. Is this the right place?", a: "For accelerators and programs there is the team room. More on the page For programs." },
    ],
    programsLink: "Go to For programs",
  },

  join: {
    label: "Get started",
    title: "Introduce yourself.",
    accent: "yourself.",
    text: "Create an account, confirm the code of conduct once and send your profile. It takes about five minutes, we talk about the rest.",
    promises: ["Joining is free", "Your profile stays with Maria", "Visible only after the conversation"],
    steps: [
      "Create an account and choose “I support founders” during setup",
      "Read and confirm the code of conduct",
      "Send your profile, Maria gets in touch",
    ],
    primary: "Create an account",
    login: "I already have an account",
    accessTitle: "No access code yet?",
    accessText: "Made2Found is in closed beta. Write us briefly who you are and how you help founders:",
    accessCta: "Request access by email",
  },
};

export function getExpertsPageContent(locale: string) {
  return locale === "en" ? en : de;
}
