import deWorkstyleFlow from "../../messages/de/workstyleFlow.json";
import enWorkstyleFlow from "../../messages/en/workstyleFlow.json";
import deRadar from "../../messages/de/radar.json";
import enRadar from "../../messages/en/radar.json";
import deProblemWorkspace from "../../messages/de/problemWorkspace.json";
import enProblemWorkspace from "../../messages/en/problemWorkspace.json";
import deIntake from "../../messages/de/intake.json";
import deEvents from "../../messages/de/events.json";
import deInvites from "../../messages/de/invites.json";
import enIntake from "../../messages/en/intake.json";
import enEvents from "../../messages/en/events.json";
import enInvites from "../../messages/en/invites.json";
import type { AbstractIntlMessages } from "next-intl";
import type { AppLocale } from "@/i18n/config";
import deAlignment from "../../messages/de/alignment.json";
import deAssessment from "../../messages/de/assessment.json";
import deAccount from "../../messages/de/account.json";
import deAdvisor from "../../messages/de/advisor.json";
import deAuth from "../../messages/de/auth.json";
import deCapability from "../../messages/de/capability.json";
import deCommon from "../../messages/de/common.json";
import deCollaborationLab from "../../messages/de/collaborationLab.json";
import deDashboard from "../../messages/de/dashboard.json";
import deDirection from "../../messages/de/direction.json";
import deEmotional from "../../messages/de/emotional.json";
import deAlign from "../../messages/de/align.json";
import deStrengths from "../../messages/de/strengths.json";
import deModules from "../../messages/de/modules.json";
import deVentureTradeoffs from "../../messages/de/ventureTradeoffs.json";
import deVentureBeta from "../../messages/de/ventureBeta.json";
import deQuestionnaires from "../../messages/de/questionnaires.json";
import deDiscovery from "../../messages/de/discovery.json";
import deFind from "../../messages/de/find.json";
import deFeedback from "../../messages/de/feedback.json";
import deFounderLibrary from "../../messages/de/founderLibrary.json";
import deFounderInTheWild from "../../messages/de/founderInTheWild.json";
import deInvite from "../../messages/de/invite.json";
import deAdmin from "../../messages/de/admin.json";
import deModeration from "../../messages/de/moderation.json";
import deNavigation from "../../messages/de/navigation.json";
import deNotices from "../../messages/de/notices.json";
import deConnect from "../../messages/de/connect.json";
import deProfile from "../../messages/de/profile.json";
import deReport from "../../messages/de/report.json";
import deResearchConsent from "../../messages/de/researchConsent.json";
import deTeams from "../../messages/de/teams.json";
import deWorkspace from "../../messages/de/workspace.json";
import deWorkbook from "../../messages/de/workbook.json";
import enAlignment from "../../messages/en/alignment.json";
import enAssessment from "../../messages/en/assessment.json";
import enAccount from "../../messages/en/account.json";
import enAdvisor from "../../messages/en/advisor.json";
import enAuth from "../../messages/en/auth.json";
import enCapability from "../../messages/en/capability.json";
import enCommon from "../../messages/en/common.json";
import enCollaborationLab from "../../messages/en/collaborationLab.json";
import enDashboard from "../../messages/en/dashboard.json";
import enDirection from "../../messages/en/direction.json";
import enEmotional from "../../messages/en/emotional.json";
import enAlign from "../../messages/en/align.json";
import enStrengths from "../../messages/en/strengths.json";
import enModules from "../../messages/en/modules.json";
import enVentureTradeoffs from "../../messages/en/ventureTradeoffs.json";
import enVentureBeta from "../../messages/en/ventureBeta.json";
import enQuestionnaires from "../../messages/en/questionnaires.json";
import enDiscovery from "../../messages/en/discovery.json";
import enFind from "../../messages/en/find.json";
import enFeedback from "../../messages/en/feedback.json";
import enFounderLibrary from "../../messages/en/founderLibrary.json";
import enFounderInTheWild from "../../messages/en/founderInTheWild.json";
import enInvite from "../../messages/en/invite.json";
import enAdmin from "../../messages/en/admin.json";
import enModeration from "../../messages/en/moderation.json";
import enNavigation from "../../messages/en/navigation.json";
import enNotices from "../../messages/en/notices.json";
import enConnect from "../../messages/en/connect.json";
import enProfile from "../../messages/en/profile.json";
import enReport from "../../messages/en/report.json";
import enResearchConsent from "../../messages/en/researchConsent.json";
import enTeams from "../../messages/en/teams.json";
import enWorkspace from "../../messages/en/workspace.json";
import enWorkbook from "../../messages/en/workbook.json";

const messagesByLocale: Record<AppLocale, AbstractIntlMessages> = {
  de: {
    workstyleFlow: deWorkstyleFlow,
    radar: deRadar,
    intake: deIntake,
    events: deEvents,
    invites: deInvites,
    problemWorkspace: deProblemWorkspace,
    alignment: deAlignment,
    assessment: deAssessment,
    account: deAccount,
    advisor: deAdvisor,
    auth: deAuth,
    capability: deCapability,
    common: deCommon,
    collaborationLab: deCollaborationLab,
    dashboard: deDashboard,
    direction: deDirection,
    emotional: deEmotional,
    align: deAlign,
    strengths: deStrengths,
    modules: deModules,
    ventureTradeoffs: deVentureTradeoffs,
    ventureBeta: deVentureBeta,
    questionnaires: deQuestionnaires,
    discovery: deDiscovery,
    find: deFind,
    feedback: deFeedback,
    founderLibrary: deFounderLibrary,
    founderInTheWild: deFounderInTheWild,
    invite: deInvite,
    navigation: deNavigation,
    admin: deAdmin,
    moderation: deModeration,
    notices: deNotices,
    connect: deConnect,
    profile: deProfile,
    report: deReport,
    researchConsent: deResearchConsent,
    teams: deTeams,
    workspace: deWorkspace,
    workbook: deWorkbook as unknown as AbstractIntlMessages,
  },
  en: {
    workstyleFlow: enWorkstyleFlow,
    radar: enRadar,
    intake: enIntake,
    events: enEvents,
    invites: enInvites,
    problemWorkspace: enProblemWorkspace,
    alignment: enAlignment,
    assessment: enAssessment,
    account: enAccount,
    advisor: enAdvisor,
    auth: enAuth,
    capability: enCapability,
    common: enCommon,
    collaborationLab: enCollaborationLab,
    dashboard: enDashboard,
    direction: enDirection,
    emotional: enEmotional,
    align: enAlign,
    strengths: enStrengths,
    modules: enModules,
    ventureTradeoffs: enVentureTradeoffs,
    ventureBeta: enVentureBeta,
    questionnaires: enQuestionnaires,
    discovery: enDiscovery,
    find: enFind,
    feedback: enFeedback,
    founderLibrary: enFounderLibrary,
    founderInTheWild: enFounderInTheWild,
    invite: enInvite,
    navigation: enNavigation,
    admin: enAdmin,
    moderation: enModeration,
    notices: enNotices,
    connect: enConnect,
    profile: enProfile,
    report: enReport,
    researchConsent: enResearchConsent,
    teams: enTeams,
    workspace: enWorkspace,
    workbook: enWorkbook as unknown as AbstractIntlMessages,
  },
};

export function getMessages(locale: AppLocale): AbstractIntlMessages {
  return messagesByLocale[locale] ?? messagesByLocale.de;
}
