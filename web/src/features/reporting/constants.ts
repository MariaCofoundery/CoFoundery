

export const VALUES_PLAYBOOK = {
  impact_idealist: {
    title: "Impact-Idealist",
    identity:
      "Deine Integrität ist dein Kompass. Du gründest, um ein echtes Problem zu lösen, und bist bereit, Profit für ethische Standards zu opfern.",
    warning:
      "In harten Überlebensphasen könnte deine Kompromisslosigkeit zu Konflikten mit rein profitorientierten Partnern führen.",
  },
  verantwortungs_stratege: {
    title: "Verantwortungs-Stratege",
    subtitle: "Dein Match, {name}!",
    identity:
      "Du glaubst an „Profit with Purpose“. Du suchst die Schnittmenge aus wirtschaftlichem Erfolg und gesellschaftlicher Verantwortung.",
    warning:
      "Du läufst Gefahr, dich aufzureiben, wenn du versuchst, es moralisch jedem recht zu machen, während das Business harte Kante erfordert.",
  },
  business_pragmatiker: {
    title: "Business-Pragmatiker",
    identity:
      "Dein Fokus liegt auf wirtschaftlicher Schlagkraft. Ethik ist Teil der Professionalität, aber Wachstum und Überleben der Firma haben Priorität.",
    warning:
      "Ohne wertebasiertes Korrektiv riskierst du, die Reputation oder Team-Bindung für kurzfristige Gewinne zu opfern.",
  },
} as const;

export const VALUES_REPORT_CONTENT = {
  tiers: {
    symbiose: {
      label: "Werte-Symbiose",
      intro:
        "Ihr liegt in euren Grundsaetzen nah beieinander. Das schafft Vertrauen und macht Grundsatzentscheidungen im Alltag leichter.",
      shared: [
        "Ihr bewertet Fairness und Verantwortung nach ähnlichen Maßstäben.",
        "In kritischen Situationen ist die Wahrscheinlichkeit verdeckter Wertekonflikte gering.",
        "Eure gemeinsame Wertebasis kann als Führungsanker für Team- und Stakeholder-Kommunikation dienen.",
      ],
      tensions: [
        "Gerade bei hoher Übereinstimmung sollte regelmäßig geprüft werden, ob blinde Flecken entstehen.",
      ],
      question:
        "Welche zwei Werte sind für euch unter hohem wirtschaftlichem Druck nicht verhandelbar?",
    },
    schnittmenge: {
      label: "Werte-Schnittmenge",
      intro:
        "Ihr teilt eine klare gemeinsame Basis, setzt aber im Alltag teils andere Schwerpunkte. Mit klaren Regeln kann das sehr gut funktionieren.",
      shared: [
        "Es besteht eine tragfähige gemeinsame Basis für verantwortliche Zusammenarbeit.",
        "Ihr habt genug normative Überschneidung, um Konflikte konstruktiv zu verarbeiten.",
      ],
      tensions: [
        "Unterschiede zeigen sich meist in Priorisierung und Timing, weniger in Grundhaltungen.",
        "Ohne explizite Regeln können in Stressphasen unterschiedliche Bewertungslogiken kollidieren.",
      ],
      question:
        "Bei welchen Entscheidungen hat für euch Werte-Konsistenz Vorrang vor Geschwindigkeit oder Profitabilität?",
    },
    spannungsfeld: {
      label: "Werte-Spannungsfeld",
      intro:
        "Ihr bringt unterschiedliche Prioritaeten mit. Genau darin kann Staerke liegen, solange ihr fuer Situationen unter Druck klare Leitplanken vereinbart.",
      shared: [
        "Trotz Unterschiede besteht die Chance auf ein starkes Korrektiv gegen einseitige Entscheidungen.",
      ],
      tensions: [
        "Unter Druck steigt das Risiko für Grundsatzkonflikte über Fairness, Verantwortung und Zumutbarkeit.",
        "Ohne klare Eskalations- und Entscheidungslogik können normative Differenzen operative Reibung verstärken.",
        "Dieses Feld braucht frühzeitige, strukturierte Klärung statt situativer Ad-hoc-Entscheidungen.",
      ],
      question:
        "Welche gemeinsame Leitlinie gilt, wenn Werteanspruch und wirtschaftlicher Druck direkt gegeneinanderstehen?",
    },
  },
  pairing: {
    "Business-Pragmatiker|Business-Pragmatiker":
      "Ihr kommt beide stark aus Ergebnis- und Umsetzungslogik. Gut ist, frueh mitzudenken, wie Teamkultur und Reputation mitgetragen werden sollen.",
    "Impact-Idealist|Impact-Idealist":
      "Ihr seid beide stark werteorientiert. Hilfreich sind klare Leitplanken, damit Anspruch und wirtschaftliche Realitaet im Alltag zusammenpassen.",
    "Verantwortungs-Stratege|Verantwortungs-Stratege":
      "Ihr verbindet beide Verantwortung mit wirtschaftlicher Realitaet. Das ist eine starke Basis fuer konsistente Fuehrung.",
    "Business-Pragmatiker|Impact-Idealist":
      "Hier trifft klare Ergebnisorientierung auf starke Werteklarheit. Mit guten Entscheidungsregeln kann daraus eine produktive Balance entstehen.",
    "Business-Pragmatiker|Verantwortungs-Stratege":
      "Hier trifft Umsetzungsdruck auf verantwortungsorientierte Steuerung. Klare Prioritaeten helfen, dass Tempo und Tragfaehigkeit zusammenpassen.",
    "Impact-Idealist|Verantwortungs-Stratege":
      "Hier trifft klarer Werteanspruch auf integrative Steuerung. Das kann sehr stark sein, wenn operative Entscheidungen trotzdem eindeutig bleiben.",
  },
} as const;
