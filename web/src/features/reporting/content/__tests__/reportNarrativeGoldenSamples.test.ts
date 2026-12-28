import assert from "node:assert/strict";
import test from "node:test";
import { FOUNDER_DIMENSION_ORDER } from "@/features/reporting/founderDimensionMeta";
import {
  getReportContent,
  type ReportContent,
  type ReportDimensionReadingKey,
  type ReportDimensionStatusLabelKey,
  type ReportMatchHeadlineKey,
} from "@/features/reporting/content/reportContent";
import {
  findEnglishReportCopyQualityIssues,
  findGermanResidueInEnglishReportCopy,
} from "@/features/reporting/content/__tests__/reportCopyGuards";

// GEAENDERT am 28.12.2026: Die Golden Samples liefen frueher ueber die alte Paar-Auswahl
// (`founderMatchingSelection`), die mit der Paar-Begleitung entfernt wurde. Die Texte in
// `reportContent` bestehen weiter; die Pruefung laeuft jetzt ueber ALLE Schluessel statt
// ueber vier ausgewaehlte Paare. Die Zusage (ortsabhaengige Texte, englische Fassung ohne
// verbotene Formulierungen, ohne harte Prozentangaben und ohne deutsche Reste) bleibt.

const HERO_MODES: ReportMatchHeadlineKey[] = [
  "tension_led",
  "complement_led",
  "coordination_led",
  "blind_spot_watch",
  "alignment_led",
];
const STATUS_KEYS: ReportDimensionStatusLabelKey[] = ["nah", "ergänzend", "abstimmung_nötig", "kritisch"];
const READING_KEYS: ReportDimensionReadingKey[] = ["insufficientData", "sharedBlindSpot", ...STATUS_KEYS];

function formatReportTemplate(template: string, values: Record<string, string>) {
  return Object.entries(values).reduce(
    (formatted, [key, value]) => formatted.replaceAll(`{${key}}`, value),
    template
  );
}

function collectCentralPatternBodies(content: ReportContent) {
  const templates = content.centralPatternBodies;
  const bodies: string[] = [
    templates.corePattern.blindSpotFallback,
    templates.corePattern.fallback,
    templates.everydayImpact.fallback,
    templates.consequence.fallback,
  ];
  for (const dimensionKey of FOUNDER_DIMENSION_ORDER) {
    const dimension = content.dimensions[dimensionKey].canonicalName;
    bodies.push(
      formatReportTemplate(templates.corePattern.blindSpotWithDimension, { dimension }),
      formatReportTemplate(templates.corePattern.tensionWithDimension, { dimension }),
      formatReportTemplate(templates.corePattern.complementWithDimension, { dimension }),
      formatReportTemplate(templates.corePattern.stableBaseWithDimension, { dimension }),
      formatReportTemplate(templates.consequence.agreementFocusWithDimension, { dimension }),
    );
  }
  return bodies;
}

test("every hero mode has locale-aware match headlines, intro summaries, and labels", () => {
  const german = getReportContent("de");
  const english = getReportContent("en");

  for (const mode of HERO_MODES) {
    assert.ok(german.matchHeadlines[mode].length > 10);
    assert.ok(english.matchHeadlines[mode].length > 10);
    assert.ok(german.introSummaries[mode].length > 40);
    assert.ok(english.introSummaries[mode].length > 40);
  }
  assert.ok(collectCentralPatternBodies(german).every((body) => body.length > 30));
  assert.ok(collectCentralPatternBodies(english).every((body) => body.length > 30));
  for (const status of STATUS_KEYS) {
    assert.ok(german.statusLabels[status]);
    assert.ok(english.statusLabels[status]);
  }

  assert.equal(getReportContent("fr").matchHeadlines.alignment_led, german.matchHeadlines.alignment_led);
  assert.equal(getReportContent("fr").introSummaries.alignment_led, german.introSummaries.alignment_led);
});

test("English headline, intro summary, pattern and label copy passes report copy guards", () => {
  const content = getReportContent("en");
  const strings = [
    ...HERO_MODES.flatMap((mode) => [content.matchHeadlines[mode], content.introSummaries[mode]]),
    content.matchHeadlines.session,
    content.introSummaries.session,
    ...collectCentralPatternBodies(content),
    ...FOUNDER_DIMENSION_ORDER.flatMap((dimension) => [
      content.dimensions[dimension].canonicalName,
      content.dimensions[dimension].description,
    ]),
    ...STATUS_KEYS.map((status) => content.statusLabels[status]),
    ...READING_KEYS.map((reading) => content.dimensionReadings[reading]),
  ];
  const visibleCopy = strings.join("\n");

  assert.deepEqual(findEnglishReportCopyQualityIssues(visibleCopy), []);
  assert.deepEqual(findGermanResidueInEnglishReportCopy(visibleCopy), []);
});
