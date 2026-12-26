/**
 * Texte der Mails zu Workshop-Anfragen (26.12.2026). Rein, ohne Server-Code, damit Tests sie lesen koennen.
 * Die Bestaetigung nennt nur den Workshop-Titel aus der Datenbank - nichts, was jemand ins Formular getippt hat.
 * Die Team-Mail sagt nur, DASS eine Anfrage da ist; Name, Adresse und Nachricht stehen im Admin.
 */

export type OfferRequestChannel = "public" | "member";
export type OfferRequestMailLanguage = "de" | "en";

export function offerRequestTeamNotice({ channel, offerTitle, adminUrl }: { channel: OfferRequestChannel; offerTitle: string | null; adminUrl: string }) {
  const where = channel === "public" ? "über die öffentliche Workshop-Seite (ohne Konto)" : "von einem Mitglied in Made2Found";
  return {
    subject: offerTitle ? `Neue Workshop-Anfrage: ${offerTitle}` : "Neue Workshop-Anfrage",
    text: [
      `Gerade ist eine Workshop-Anfrage ${where} gekommen.`,
      offerTitle ? `Thema: ${offerTitle}` : "Ohne bestimmtes Thema.",
      "",
      `Wer anfragt und was die Person schreibt, siehst du im Admin: ${adminUrl}`,
      "",
      "Diese Mail enthält absichtlich keine Angaben zur Person.",
    ].join("\n"),
  };
}

export function offerRequestConfirmCopy({ channel, offerTitle, language, canReply }: { channel: OfferRequestChannel; offerTitle: string | null; language: OfferRequestMailLanguage; canReply: boolean }) {
  if (language === "en") {
    return {
      subject: "Your workshop request has arrived",
      preheader: "Maria will get back to you personally.",
      headline: "Thank you, your request has arrived",
      intro: "Nice that you reached out. Your request is with us and nothing gets lost.",
      topicLabel: "Topic",
      topic: offerTitle,
      nextTitle: "What happens next",
      next: [
        "Maria reads your request and gets back to you personally.",
        "Together you find a time for a free 20-minute intro call.",
        "After that you know which topic and format fit, and you get a written offer with a fixed price.",
      ],
      mineCta: "See your request",
      reply: canReply ? "Want to add something? Just reply to this email." : null,
      signoff: "Talk soon,\nMaria",
      notYou:
        channel === "public"
          ? "You didn't send this request? Then you can ignore this email. We only use the address for this request and delete it after twelve months at the latest."
          : "You didn't send this request? Then please let us know.",
      privacy: "Privacy",
    };
  }
  return {
    subject: "Deine Workshop-Anfrage ist angekommen",
    preheader: "Maria meldet sich persönlich bei dir.",
    headline: "Danke, deine Anfrage ist angekommen",
    intro: "Schön, dass du dich meldest. Deine Anfrage liegt bei uns und geht nicht verloren.",
    topicLabel: "Thema",
    topic: offerTitle,
    nextTitle: "Wie es weitergeht",
    next: [
      "Maria liest deine Anfrage und meldet sich persönlich bei dir.",
      "Ihr sucht euch einen Termin für ein kostenloses Vorgespräch, etwa 20 Minuten.",
      "Danach wisst ihr, welches Thema und welches Format passt, und bekommt ein schriftliches Angebot mit Festpreis.",
    ],
    mineCta: "Deine Anfrage ansehen",
    reply: canReply ? "Dir fällt noch etwas ein? Antworte einfach auf diese Mail." : null,
    signoff: "Bis bald,\nMaria",
    notYou:
      channel === "public"
        ? "Du hast nichts angefragt? Dann kannst du diese Mail einfach ignorieren. Wir nutzen die Adresse nur für diese Anfrage und löschen sie spätestens nach zwölf Monaten."
        : "Du hast nichts angefragt? Dann sag uns bitte kurz Bescheid.",
    privacy: "Datenschutz",
  };
}
