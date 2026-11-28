import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { PairLab } from "@/features/align/pairLab";

/**
 * Einstieg in ein Paar-Labor (Commitment Lab, Testprojekt), wenn es nicht genau ein Paar gibt: Auswahl oder ehrlicher Hinweis.
 * Der Zustand kommt aus `loadPairLab`; diese Datei laedt nichts.
 */
export async function PairLabEntry({ teamId, lab, pairs }: { teamId: string; lab: PairLab; pairs: { id: string; name: string }[] }) {
  const t = await getTranslations("align.pairEntry");
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href={`/teams/${encodeURIComponent(teamId)}`} className="text-sm font-medium text-[#5f5e7a] underline-offset-4 hover:underline">
        ← {t("back")}
      </Link>
      <h1 className="mt-5 text-[30px] font-semibold leading-tight text-[#0b1f3a]">{lab === "commitment-lab" ? t("commitment") : t("testProject")}</h1>
      {pairs.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-[#f1f0f7] p-5 text-base leading-7 text-[#33325e]">{t("none")}</p>
      ) : (
        <>
          <p className="mt-3 text-base leading-7 text-[#33325e]">{t("lead")}</p>
          <h2 className="mt-6 text-lg font-semibold text-[#0b1f3a]">{t("choose")}</h2>
          <ul className="mt-3 grid gap-3">
            {pairs.map((pair) => (
              <li key={pair.id}>
                <Link
                  href={`/teams/${encodeURIComponent(teamId)}/${lab}/${encodeURIComponent(pair.id)}`}
                  className="flex min-h-12 items-center rounded-2xl border border-[#e4e2f0] bg-white px-5 text-base font-semibold text-[#0b1f3a] hover:border-[#6d49e0]"
                >
                  {pair.name}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
