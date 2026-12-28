import "server-only";

import { type AssessmentScope } from "@/features/instruments/align/registries";
import {
  FOUNDER_PROFILE_INSTRUMENT_ID,
  VENTURE_ALIGNMENT_INSTRUMENT_ID,
} from "@/features/instruments/instruments";

/** Welcher Bogen zu welchem Bereich gehoert (fuer das Teilen der Antworten). */
export const INSTRUMENT_OF: Record<AssessmentScope, string> = {
  founder_profile: FOUNDER_PROFILE_INSTRUMENT_ID,
  venture_alignment: VENTURE_ALIGNMENT_INSTRUMENT_ID,
};
