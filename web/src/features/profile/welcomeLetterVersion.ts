/**
 * Welche Fassung des Begruessungsbriefs aktuell ist.
 *
 * Wer eine aeltere (oder gar keine) Fassung bestaetigt hat, bekommt den Brief
 * beim naechsten Besuch noch einmal, genau einmal. Aendert sich der Brief
 * inhaltlich, die Zahl um eins erhoehen - eine Aenderung an der Datenbank ist
 * dafuer nicht noetig.
 *
 * 1 = erste Fassung (Marias Geschichte mit 17 Jahren, 23.10.2026)
 * 2 = Fassung aus dem Konzeptboard 29 (Achterbahn, geschuetzter Raum), 24.10.2026
 * 3 = Kodex statt der vier eigenen Umgangsregeln, 25.12.2026. Mit Maria bewusst fuer alle Bestandskonten einmal neu:
 *     wer seit der Kartenreise (14.11.2026) kam, hatte den Brief nie gesehen, und wer vor dem 20.12. kam, den Kodex nie.
 */
export const WELCOME_LETTER_VERSION = 3;
