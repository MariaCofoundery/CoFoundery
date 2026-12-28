import "server-only";
import { type DiscoveryAssessmentSignalAvailability, type OwnDiscoveryAssessmentSignalReadiness } from "@/features/discovery/discoveryAssessmentSignalsCore";

/**
 * ZU WELCHER FASSUNG GEHOERT DAS? (Schritt 0b, 27.09.2026)
 *
 * Seit Migration 20261053120000 traegt jede Antwort eine Instrumentkennung.
 * Wer "den neuesten abgegebenen Fragebogen" holt, nennt ab jetzt ausdruecklich
 * die Fassung - sonst laese er nach einem Wechsel stillschweigend die neue,
 * auch bei jemandem, der bei der alten geblieben ist.
 *
 * Heute gibt es nur eine Fassung; die Zeile ist damit nachweislich ein
 * Nichts-Tun. Genau deshalb wird sie jetzt eingezogen und nicht spaeter.
 */

export type {
  DiscoveryAssessmentSignalAvailability,
  OwnDiscoveryAssessmentSignalReadiness,
};
