// Rahmen der oeffentlichen Seiten im neuen Erscheinungsbild (Signature, 27.12.2026): Navigation und Fuss.
// Eintraege, deren Seite es noch nicht gibt oder die noch geschlossen ist, fehlen hier bewusst, statt ins Leere
// zu fuehren. Die Workshops kommen nur dazu, wenn das Team die Seite geoeffnet hat (siehe SiteShell).

export type SiteLink = { href: string; label: string; workshops?: true };

const de = {
  skip: "Zum Inhalt",
  navigation: "Hauptnavigation",
  home: "Made2Found Startseite",
  menu: "Menü",
  close: "Menü schließen",
  login: "Login",
  start: "Jetzt starten",
  language: "Sprache",
  nav: [
    { href: "/fuer-gruendende", label: "Für Gründende" },
    { href: "/psychologie-des-gruendens", label: "Workshops", workshops: true },
    { href: "/fuer-programme", label: "Für Programme" },
    { href: "/netzwerk", label: "Netzwerk" },
    { href: "/blog", label: "Blog" },
    { href: "/maria-schulz", label: "Über uns" },
  ] as SiteLink[],
  footer: [
    { title: "Für Gründende", links: [{ href: "/fuer-gruendende", label: "So funktioniert es" }, { href: "/start", label: "Jetzt starten" }, { href: "/login", label: "Login" }] },
    { title: "Angebote", links: [{ href: "/psychologie-des-gruendens", label: "Workshops", workshops: true }, { href: "/fuer-programme", label: "Für Programme" }, { href: "/netzwerk", label: "Netzwerk" }] },
    { title: "Wissen", links: [{ href: "/blog", label: "Blog" }, { href: "/made2found-aufs-handy.pdf", label: "Aufs Handy (PDF)" }] },
    { title: "Über uns", links: [{ href: "/maria-schulz", label: "Maria Schulz" }, { href: "/kodex", label: "Kodex" }, { href: "/informierte-entscheidungen", label: "Unsere Haltung" }] },
  ] as Array<{ title: string; links: SiteLink[] }>,
  legal: [
    { href: "/impressum", label: "Impressum" },
    { href: "/datenschutz", label: "Datenschutz" },
    { href: "/nutzungsbedingungen", label: "Nutzungsbedingungen" },
  ] as SiteLink[],
  claim: "Menschen, Fähigkeiten und Vorhaben zusammenbringen.",
};

const en: typeof de = {
  skip: "Skip to content",
  navigation: "Main navigation",
  home: "Made2Found home",
  menu: "Menu",
  close: "Close menu",
  login: "Log in",
  start: "Get started",
  language: "Language",
  nav: [
    { href: "/fuer-gruendende", label: "For founders" },
    { href: "/psychologie-des-gruendens", label: "Workshops", workshops: true },
    { href: "/fuer-programme", label: "For programs" },
    { href: "/netzwerk", label: "Network" },
    { href: "/blog", label: "Blog" },
    { href: "/maria-schulz", label: "About" },
  ],
  footer: [
    { title: "For founders", links: [{ href: "/fuer-gruendende", label: "How it works" }, { href: "/start", label: "Get started" }, { href: "/login", label: "Log in" }] },
    { title: "Offers", links: [{ href: "/psychologie-des-gruendens", label: "Workshops", workshops: true }, { href: "/fuer-programme", label: "For programs" }, { href: "/netzwerk", label: "Network" }] },
    { title: "Knowledge", links: [{ href: "/blog", label: "Blog" }, { href: "/made2found-aufs-handy.pdf", label: "On your phone (PDF)" }] },
    { title: "About", links: [{ href: "/maria-schulz", label: "Maria Schulz" }, { href: "/kodex", label: "Code of conduct" }, { href: "/informierte-entscheidungen", label: "Our stance" }] },
  ],
  legal: [
    { href: "/impressum", label: "Legal notice" },
    { href: "/datenschutz", label: "Privacy" },
    { href: "/nutzungsbedingungen", label: "Terms of use" },
  ],
  claim: "Bringing people, skills and ventures together.",
};

export type SiteContent = typeof de;

export function getSiteContent(locale: string): SiteContent {
  return locale === "en" ? en : de;
}

/** Entfernt die Workshop-Links, solange die Workshop-Seite geschlossen ist. */
export function visibleLinks(links: SiteLink[], workshopsOpen: boolean): SiteLink[] {
  return workshopsOpen ? links : links.filter((link) => !link.workshops);
}
