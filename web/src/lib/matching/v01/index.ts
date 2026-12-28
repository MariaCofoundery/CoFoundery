/**
 * Made2Found Matching Engine v0.1 – NICHT-PRODUKTIVER PROTOTYP.
 *
 * Verbindliche Quelle: docs/research/matching-engine-v0.1-spec.md (eingefroren, Hash in .sha256).
 * Kein Produktpfad, keine Route, keine DB-Schreibzugriffe nutzen diese Bibliothek. Aufrufer sind
 * die Tests unter __tests__/ und das Dev-Skript scripts/matching-v01-harness.ts.
 */
;
export { matchFindPair, rankFindCandidates } from "@/lib/matching/v01/findMatcher";
export {  rankConnectOffers } from "@/lib/matching/v01/connectMatcher";
export {  createIdfIndex } from "@/lib/matching/v01/idf";
export type { IdfIndex, IdfSnapshot } from "@/lib/matching/v01/idf";
;
;
export type * from "@/lib/matching/v01/types";
