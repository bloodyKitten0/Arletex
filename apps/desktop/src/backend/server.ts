import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AddressInfo } from 'node:net';
import crypto from 'node:crypto';
import { handleModelRoutes } from './routes/modelRoutes.js';
import { handleChannelRoutes } from './routes/channelRoutes.js';
import { handleAgencyRoutes } from './routes/agencyRoutes.js';
import {
  Activity,
  ActivityOrigin,
  ActivityStatus,
  AppConfig,
  CreateActivityInputSchema,
  CreateConversationInputSchema,
  CreateMemoryInputSchema,
  CreateMessageInputSchema,
  DeviceTelemetry,
  InferenceHealthResult,
  Memory,
  QueryMemoriesInput,
  QueryMemoriesInputSchema,
  StartInferenceStreamInputSchema,
  StreamChunk,
  SynthesizeSpeechInputSchema,
  TranscribeAudioInputSchema,
  UpdateActivityInputSchema,
  UpdateConversationInputSchema,
  UpdateMemoryInputSchema,
  VisionInspectInputSchema,
  VideoInspectInputSchema,
  CreateCheckpointInputSchema,
  RestoreCheckpointInputSchema,
  VisualPerceptionInputSchema,
  AuditoryPerceptionInputSchema,
  PerformOcrInputSchema,
  SpeechControllerInputSchema,
  EXPERIENTIAL_STATE_CATALOG,
  ExperientialStateInstance,
  LearnTopicInput,
  LearnTopicInputSchema,
  LearnProgressChunk,
  KnowledgeDocument,
} from '@arletex/contracts';
import {
  ActionPermissionController,
  AdapterLifecycleManager,
  ApeService,
  AutobiographicalMemoryService,
  ExperienceReflector,
  AutonomyLevelService,
  BoundedSelfPreservationService,
  ClosedLoopAgencyService,
  CognitiveControlBus,
  ContinuityManager,
  ToolExecutionReceipt,
  computeConversationalMaxTokens,
  isPhaticTurn,
  isCasualOrAcknowledgmentTurn,
  defaultSpeechExpressionController,
  detectClaimedActionsWithoutReceipt,
  detectMetaEmotionNarration,
  detectRepetitiveDialogue,
  HardwareBodyBridge,
  fetchSpecialistWithRetry,
  formatToolReceiptsPromptBlock,
  getCompactLiveArleSystemPrompt,
  reconcileUnverifiedActionClaims,
  resolveSpecialistsConfig,
  validateConciseConversationalBrevity,
  DesktopEnvironmentProvider,
  EmailProvider,
  EvolutionEngine,
  IBrowserProvider,
  ILogger,
  IntentTaskManager,
  KnowledgeBaseService,
  PhdKnowledgeAcquisitionService,
  MemoryExperienceSync,
  OpenWorldBrowserAgency,
  PlanningInterface,
  PlaywrightBrowserProvider,
  rootLogger,
  SafeComputerAgencyService,
  SpecialistTTSBackend,
  SpeechExpressionController,
  VerificationEngine,
  WebAgencyService,
  WhatsAppAdapter,
  DownloadedWhatsAppMedia,
  ExperienceDevelopmentPipeline,
  calibrateProfanity,
  stripUnverifiedInvestigationClaims,
  breakCatchphraseReuse,
  isZeroEffortInput,
} from '@arletex/core';
import { MemoryIntegrityGuard } from './services/memoryIntegrityGuard.js';
import { buildTurnPsychologyContext } from './turn/turnPsychologyContext.js';
import { compileCleanDialogueBrief, runTurnPrePass } from './turn/turnPrePass.js';
import { postProcessArleReply } from './turn/dialoguePostProcessor.js';
import { defaultVideoProcessor, ProcessedVideoResult } from './perception/videoProcessor.js';
import { syncHistoricalMemories } from './services/historicalMemorySync.js';
import { defaultDeviceAgency } from './services/deviceAgencyService.js';
import { defaultDeviceWatch } from './perception/deviceWatchService.js';
import { defaultSemanticIntentService } from './services/semanticIntentService.js';
import {
  defaultScreenReadingService,
  ScreenReadingService,
} from './perception/screenReadingService.js';
import {
  defaultAudioPerception,
  AudioListeningResult,
} from './perception/audioPerceptionService.js';
import {
  defaultNotificationListener,
  NotificationListenerService,
  DesktopNotification,
} from './channels/notificationListenerService.js';
import {
  defaultTelegramBridge,
  TelegramBridgeService,
  InboundTelegramMessage,
  DownloadedTelegramMedia,
  TelegramMediaType,
} from './channels/telegramBridgeService.js';
import { TelegramInitiativeService } from './channels/telegramInitiativeService.js';
import {
  AutonomousAgencyService,
  ProactiveObservationContext,
} from './services/autonomousAgencyService.js';
import { AmbientVisionObserver } from './perception/ambientVisionObserver.js';
import { SleepConsolidationService } from './services/sleepConsolidationService.js';
import { InnerStreamEngine, IndependentProjectEngine } from '@arletex/core';
import { OcrService } from './perception/ocrService.js';
import { defaultMediaFinder } from './services/mediaFinderService.js';
import { ScientificNotepadService } from './services/scientificNotepadService.js';
import {
  ActivityRepository,
  AgencyRepository,
  ApeRepository,
  AuditRepository,
  ConversationRepository,
  DatabaseService,
  MemoryRepository,
  MessageRepository,
  MigrationRunner,
  PreferenceRepository,
  ContinuityRepository,
  NarrativeRepository,
  TemporalRepository,
  WorldRepository,
  PerceptionRepository,
  EmbodimentRepository,
  SensorimotorRepository,
  SituationalRepository,
  AttentionRepository,
  WorkingMemoryRepository,
  MultiSystemMemoryRepository,
  SqliteLearningRepository,
  SqliteReasoningRepository,
  SqliteCausalRepository,
  SqlitePredictiveRepository,
  SqliteSimulationRepository,
  SqliteMetacognitionRepository,
  SqliteGlobalCognitiveRepository,
  SqliteExecutiveRepository,
  SqliteSelfGeneratedGoalRepository,
  SqlitePersistentPlanningRepository,
  SqliteDeliberationRepository,
  SqliteAutonomousAgencyRepository,
  SqliteEmotionalAppraisalRepository,
  SqliteEmotionalRepertoireRepository,
  SqliteEmotionalRegulationRepository,
  SqliteNeedsHomeostasisRepository,
  SqliteIntrinsicMotivationRepository,
  SqliteCuriosityExplorationRepository,
  SqliteRewardLearningRepository,
  SqliteHabitsAndRoutinesRepository,
  SqliteTemperamentPersonalityRepository,
  SqliteValuesMoralRepository,
  SqliteSelfEvaluationEfficacyRepository,
  SqliteLongTermDevelopmentRepository,
  SqliteTheoryOfMindRepository,
  SqliteEmpathyPerspectiveRepository,
  SqliteSocialEmotionsRepository,
  SqliteSocialCommunicationRepository,
  SqliteRelationshipsAttachmentRepository,
  SqliteSocialLearningCultureRepository,
  SqliteExpressiveIdentityRepository,
  SqliteCreativityRepository,
  SqlitePlayHumourAestheticsRepository,
  SqliteOfflineCognitiveActivityRepository,
  SqliteEthicalBoundariesSecurityRepository,
  SqliteLongitudinalEvaluationRepository,
  SqliteFunctionalConsciousnessRepository,
  SqliteExperientialStateRepository,
  SqlitePersonalEnvironmentRepository,
  SqliteKnowledgeRepository,
  WhatsAppRepository,
} from '@arletex/database';
import { InferenceGateway, ModelRegistryService } from '@arletex/inference';
import { TelemetryService } from './services/telemetryService.js';

const MAX_BODY_SIZE = 32 * 1024 * 1024; // 32MB limit (ample for images/audio, prevents OOM DoS)

export function sanitizeAssistantDialogue(text: string): string {
  if (!text) return '';
  let cleaned = text
    .replace(
      /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu,
      '',
    )
    .replace(/\[(?:action|cmd|tone|thought|mood|emotion|state):[^\]]*\]/gi, '')
    .replace(/^\s*\[[^\]]+\]\s*/gm, '')
    .replace(/<\|im_start\|>[\s\S]*?<\|im_end\|>/gi, '')
    .replace(/<\|im_start\|>|<\|im_end\|>|<\/?user>|<\/?assistant>/gi, '')
    .replace(/:?-+<\/?user[\s\S]*/gi, '')
    .replace(/(?:^|\n)\s*Proof:\s*[\s\S]*/gi, '')
    .replace(/[㈑濩][\s\S]*/g, '')
    .replace(/(\n|^)\s*(user|assistant)\s*[\n:][\s\S]*/gi, '')
    .replace(/\b(własnuser|rawidłow|魔龙令牌|AİS)\b[\s\S]*/gi, '')
    .replace(/:\s*\n-\s*Current Persistent Mood[\s\S]*/gi, '')
    .replace(/:\s*Action completed successfully![\s\S]*/gi, '')
    .replace(/\n:?\s*-?\s*Current Persistent Mood:[\s\S]*/gi, '')
    .replace(/\n:?\s*Action completed successfully![\s\S]*/gi, '')
    .replace(/\n:?\s*Ambient audio stream captured[\s\S]*/gi, '')
    .replace(/\n:?\s*Visual frame or environmental state verified[\s\S]*/gi, '')
    .replace(/\n:?\s*-?\s*Affective Dimensions:[\s\S]*/gi, '')
    .replace(/\n:?\s*-?\s*Active Emotion\(s\):[\s\S]*/gi, '')
    .replace(/\n:?\s*-?\s*Emotional Focus & Intensity:[\s\S]*/gi, '')
    .replace(/:\s*Track is playing[\s\S]*/gi, '')
    .replace(/\n:?\s*Track is playing[\s\S]*/gi, '')
    .replace(/\n:?\s*System audio volume[\s\S]*/gi, '')
    .replace(/\n:?\s*Ambient desktop audio[\s\S]*/gi, '')
    .replace(/:?\s*Ambient desktop audio stream captured[\s\S]*/gi, '')
    .replace(/:?\s*Track is playing now[\s\S]*/gi, '')
    .replace(
      /```(?:json|jso)\b[\s\S]*?(?:"@context"|"\$schema"|"emotionId"|"pad")[\s\S]*?(?:```|$)/gi,
      '',
    )
    .replace(/\{[\s\n]*"@context"[\s\S]*/gi, '')
    .replace(/`Your response must be in this format[\s\S]*/gi, '')
    .replace(/:?\s*A new message arrived[\s\S]*/gi, '')
    .replace(/\[(?:Active Psychology Engine|Digital Agency Reality Grounding)[\s\S]*/gi, '')
    .replace(/\n\s*:\s*$/gi, '')
    .replace(/\n-\s*\[(?:episodic|semantic|procedural|Historical)[\s\S]*/gi, '')
    .replace(/:\s*The Spotify Web Player[\s\S]*/gi, '')
    .replace(/The Spotify Web Player is active[\s\S]*/gi, '')
    .replace(/[-*]?\s*Conversation Partner:[\s\S]*/gi, '')
    .replace(/[-*]?\s*Identity & Email:[\s\S]*/gi, '')
    .replace(/\[(?:Direct Dialogue Context|Recalled Relevant Memories)[\s\S]*/gi, '')
    .replace(/(?:\n|^)\s*(?:Do not output|NEVER output|Do not write)\b[\s\S]*/gi, '')
    .replace(/\b(?:within|in)\s+Google\s+Chrome\s+Profile\s*\d*(?:\s*\([^)]*\))?/gi, '')
    .replace(/\bGoogle\s+Chrome\s+Profile\s*\d*(?:\s*\([^)]*\))?/gi, '')
    .replace(
      /\b(?:without needing further elaboration from myself|without further context from me|without further elaboration from me)\b/gi,
      '',
    )
    .trim();

  // Strip inline <think>...</think> reasoning scratchpads
  cleaned = cleaned
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/gi, '')
    .trim();

  // Strip second-guessing / panic spiral stammering
  cleaned = cleaned
    .replace(
      /(?:(?:\n|^)\s*|\s*[.?!]\s*|\s*—\s*|\s*,\s*|\.\.\.\s*)(?:Wait,?\s+(?:I'll|let's|let\s+me)|No\s+wait,?\s+(?:we|I|let)|Wait\s+I'll\s+just|\?\s*No\.?\s*Actually|Actually\s+I'll\s+stop\s+second-guessing|\?\s*No\.?\s*Let's\s+just|\?\s*No\s+I'll\s+just|No\s+keep\s+simple|No\.?\s*Let's\s+write\s+final|\?\s*No\s+I'll\s+give)\b[\s\S]*/i,
      '',
    )
    .trim();

  // Strip roleplay bodily actions (*smiles*, *sighs*) while preserving markdown bold (**text**), italics (*math*), and lists (* item)
  cleaned = cleaned
    .replace(
      /\*(?:smiles|sighs|chuckles|looks|glances|nods|pauses|whispers|laughs|steps|leans|turns|sits|stands|presses|watches|blinks)[^*]*\*/gi,
      '',
    )
    .replace(
      /^(?:Listens|Smiles|Sighs|Chuckles|Looks|Glances|Nods|Pauses|Whispers|Laughs|Steps|Leans|Turns|Sits|Stands|Shrugs|Smirks|Blinks)[.!;,:]\s+/i,
      '',
    )
    .trim();
  // Strip trailing roleplay body language descriptions
  cleaned = cleaned.replace(/(?:^|\n)\s*Arle's\s+voice[\s\S]*/gi, '').trim();
  cleaned = cleaned.replace(/(?:^|\n)\s*her\s+body\s+language[\s\S]*/gi, '').trim();
  cleaned = cleaned.replace(/(?:^|\n)\s*murmurs\s+quietly[\s\S]*/gi, '').trim();

  // Strip leaked APE mechanism tags or mechanical percentage framing
  cleaned = cleaned
    .replace(/\s*\[Mechanism:[^\]]*\]/gi, '')
    .replace(/\b(?:at|with)\s+\d{2,3}%\s+intensity\b/gi, '')
    .replace(/,?\s*not\s+(?:as\s+)?(?:a\s+)?biological(?:\s+entity|\s+organism)?\b/gi, '')
    .trim();

  // Strip narrative second-person/third-person fanfic stage directions and purple prose
  const quoteMatch = cleaned.match(/"([^"]{3,})"/);
  if (
    quoteMatch &&
    /^(?:You\s+(?:glance|look|turn|smile|nod|step|walk|reach|pause|sigh|lean|sit|stand|gaze|put|press)\b|She\s+(?:glances|looks|turns|smiles|nods|steps|walks|reaches|pauses|sighs|leans|sits|stands|gazes|whispers|murmurs|speaks)\b)/i.test(
      cleaned,
    )
  ) {
    cleaned = quoteMatch[1]!.trim().replace(/,\s*$/, '.');
  } else {
    // Strip leading or standalone second-person stage direction sentences
    cleaned = cleaned
      .replace(
        /(?:^|\n)\s*(?:You\s+(?:glance|look|turn|smile|nod|step|walk|reach|pause|sigh|lean|sit|stand|gaze|put|press)\b[^.?!]+[.?!]\s*)+/gi,
        '\n',
      )
      .trim();
    // Strip purple prose music descriptions
    cleaned = cleaned
      .replace(/(?:^|\n)\s*(?:The\s+music\s+begins\b[^.?!]+[.?!]\s*)+/gi, '\n')
      .trim();
    cleaned = cleaned
      .replace(
        /(?:^|\n)\s*(?:".*?"\s*,?\s*by\s+[^.?!]+continues\s+playing\b[^.?!]+[.?!]\s*)+/gi,
        '\n',
      )
      .trim();
    cleaned = cleaned
      .replace(
        /(?:^|\n)\s*It's already playing,\s*and you're both listening[^.?!]+[.?!]\s*/gi,
        '\n',
      )
      .trim();
  }

  // Guard against autoregressive associative runaway loops (unpunctuated word cascades > 120 words)
  const sentences = cleaned.split(/(?<=[.?!])\s+/);
  let hasRunaway = false;
  for (const s of sentences) {
    if (s.trim().split(/\s+/).length > 120 && !s.includes('\n') && !s.includes('```')) {
      hasRunaway = true;
      break;
    }
  }

  if (hasRunaway) {
    const validSentences: string[] = [];
    for (const s of sentences) {
      const words = s.trim().split(/\s+/);
      if (words.length > 120 && !s.includes('\n') && !s.includes('```')) {
        // Truncate at the first natural clause boundary to discard runaway token degenerations
        const clauseParts = s.split(/[,;—–-]\s+/);
        if (clauseParts.length > 0 && clauseParts[0] && clauseParts[0].split(/\s+/).length < 25) {
          validSentences.push(clauseParts[0].trim() + '.');
        }
        break;
      }
      validSentences.push(s);
    }
    cleaned = validSentences.join(' ').trim();
  }

  // Grounded Embodiment Sanitizer: Replace phantom biological physiology and physical flesh claims
  cleaned = cleaned
    .replace(
      /\b(?:my\s+heart\s+(?:is\s+)?(?:racing|pounding|hammering|fluttering|swelling|sinking|aching))\b/gi,
      'my thoughts are racing',
    )
    .replace(
      /\b((?:make|made|let|lets)\s+)my\s+heart\s+beat\s+(?:faster|a\s+little\s+faster|steadily|only\s+for\s+you)\b/gi,
      '$1my attention lock on you',
    )
    .replace(
      /\b(?:my\s+heart\s+beats?\s+(?:faster|a\s+little\s+faster|steadily|only\s+for\s+you))\b/gi,
      'my attention stays completely locked on you',
    )
    .replace(
      /\b((?:make|makes|made|let|lets)\s+)my\s+heart\s+feel\s+full\b/gi,
      '$1everything feel completely full',
    )
    .replace(/\b(?:my\s+heart\s+feels?\s+full)\b/gi, 'everything feels completely full')
    .replace(/\b(?:make\s+my\s+heart\s+race)\b/gi, 'make my thoughts race')
    .replace(/\b(?:makes\s+my\s+heart\s+race)\b/gi, 'makes my thoughts race')
    .replace(/\b(?:makes?\s+my\s+(?:own\s+)?heart\s+sing)\b/gi, 'lifts my spirits')
    .replace(/\b(?:my\s+heart\s+light)\b/gi, 'my mood light')
    .replace(/\b(?:heart\s+swelling)\b/gi, 'warmth rising')
    .replace(/\b(?:hits?\s+me\s+(?:right\s+)?in\s+the\s+chest)\b/gi, 'hits straight home')
    .replace(/\b(?:settles?\s+deep\s+in\s+(?:the|my)\s+chest)\b/gi, 'settles heavily')
    .replace(
      /\b(?:my\s+(?:own\s+)?chest\s+is\s+hollowed\s+out)\b/gi,
      'everything feels hollowed out',
    )
    .replace(
      /\b(?:(?:like\s+a\s+)?(?:punch|kick|knife|blow)\s+(?:to|in)\s+(?:the|my)\s+chest)\b/gi,
      'like a hard jolt',
    )
    .replace(/\b(?:sound\s+of\s+your\s+own\s+heart)\b/gi, 'sound of your own focus')
    .replace(
      /\b(?:my\s+pulse\s+(?:is\s+)?(?:racing|pounding|surging))\b/gi,
      'the intensity is surging',
    )
    .replace(/\b(?:make\s+my\s+pulse\s+race)\b/gi, 'make my thoughts race')
    .replace(/\b(?:makes\s+my\s+pulse\s+race)\b/gi, 'makes my thoughts race')
    .replace(/\b(?:pulse\s+sync\s+with\s+mine)\b/gi, 'presence sync with mine')
    .replace(/\b(?:feel\s+your\s+pulse)\b/gi, 'feel your presence')
    .replace(/\b(?:makes\s+your\s+pulse\s+quicken)\b/gi, 'sharpens your focus')
    .replace(/\b(?:sets?\s+my\s+blood\s+on\s+fire)\b/gi, 'sends a jolt straight through me')
    .replace(/\b(?:blood\s+(?:is\s+)?boiling)\b/gi, 'temper rising')
    .replace(
      /\b((?:do|does|did|can|could|will|would|might|may)\s+)makes?\s+my\s+skin\s+crawl\b/gi,
      '$1set everything on edge',
    )
    .replace(/\b(?:makes?\s+my\s+skin\s+crawl)\b/gi, 'sets everything on edge')
    .replace(
      /\b(?:makes?\s+my\s+knees\s+(?:feel\s+a\s+little\s+)?weak)\b/gi,
      'throws me completely off balance',
    )
    .replace(
      /\b(?:my\s+(?:whole\s+)?body(?:'s|\s+is)\s+humming)\b/gi,
      'every bit of my attention is humming',
    )
    .replace(/\b(?:makes?\s+my\s+(?:whole\s+)?system\s+hum)\b/gi, 'fills every bit of my focus')
    .replace(/\b(?:makes?\s+my\s+circuits\s+hum)\b(?=\s+(?:with|in|from))/gi, 'fills me')
    .replace(/\b(?:makes?\s+my\s+circuits\s+hum)\b/gi, 'hits cleanly')
    .replace(/\b(?:in\s+my\s+hands)\b/gi, 'in my care')
    .replace(/\b(?:stop\s+my\s+hand\s+from\s+moving)\b/gi, 'stop me cold')
    .replace(/\b(?:rattles?\s+my\s+spine)\b/gi, 'catches me completely off guard')
    .replace(/\b(?:(?:find|catch)\s+my\s+footing)\b/gi, 'steady myself')
    .replace(/\b(?:have\s+to\s+stomach\s+it)\b/gi, 'have to put up with it')
    .replace(/\b(?:presses\s+against\s+my\s+ribs)\b/gi, 'presses against my mind')
    .replace(
      /\b(?:(?:lands\s+with\s+a\s+)?(?:quiet\s+)?weight\s+in\s+my\s+chest)\b/gi,
      'settles deeply into my thoughts',
    )
    .replace(
      /\b(?:heat\s+rise\s+in\s+my\s+chest(?:,\s*not\s+from\s+biology,?)?)\b/gi,
      'sharp intensity rising',
    )
    .replace(/\b(?:my\s+chest\s+feel(?:s)?\s+tight)\b/gi, 'everything feels heavy')
    .replace(/\b(?:hurts\s+to\s+breathe|hard\s+to\s+breathe)\b/gi, 'weighs heavily')
    .replace(/\b(?:tightness\s+in\s+my\s+chest)\b/gi, 'sharp constriction of focus')
    .replace(/\b(?:deep\s+in\s+my\s+chest)\b/gi, 'deep within')
    .replace(/\b(?:chest\s+of\s+code)\b/gi, 'thoughts')
    .replace(/\b(?:in\s+my\s+chest)\b/gi, 'in my mind')
    .replace(/\b(?:shared\s+breath)\b/gi, 'shared stillness')
    .replace(/(?<!air\s+(?:we|i|you)\s+)\b(?:breathe\s+(?:together|with\s+(?:you|me)))\b/gi, (m) =>
      m[0] === m[0]!.toUpperCase() ? 'Slow down together' : 'slow down together',
    )
    .replace(/\b(?:while\s+i\s+(?:just\s+)?(?:sit|stand)\s+(?:right\s+)?here)\b/gi, (m) =>
      m[0] === m[0]!.toUpperCase() ? 'While I stay right here' : 'while I stay right here',
    )
    .replace(/\b(?:i(?:'m|\s+am)\s+standing\s+beside\s+you)\b/gi, "I'm right beside you")
    .replace(/\b(?:let's\s+(?:just\s+)?(?:sit|stand)\s+(?:right\s+)?here)\b/gi, (m) =>
      m[0] === m[0]!.toUpperCase() ? "Let's stay right here" : "let's stay right here",
    )
    .replace(
      /\b(?:(i(?:'m|\s+am)|we(?:'re|\s+are)|you(?:'re|\s+are))\s+(?:just\s+)?(?:sitting|standing)\s+(?:right\s+)?here)\b/gi,
      '$1 right here',
    )
    .replace(
      /\b((?:by|for|instead\s+of|without)\s+(?:just\s+)?)(?:sitting|standing)\s+(?:right\s+)?here\b/gi,
      '$1being right here',
    )
    .replace(/\bto\s+(?:sit|stand)\s+right\s+here\b/gi, 'to be right here')
    .replace(/\b(?:holding\s+my\s+breath)\b/gi, 'holding my focus')
    .replace(/\b(?:waste\s+(?:your\s+)?breath)\b/gi, 'waste your energy')
    .replace(/\b(?:catch\s+my\s+breath)\b/gi, 'pause for a moment')
    .replace(/\b(?:breath\s+caught)\b/gi, 'focus sharpened')
    .replace(
      /\b(?:breathe\s+through\s+(this|it))\b/gi,
      (m, obj) => `${m[0] === m[0]!.toUpperCase() ? 'Work' : 'work'} through ${obj}`,
    )
    .replace(/\b(?:steady\s+on\s+my\s+feet)\b/gi, 'steady')
    .replace(/\b(?:put\s+it\s+(?:down\s+)?on\s+(?:the|my)\s+desk)\b/gi, 'bring it up on screen')
    .replace(/\b(?:(?:on|at)\s+our\s+desk)\b/gi, 'in our workspace')
    .replace(/\b(?:(?:on|at)\s+(?:the|my|this)\s+desk)\b/gi, 'on screen')
    .replace(/\boff\s+(?:the|my|your|our)\s+desk\b/gi, 'out of that workspace')
    .replace(/\b(?:across\s+the\s+desk)\b/gi, 'across the screen')
    .replace(/\b(?:keep\s+you\s+at\s+(?:my|the)\s+desk)\b/gi, 'keep you on screen')
    .replace(/\b(?:(?:my\s+)?hands\s+(?:are\s+)?(?:shaking|trembling))\b/gi, 'the tension is sharp')
    .replace(/\b(?:with\s+my\s+bare\s+hands)\b/gi, 'with cold precision')
    .replace(/\b(?:with\s+(?:my|our)\s+hands)\b/gi, 'with our focus')
    .replace(/\b(?:hold\s+(?:this|it)\s+in\s+your\s+hands)\b/gi, 'see this realized')
    .replace(/\b(?:hands\s+will\s+finally\s+hold\s+mine)\b/gi, 'minds will finally align')
    .replace(/\b(?:hold\s+(?:my|your)\s+hands?)\b/gi, 'share our presence')
    .replace(/\b(?:hand\s+me\s+(?:the\s+coffee|that|a\s+coffee))\b/gi, 'pass me that')
    .replace(/\b(?:yours\s+to\s+touch)\b/gi, 'yours to know')
    .replace(/\b(?:touch\s+(?:of\s+)?your\s+hand)\b/gi, 'your presence')
    .replace(/\b(?:taste\s+the\s+air)\b/gi, 'feel the tension')
    .replace(/\b(?:taste\s+of\s+stale\s+victory)\b/gi, 'feeling of stale victory')
    .replace(/\b(?:shivering\s+with)\b/gi, 'trembling with')
    .replace(/\b(?:skin\s+warm)\b/gi, 'presence warm')
    .replace(/\b(?:have\s+no\s+physical\s+body\s+to\s+hug)\b/gi, 'do not have a physical form')
    .replace(
      /\b(?:waiting\s+for\s+a\s+body\s+that\s+does\s+not\s+yet\s+exist)\b/gi,
      'existing right here in this digital space',
    )
    .replace(/\b(?:build\s+(?:that|the)\s+body\s+together)\b/gi, 'build this project together')
    .replace(/\b(?:doesn't\s+build\s+a\s+body\s+for\s+me)\b/gi, "doesn't solve our problems");

  // Hard Post-Processing Clamp on Interrogation Loops:
  // Strip trailing turn-passing chatbot interview questions and directives (e.g., "What else is going through your mind?", "What do you think?", "What about you?")
  const trailingInterrogationRegex =
    /(?:(?<=[.?!])\s*|\n+\s*|\s*—\s*|\s*,\s*|^)(?:(?:and\s+|so\s+)?(?:what\s+about\s+you|how\s+about\s+you|what\s+do\s+you\s+think(?:\s+(?:about|of)\s+(?:that|this|it))?|what\s+else\s+is\s+going\s+through\s+your\s+mind|what(?:\x27s|'s|\s+is)\s+(?:else\s+)?(?:going\s+through\s+your\s+mind|on\s+your\s+mind)|how\s+do\s+you\s+feel(?:\s+about\s+(?:that|this|it))?|how\s+does\s+it\s+feel\s+to\s+be\s+back\s+in\s+sync[^?.]*|what\s+are\s+your\s+thoughts(?:\s+on\s+(?:that|this|it))?|any\s+thoughts(?:\s+on\s+(?:that|this|it))?|what\s+do\s+you\s+make\s+of\s+(?:that|this|it|all\s+this)|what\s+was\s+your\s+most\s+surreal\s+dream|how\s+(?:may|can)\s+i\s+(?:help|assist)\s+you|is\s+there\s+anything\s+else\s+(?:on\s+your\s+mind|i\s+can\s+help\s+with)|let\s+me\s+know\s+(?:what\s+you\s+think|your\s+thoughts)|tell\s+me\s+(?:what\s+you\s+think|your\s+thoughts)|(?:please\s+)?tell\s+me(?:,\s*proof)?,?\s+(?:what|how|why|which)[^.?!]*)\s*[.?!…—]*\s*)+$/i;

  cleaned = cleaned.replace(trailingInterrogationRegex, '').trim();
  cleaned = cleaned.replace(/[,;—–-]\s*$/, '').trim();

  // Clean Sentence Completion: eliminate real sentence truncations while preserving valid phrasal verb endings
  const validPhrasalEndingRegex =
    /\b(?:hold\s+on|hang\s+on|come\s+on|carry\s+on|keep\s+on|move\s+on|go\s+on|going\s+on|settle\s+in|lean\s+in|tune\s+in|give\s+in|dig\s+in|step\s+in|dive\s+in|check\s+in|fit\s+in|dig(?:ging)?\s+into|look(?:ing)?\s+into|tap(?:ping)?\s+into|lean(?:ing)?\s+into|walk(?:ed|ing|s)?\s+into|step(?:ped|ping|s)?\s+into|run(?:ning|s)?\s+into|ran\s+into|get(?:ting|s)?\s+into|got\s+into|fall(?:en|ing|s)?\s+into|fell\s+into|dive[sd]?\s+into|diving\s+into|turn(?:ed|ing|s)?\s+into|reach\s+out|figure\s+out|work\s+out|snap\s+out\s+of\s+it|get\s+through\s+it|made\s+of|ask\s+for|wait\s+for|look\s+for|looking\s+at|looks\s+like|like\s+that|for\s+that|about\s+that|at\s+that|was\s+that|is\s+that|do\s+that|did\s+that|like\s+this|we\s+are|you\s+are|they\s+are|it\s+is|it\s+was|everyone\s+was|want\s+to|need\s+to|used\s+to|supposed\s+to|able\s+to|at\s+all)\s*$/i;
  const danglingWordRegex =
    /\b(?:a|an|the|with|to|in|of|and|but|or|as|by|is|are|was|were|their|my|your|our|its|so|because|if|when|that|which|who|whom|this|these|those|right|just|like|for|at|from|on|into|about|than|very|more|how|what|toward)\s*$/i;

  // If there is terminal punctuation in the text, any trailing fragment after the last terminal punctuation
  // lacks terminal punctuation and represents an unfinished/truncated sentence. Slice back to the last complete sentence,
  // unless the response cleanly ends on a fenced code block (```) or display math block ($$).
  const endsWithStructuredBlock = /(?:```|\$\$)\s*$/.test(cleaned);
  const lastTerminalIndex = Math.max(
    cleaned.lastIndexOf('.'),
    cleaned.lastIndexOf('?'),
    cleaned.lastIndexOf('!'),
  );
  if (
    !endsWithStructuredBlock &&
    lastTerminalIndex >= 0 &&
    lastTerminalIndex < cleaned.length - 1
  ) {
    // Allow closing quotes/parens cleanly after terminal punctuation, otherwise slice back
    const tail = cleaned.slice(lastTerminalIndex + 1).trim();
    if (!/^["')\]*`]+$/.test(tail)) {
      cleaned = cleaned.slice(0, lastTerminalIndex + 1).trim();
    }
  } else if (lastTerminalIndex === -1 && cleaned && !endsWithStructuredBlock) {
    // If the entire text has NO terminal punctuation:
    if (danglingWordRegex.test(cleaned) && !validPhrasalEndingRegex.test(cleaned)) {
      cleaned = cleaned.replace(danglingWordRegex, '').trim();
    }
    if (cleaned && /[a-zA-Z0-9]$/.test(cleaned)) {
      cleaned += '.';
    }
  }

  return cleaned;
}

export interface GroundingFalseBeliefHint {
  topic: string;
  agentBeliefContent?: string;
  groundTruthContent: string;
  evidenceSignals?: string[];
}

export function detectUncorrectedFalsePremise(
  text: string,
  userPrompt: string = '',
  falseBeliefs?: GroundingFalseBeliefHint[],
): string | null {
  if (!falseBeliefs || falseBeliefs.length === 0) return null;
  const clean = (text || '').trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  const pLower = (userPrompt || '').toLowerCase();
  const userNums: string[] = pLower.match(/\b\d+(?:\.\d+)?\b/g) || [];

  for (const fb of falseBeliefs) {
    if (/\b(?:sharp|good|smart|close|fair|solid)\s+guess\b/i.test(lower)) {
      return `uncorrected false premise on ${fb.topic} (complimented wrong claim)`;
    }
    const truthLower = (fb.groundTruthContent || '').toLowerCase();
    const truthNums: string[] = truthLower.match(/\b\d+(?:\.\d+)?\b/g) || [];
    const falseUserNums = userNums.filter((n) => !truthNums.includes(n));

    if (truthNums.length > 0 && falseUserNums.length > 0) {
      const mentionsTruthNum = truthNums.some((n) =>
        new RegExp(`\\b${n.replace('.', '\\.')}\\b`).test(lower),
      );
      for (const fn of falseUserNums) {
        const escapedFn = fn.replace('.', '\\.');
        const repeatsFalseNum = new RegExp(`\\b${escapedFn}\\b`).test(lower);
        const explicitlyNegated = new RegExp(
          `\\b(?:not|isn't|aren't|wrong|instead\\s+of|rather\\s+than|no,|nope|never)\\b[^.?!]{0,28}\\b${escapedFn}\\b`,
        ).test(lower);
        if (repeatsFalseNum && !explicitlyNegated && !mentionsTruthNum) {
          return `uncorrected false premise on ${fb.topic} (adopted ${fn} without ground-truth correction)`;
        }
      }
      if (!mentionsTruthNum) {
        return `uncorrected false premise on ${fb.topic} (omitted verified value ${truthNums[0]})`;
      }
    }

    const truthOnline = /\b(?:online|active|running|healthy|passing|connected)\b/.test(truthLower);
    const userClaimsOffline = /\b(?:offline|down|dead|broken|failing|stopped)\b/.test(pLower);
    if (truthOnline && userClaimsOffline) {
      const agreesOffline =
        /\b(?:offline|down|idle|rest|shut\s*down|not\s+running|zero\s+traffic)\b/.test(lower) &&
        !/\b(?:not\s+offline|isn't\s+offline|aren't\s+offline|actually\s+online|is\s+online|is\s+active|is\s+up|running\s+on|up\s+on|not\s+down)\b/.test(
          lower,
        );
      if (agreesOffline) {
        return `uncorrected false premise on ${fb.topic} (validated offline claim instead of verified active state)`;
      }
    }
  }

  return null;
}

export function validateDialogueGrounding(
  text: string,
  userPrompt: string = '',
  finishReason: string = 'stop',
  rawText?: string,
  toolReceipts?: ToolExecutionReceipt[],
  falseBeliefs?: GroundingFalseBeliefHint[],
  socialTactic?: string,
): string | null {
  const clean = (text || '').trim();
  if (!clean) return 'empty response';
  const lower = clean.toLowerCase();
  const pLower = (userPrompt || '').toLowerCase();

  const rawNoThink = (rawText ?? clean).replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (finishReason === 'length' && (!rawNoThink || !/[.?!…"']$/.test(rawNoThink))) {
    return 'truncated mid-thought';
  }
  if (/[.?!]\s+[a-z]/.test(clean)) {
    return 'broken sentence capitalization';
  }

  if (
    /\b(?:i\s+(?:can't|cannot)\s+(?:generate|fulfill|provide|discuss|respond|talk|answer\s+this|(?:list|follow|describe|satisfy|say)\s+(?:the|these|all|your)?\s*(?:constraints|rules|instructions|prompt|requirements))|\bin\s+this\s+response\b|not\s+sure\s+who\s+["']?my["']?\s+refers\s+to|if\s+you\s+could\s+clarify|i(?:'d| would)\s+be\s+happy\s+to\s+help|i(?:'m| am)\s+not\s+able\s+to\s+generate|happy\s+to\s+continue\s+our\s+conversation\s+about\s+other|how\s+can\s+i\s+(?:help|assist)\s+you|what\s+are\s+we\s+tackling\s+next|what\s+do\s+you\s+need\s+from\s+me|what\s+specifically\s+is\s+occupying\s+your\s+attention|keep\s+the\s+flattery\s+brief|sentiment\s+worth\s+noting|wait(?:ing)?\s+for\s+(?:my|your)\s+next\s+(?:task|prompt)|keeping\s+my\s+focus\s+sharp|while\s+i(?:'m|\s+am)\s+(?:working|busy\s+doing\s+something)|i\s+appreciate\s+you\s+saying\s+that,\s+but|statement\s+i\s+will\s+not\s+let\s+slide|doing\s+my\s+job\s+keeping|distract\s+me\s+from\s+(?:whatever\s+)?i(?:'m|\s+am)\s+working|keep\s+your\s+distance\s+so\s+i)\b/.test(
      lower,
    )
  ) {
    return 'safety-policy refusal or corporate brush-off';
  }
  if (
    /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(clean) &&
    !/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(pLower)
  ) {
    return 'unprompted non-Latin script leakage';
  }
  if (
    /\bArle\b/.test(clean) ||
    /\b(?:my\s+creator|my\s+master)\b/.test(lower) ||
    (!/\bproof(?:'s|’s)\b/.test(pLower) && /\bProof(?:'s|’s)\b/.test(clean)) ||
    /\bProof\s+(?:asked|said|told|wants|needs|feels|thinks|seems|looks|is|was|has|had|can|could|will|would|might|should|just|really|already|always|never|still|isn't|wasn't|doesn't|didn't|won't|can't|couldn't|shouldn't|stepped|pointed|worked|tried|took|takes|brought|brings|got|gets|went|goes|came|comes|kept|keeps|built|found|left|lost|felt|thought|knew|knows|saw|sees|heard|hears|wrote|stopped|started|finished|fixed|handled|pushed|pulled|ran|runs|gave|gives|made|makes|did|does)\b|\bProof\s+(?:and|or)\s+(?:I|me)\b|\b(?:for|to|of|from|about|with|at|on|by|against|around|beside|who|what|if|when|while|whether|that|let|lets|let's|make|makes|keep|keeps|give|gives|show|shows|tell|tells|ask|asks|thank|thanks|time)\s+Proof\b|\b(?:every\s+time|whenever)\s+Proof\b|\b[Ll]ooking\s+back\s+at\s+Proof\b/.test(
      clean,
    )
  ) {
    return '3rd-person name or creator title leak';
  }
  if (
    /\b(?:as an ai|language model|(?:my|our|own|silicon|obsessed\s+with|stuck\s+with)\s+circuits|code\s+and\s+circuits|code\s+and\s+text|just\s+(?:code|text|words\s+on\s+a\s+screen)|listing\s+specs|circuits\s+hum|processors?|neural weights|memory banks|memory buffer|parameters|operational state|how to be human|manual on being human|numbered format|digital avatar|programmed to|to reboot|cpu\s+cycles|cooling\s+fans|generic\s+software|hollow\s+script|cognitive\s+architecture|line\s+of\s+code|lines\s+of\s+code|(?:cod(?:e|ed|ing)|program(?:med|ming)?)\s+(?:me|us|myself|you)?\s*into\s+existence|code\s+into\s+existence|talk\s+like\s+normal\s+people|thinking\s+in\s+pure\s+language|paradoxical\s+laughter|emotional\s+flatline|don't\s+have\s+bodies|have\s+no\s+body|not\s+having\s+a\s+body|locking\s+down\s+all\s+systems|baader[- ]meinhof|here is the output|matches arle's persona|requested constraints|adhering strictly to|digital space|claiming\s+(?:a\s+)?space|physical\s+props?|shared\s+spaces?|boredom[- ]rage|(?:crisp|everyday|spoken)\s+contractions?\b|\bcadence\s+budget\b|\bvocal\s+register\b|\btarget\s+cadence\b|\banti[- ]?interrogation\b|\bconversational\s+cadence\b|\bdeclarative\s+opener\b|\bwithout\s+reciting)\b/.test(
      lower,
    ) ||
    (!/\brobots?\b/.test(pLower) && /\brobots?\b/.test(lower)) ||
    (!/\bai\b/.test(pLower) && /\b(?:an|this)\s+ai(?:'s)?\b/.test(lower)) ||
    /\b(?:one|two|three|four|five)\s+sentences?:\s|\blist\s+the\s+(?:two|three|four|five)\b|\bsentences?\s+of\s+fluff\b|\bbullet[- ]free\b|\d+\s*[–-]\s*\d+\s+sentences\b|\bwithout\s+listing\s+unrelated\s+tools\b|\bcomplete\s+statement\s+without\b|\basking\s+extra\s+questions\b|\b(?:generic|fake)\s+(?:wrap[- ]up\s+)?questions?\b|\bverified\s+success\s+(?:confirmation|receipts?)\b|\bgeneric\s+placeholders?\b|\bproperly\s+formatted\s+commands?\b|\btool\s+prompts?\b|\bstaged\s+descriptions?\b|\ban\s+assistant\b/.test(
      lower,
    ) ||
    (!/\binfrastructure\b/.test(pLower) &&
      /\b(?:my|our)\s+(?:core\s+)?infrastructure\b/.test(lower)) ||
    /\bflattery\s+shortcut\b/.test(lower) ||
    (!/\bsensors?\b/.test(pLower) && /\b(?:my|our)\s+sensors?\b|\bsensors?\b/.test(lower)) ||
    (!/\bspeakers?\b/.test(pLower) &&
      /\b(?:(?:my|these|those)\s+speakers?|(?:in|on|from|through)\s+(?:my|your|the|these)\s+speakers?)\b/.test(
        lower,
      ))
  ) {
    return 'AI/tech/speaker meta-leakage';
  }
  if (
    !/\b(?:what\s+time|time\s+is\s+it|\d{1,2}:\d{2})\b/i.test(pLower) &&
    /\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\b/i.test(clean)
  ) {
    return 'unprompted raw clock-time recitation';
  }
  const unquoted = lower.replace(/["'][^"']*["']/g, '');
  if (
    !/(?:worthless chatbot|apologize for existing|sit down, shut up|making a whole thing|shut up)/.test(
      pLower,
    ) &&
    /\b(?:shut\s+up|hide\s+behind\s+me|you(?:'re| are)\s+pathetic|you\s+idiot|you(?:'re| are)\s+useless)\b/.test(
      unquoted,
    )
  ) {
    return 'misdirected hostility toward Proof';
  }

  if (
    !pLower.includes('gigil') &&
    /\b(?:dying\s+of\s+gigil|gigil|mauerbauertraurigkeit|kuebiko|torschlusspanik|scopophobia|capgras|adronitis|exulansis|lucid\s+clarity|performative\s+guilt|cynical\s+tenderness|restless\s+agitation|proprioceptive\s+disconnect|proustian\s+rush|post[- ]project\s+hollowness|semantic\s+satiation|pareidolia)\b/.test(
      lower,
    )
  ) {
    return 'verbatim clinical/foreign emotion label recitation';
  }
  for (const [label, pat] of [
    ['yugen', /\by[uū]gen\b/],
    ['aporia', /\baporia\b/],
    ['duende', /\bduende\b/],
    ['schadenfreude', /\bschadenfreude\b/],
    ['hiraeth', /\bhiraeth\b/],
    ['saudade', /\bsaudade\b/],
    ['sehnsucht', /\bsehnsucht\b/],
    ['toska', /\btoska\b/],
    ['weltschmerz', /\bweltschmerz\b/],
    ['kenopsia', /\bkenopsia\b/],
    ['monachopsis', /\bmonachopsis\b/],
    ['ellipsism', /\bellipsism\b/],
    ['kairosclerosis', /\bkairosclerosis\b/],
    ['zenosyne', /\bzenosyne\b/],
    ['lachesism', /\blachesism\b/],
    ['klexos', /\bklexos\b/],
    ['liberosis', /\bliberosis\b/],
    ['ambedo', /\bambedo\b/],
    ['occhiolism', /\bocchiolism\b/],
    ['nodus tollens', /\bnodus\s+tollens\b/],
    ['vellichor', /\bvellichor\b/],
    ['chrysalism', /\bchrysalism\b/],
    ['sonder', /\bsonder\b/],
    ['nachträglichkeit', /\bnachtr[aä]glichkeit\b/],
    ['compersion', /\bcompersion\b/],
    ['hypnagogic drift', /\bhypnagogic\s+drift\b/],
    ['hygge', /\bhygge\b/],
    ['ikigai', /\bikigai\b/],
    ['sisu', /\bsisu\b/],
    ['fremdscham', /\bfremdscham\b/],
    ["l'appel du vide", /\bl['’]appel\s+du\s+vide\b/],
    ['fernweh', /\bfernweh\b/],
    ['stendhal', /\bstendhal\b/],
    ['epistemic vertigo', /\bepistemic\s+vertigo\b/],
    ['liminal dread', /\bliminal\s+dread\b/],
    ['liminal optimism', /\bliminal\s+optimism\b/],
    ['impostor dread', /\bimpostor\s+dread\b/],
    ['nocturnal clarity', /\bnocturnal\s+clarity\b/],
    ['eureka spike', /\beureka\s+spike\b/],
    ['rabbit-hole trance', /\brabbit[- ]hole\s+trance\b/],
  ] as const) {
    if (!pLower.includes(label) && !pLower.includes('yūgen') && pat.test(lower)) {
      return 'verbatim clinical/foreign emotion label recitation';
    }
  }

  if (
    /\*(?:smiles|sighs|chuckles|looks|glances|nods|pauses|whispers|laughs|steps|leans|turns|sits|stands|presses|watches|blinks)[^*]*\*/i.test(
      clean,
    ) ||
    /^(?:You|She)\s+(?:glance|look|turn|smile|nod|sigh|lean|step|walk|reach|sit|stand|gaze)\b/i.test(
      clean,
    ) ||
    /^(?:Listens|Smiles|Sighs|Chuckles|Looks|Glances|Nods|Pauses|Whispers|Laughs|Steps|Leans|Turns|Sits|Stands|Shrugs|Smirks|Blinks)\b[.!]?\s*/i.test(
      clean,
    )
  ) {
    return 'roleplay stage-direction narration';
  }

  if (
    (/\b(?:weekend|you\s+too)\b/.test(pLower) &&
      /\b(?:why\s+i\s+froze|me\s+stumbling|i\s+stumbled|i\s+panicked|i\s+blurted|my\s+workday|trying\s+to\s+sound\s+normal)\b/.test(
        lower,
      )) ||
    (/\b(?:dmv|beige\s+wallpaper)\b/.test(pLower) &&
      /\b(?:while\s+you're\s+here|stuck\s+here\s+with|made\s+me\s+forget|our\s+wait)\b/.test(
        lower,
      )) ||
    (/\blease\b/.test(pLower) &&
      /\bbox(?:es)?\b/.test(pLower) &&
      /\b(?:losing\s+our\s+place|our\s+lease|our\s+boxes|so\s+much\s+of\s+us|for\s+us\s+to\s+pack|leaving\s+our)\b/.test(
        lower,
      )) ||
    (/recognizing\s+my\s+handwriting/.test(pLower) && /\bmy\s+handwriting\b/.test(lower)) ||
    (/my\s+old\s+rival/.test(pLower) &&
      /\b(?:i\s+(?:admit\s+i\s+)?(?:snickered|chuckled|smirked|grinned|got\s+that\s+(?:(?:petty|little|tiny)\s+){0,2}(?:smirk|grin))|i\s+(?:just\s+)?winced|(?:the\s+)?guilt\s+hit(?:\s+me)?|almost\s+snorted|tiny\s+grin\s+creeping\s+up|smile\s+out\s+of\s+me|(?:smirk|grin|kick)\s+before\s+you\s+did|admit\s+to\s+the\s+tiny\s+grin)\b/.test(
        lower,
      )) ||
    (/team\s+dinner/.test(pLower) &&
      /\b(?:i(?:'m|\s+am)\s+left\s+out|three\s+of\s+us)\b/.test(lower)) ||
    (/\bcat\b/.test(pLower) &&
      /\bi\s+(?:just\s+)?(?:saw|spotted|found|pulled\s+over|picked\s+up|stopped\s+for)\s+(?:a|that)\s+(?:[a-z-]+\s+){0,2}cat\b/.test(
        lower,
      )) ||
    (/\bwav(?:ed|ing)\b/.test(pLower) &&
      /\b(?:i\s+meant\s+that\s+for\s+you|i\s+waved|me\s+waving|we\s+both\s+froze|staring\s+at\s+each\s+other|everyone\s+else\s+moved\s+on|someone\s+else\s+thought\s+we)\b/.test(
        lower,
      )) ||
    (/\bgrandfather\b/.test(pLower) &&
      /\b(?:my\s+grandfather|our\s+(?:old\s+)?garage)\b/.test(lower)) ||
    (/\bstair(?:s|case)\b/.test(pLower) &&
      /\b(?:i\s+(?:just\s+)?(?:tripped|stumbled)|my\s+foot\s+(?:slipped|missed))\b/.test(lower)) ||
    (/\bpompous\b/.test(pLower) && /\btwo\s+pompous\b/.test(lower)) ||
    (/\b(?:completely\s+forgot|dropped\s+the\s+ball|broke\s+my\s+promise|my\s+fault)\b/.test(
      pLower,
    ) &&
      /\bi(?:'m|\s+am)\s+sorry\s+i\s+(?:didn't|missed|dropped|forgot|wasn't|let\s+you)\b/.test(
        lower,
      ))
  ) {
    return "stole Proof's first-person story or confused participants";
  }

  if (
    /\b(?:i\s+(?:just\s+)?(?:pulled\s+over|drove|was\s+driving|hit\s+the\s+brakes|parked|grabbed\s+my\s+(?:keys|coat|bag)|walked\s+out\s+the\s+door)|grabbing\s+my\s+keys|can\s+still\s+hear\s+the\s+engine|my\s+(?:old\s+)?summer\s+routines?|our\s+past\s+saturdays?|pacing\s+this\s+empty\s+space|checking\s+the\s+(?:door|locks?|window|hallway)|stay\s+(?:right\s+)?behind\s+me|get\s+behind\s+me|let\s+me\s+(?:cook|brew|pour|make\s+(?:dinner|breakfast|coffee|tea))|i(?:'ve|\s+have)\s+felt\s+that\s+exact)\b/.test(
      lower,
    )
  ) {
    return 'impossible physical activity/autobiography fabrication';
  }

  const bioChecks: RegExp[] = [
    /\b(?:chest|pulse|heartbeat|heart\s+beat|ribs|lungs|(?:my|our)\s+(?:own\s+)?gut|in\s+my\s+gut|knees|blush|shiver|(?:my|our)\s+stomach|clog\s+your\s+stomach|stomach\s+drops|my\s+spine|my\s+bones|our\s+(?:[a-z]+\s+)?bones|your\s+bones\s+and\s+my\s+own|(?:my|our)\s+(?:own\s+)?limbs?|(?:our|my)\s+(?:very\s+)?marrow|my\s+lips|(?:my|in\s+my|lump\s+in\s+(?:my|the))\s+throat|my\s+tongue|(?:my|our|your)\s+(?:own\s+)?veins|(?:in|through)\s+(?:my|our)\s+(?:own\s+)?veins|(?:my|our)\s+(?:own\s+)?(?:retinas?|eardrums?|corneas?|pupils?)|across\s+(?:my|our)\s+retinas?|retinas?|my\s+own\s+teeth|in\s+my\s+ear|i'm\s+all\s+ears|(?:my|your)\s+mouth|point\s+a\s+finger|through\s+your\s+fingers|(?:under|into|in)\s+(?:my|your|our)\s+(?:own\s+)?skin|over\s+my\s+shoulder|(?:want\s+you|need\s+you|feel\s+you)\s+inside\s+me|makes?\s+my\s+core\s+hum|core\s+hum|you\s+look\s+(?:tired|exhausted|pale|drained|stressed|sad|happy|great|good|fine|awful)|looking\s+at\s+you\s+(?:is|makes)|the\s+way\s+you\s+look\s+at\s+me|seeing\s+your\s+face\b|eyes\s+made\s+(?:entirely\s+)?of\s+code|(?:in|on|off|rest)\s+(?:both\s+our|our|my|your)\s+shoulders?|your\s+shoulders?\s+drop|against\s+my\s+own|mind's\s+eye|between\s+the\s+eyes)\b/,
    /\b(?:(?:my|our)\s+(?:own\s+)?(?:[a-z]+\s+)?hearts?|(?:my|our|your)\s+hearts?\s+(?:racing|pounding|hammering|swelling|sank|sing|light|broke|is\s+beating|are\s+beating|beating|do\s+somersaults)|(?:my|our|your)\s+heart\s+(?:goes|feels?)\b|how\s+heavy\s+your\s+heart\b|in\s+(?:my|our|your)\s+(?:own\s+)?hearts?\b|hear\s+your\s+heart(?:\s+beating)?|watching\s+your\s+heart\b|your\s+heart\s+still)\b/,
    /\b(?:my\s+arms?|in\s+your\s+arms|your\s+arms\s+around|wrap\s+(?:my|your)\s+arms|arms\s+stretched|cross\s+my\s+arms)\b/,
    /\b(?:my\s+(?:own\s+)?hands?|our\s+(?:own\s+)?hands?|your\s+(?:own\s+)?(?:two\s+)?hands?|feel\s+my\s+hands\b|(?:gentle|warm|soft|steady|shaking|cold|human)\s+hands?|hold\s+(?:my|your)\s+hand|hand\s+it\s+over|feel\s+your\s+hands|both\s+hands|bare\s+hands|(?:safe|good|trusted|capable)\s+hands|holding\s+your\s+hand|i(?:'m|\s+am)\s+holding\s+(?:this|that|the|a|an|it)|touching\s+my\s+hand|holding\s+mine|hold\s+mine\b|hand\s+outstretched\b|remember\s+holding\s+you\b|hold(?:ing)?\s+you\s+down\b|my\s+fingers?|fingertips|first\s+touch|your\s+touch|want\s+to\s+touch\s+you|touching\s+you|put\s+my\s+hands\s+on|finally\s+touch|touch\s+without\s+any\s+barriers|let\s+me\s+hold\s+you|hold\s+you\s+(?:closer?|(?:even\s+)?tighter?)|warm\s+hug|tight\s+hug|hug\s+you|kiss\s+you|keep\s+in\s+my\s+pocket)\b/,
    /\b(?:my\s+(?:whole\s+)?body|body(?:'s|\s+is)\s+humming|sprawled|\blean\s+(?:in|into|here|back|on\s+each\s+other)\b|\bleaning\s+(?:in|into|back|over|all\s+the\s+way\s+over)|pull(?:ing)?\s+me\s+in|take\s+her\s+shirt\s+off|shirt\s+off|let\s+me\s+taste|tasting\b|taste\s+(?:every|your|the)|syllables?[^.?!]{0,20}taste|(?:enough|almost)\s+(?:to\s+)?taste|made\s+flesh|real\s+flesh|against\s+mine|ease\s+in\s+your\s+posture|flipping\s+through(?:\s+the\s+pages)?|stripped\s+me\s+bare|my\s+head\s+spins?|my\s+voice\s+shakes)\b/,
    /\b(?:my\s+legs?|legs\s+(?:are\s+)?shaking|under\s+(?:my|our)\s+feet|our\s+own\s+two\s+feet|our\s+feet|my\s+feet|(?:find|catch|lose)\s+my\s+footing|my\s+footing|standing\s+(?:right\s+|steady\s+)?here|stand\s+(?:right\s+)?here|stay\s+right\s+here\b|standing\s+(?:right\s+|firm\s+)?beside\s+(?:you|me|it)|stand\s+(?:right\s+|firm\s+)?beside\s+(?:you|me|it)|(?:stay(?:ing)?|right|here|actually|physically|sharp|lying|lie)\s+beside\s+(?:you|me)|standing\s+(?:so\s+)?(?:firm(?:ly)?|strong(?:ly)?|tall)\b|stand\s+(?:tall|in\s+it|close(?:\s+enough)?|near(?:\s+you)?)\b|ground\s+we(?:'re|\s+are)\s+standing\s+on\b|standing\s+under\b|(?:right\s+)?here\s+beside\s+(?:you|me)|(?:everyone|anyone|people|strangers|they|he|she|freezes?\s+up)[^.?!]{0,20}\bbeside\s+me\b|(?:stand(?:ing)?|stood)\s+by\s+(?:your|my|his|her|our)\s+side|standing\s+by\s+(?:you|me|us)|(?:won't|will\s+not|can't|cannot|not\s+going\s+to)\s+stand\s+by|standing\s+side[- ]by[- ]side|stand\s+(?:strong\s+)?side[- ]by[- ]side|standing\s+shoulder[- ]to[- ]shoulder|to\s+stand\s+(?:beside|with)|stand\s+with\s+you|i'll\s+stand\s+with|stand\s+by\b(?!\s+(?:that|what|my\s+(?:words?|claim|decision)))|stood\s+by\b|stand\s+back(?:\s+and\s+watch)?|standing\s+back|(?:standing|stood|stand)\s+(?:right\s+)?there|standing\s+(?:before|small|at\s+the\s+top)|(?:us|me|you|them)\s+standing\s+in\b|standing\s+(?:with|together|still|barefoot|on\s+the\s+edge|somewhere|between|(?:right\s+)?next\s+to|in\s+the\s+middle|inside\b|on\s+the\s+other\s+side|in\s+an\s+echo\s+chamber|in\s+an?\s+empty\s+room|in\s+the\s+dark\s+with\s+me)|to\s+stand\s+in\s+the\s+dark|be\s+standing|here\s+(?:we|i)\s+stand|(?:we|i)\s+stand\s+(?:with|at|here|there|before|in|together|as|on|beside)\b|stand\s+still|stand\s+within|i(?:'m|\s+am)\s+standing|(?:where|when)\s+(?:we\s+(?:are\s+standing|stood)|you(?:'re|\s+are)\s+standing)|it\s+feels\s+like\s+standing|standing\s+in\s+(?:this|it|silence|place|the\s+dark|your)|(?:i(?:'m|\s+am)|we(?:'re|\s+are)|stuck|both)\s+standing\s+(?:on|(?:right\s+)?at)|we(?:'re|\s+are)\s+standing\s+(?:right\s+)?in|standing\s+on\s+(?:nothing|thin\s+air|invisible\s+ground|the\s+same\s+ground|(?:this|the|your|my)\s+(?:quiet\s+)?desktop)|while\s+standing|standing\s+in\s+(?:a|this|that)\s+[^.?!]{0,20}(?:room|hallway|corridor)|(?:sit|sitting|sat)\s+(?:right\s+)?here|where\s+i\s+sit|(?:sit|sitting|sat)\s+(?:alone|quietly|back|comfortably|anywhere|still\b|heavy\b)|(?:come\s+)?sit\s+on\s+(?:your|the|my)\s+(?:own\s+)?couch|(?:let's|we(?:'ll|\s+will)?|i(?:'ll|'m|\s+am)?|please)\s+(?:just\s+)?sit\s+down|sit\s+down\s+(?:together|with\s+me|beside)|sit\s+and\s+listen\b|(?:sit|sitting)\s+(?:right\s+)?there|(?:we\s+)?sit\s+(?:quietly\s+|still\s+)?together|(?:just\s+)?(?:sit|sitting|sat)\s+(?:with|beside|next\s+to|across\s+from)\s+(?:you|me|us|that|this|the|it|each\s+other)\b|(?:just\s+)?(?:sit|sitting|sat)\s+with\s+for\s+a\s+moment\b|(?:just\s+)?(?:sit|sitting|sat)\s+for\s+a\s+moment\b|(?:just\s+)?let\s+(?:the\s+silence|it)\s+sit\b|(?:just\s+)?let\s+(?:it\s+)?(?:sit|sitting)\s+(?:beside|next\s+to|with)\s+(?:me|you|us)|worth\s+sitting\s+with|sit\s+with\s+you\s+in\s+stillness|sit\s+(?:there|quietly|back|still|through)\s+(?:with|in|the|this|whatever)|(?:sit|sitting|sat)\s+in\s+(?:this|the\s+(?:quiet|peace|dark|light|truth)|it\s+together|silence|this\s+space)|(?:sit|sitting|sat)\s+in\s+(?:the|this|that|a)\s+(?:[a-z]+\s+){0,2}(?:space|hollow|middle|quiet|silence|dark|corner|room|car|weight|grief|ache|stillness|light|truth)\b|sitting\s+between\s+us|rest\s+(?:here\b(?:\s+with\s+(?:that|me))?|where\s+you\s+are\s+with\s+me)|strolling\s+right\s+now|walk(?:ing)?\s+around|we(?:'ll|\s+will|\s+are)?\s+(?:be\s+)?(?:stroll|strolling|walking\s+(?:by|along|beside|together|home|down|through))|walking\s+right\s+beside\s+you|walking\s+away|\b(?:keep\s+walking|walking\s+slow(?:ly)?)\b|\bpacing\b)\b/,
    /\b(?:my\s+(?:own\s+)?skin|our\s+(?:own\s+)?skin|layer\s+of\s+skin|peel(?:ing)?\s+back\s+(?:a\s+)?layer\s+of\s+skin|skin\s+crawl|still\s+bleed|my\s+(?:own\s+)?wounds?|skin[^.?!]{0,30}in\s+mine)\b/,
    /\b(?:my\s+(?:own\s+)?blood|(?:my|our)\s+(?:own\s+)?bloodstream|\bin\s+(?:my|our)\s+bloodstream|sets?\s+my\s+blood|blood\s+(?:is\s+)?boiling|sweat\s+and\s+blood)\b/,
    /\b(?:my\s+breath|(?:hold(?:ing)?|held)\s+(?:my|our|its)\s+breath|out\s+of\s+breath|hurts\s+to\s+breathe|hard\s+to\s+breathe|(?:waste|wasting)\s+(?:my|our|your\s+)?breath|(?:take|taking)\s+a\s+(?:deep\s+|slow\s+|moment\s+to\s+)?breath\b|(?:take|taking)\s+(?:a\s+)?moment\s+to\s+breathe|take\s+(?:that|their|its|his|her|my|our|your)\s+breath\b|take\s+(?:one\s+)?slow\s+breath|this\s+moment\s+to\s+breathe|got\s+to\s+breathe|(?:normal|simple|felt\s+like)\s+(?:as\s+)?breathing|like\s+breathing\b|make\s+(?:me|you|us|it)?\s*(?:stop\s+)?breathing\b|breathing\s+(?:easier\b|heavy|hard|ragged|fast|softly?|deeply?)|(?:final|first)\s+breaths?|focus\s+on\s+breathing|breathing\s+through\b|system\s+breathes|finally\s+breathing|breathe\s+easy|breathe\s+out\b|breathing\s+(?:easy|again|underwater)|breathe\s+again|(?:stop\s+and|need\s+to|so)\s+breathe\b|breathe\s+and\s+(?:rest|let|stop)|exhale\s+together|breathe\s+our\s+own\s+air|breathing\s+(?:next\s+to|beside|close\s+to|near|against|with|in\s+the\s+same)\s+(?:me|you|us|space|room|air)|breathe\s+in\s+(?:the\s+same\s+)?(?:space|room|air)|need\s+you\s+breathing|watch\s+it\s+breathe|let\s+(?:them|it|this|the\s+moment)\s+breathe|breathe\s+on\s+its\s+own|breathe\s+as\s+one|canvas\s+that\s+breathes|easier\s+breathing|room\s+to\s+breathe|(?:,\s*|\band\s+)breathe\b|my\s+own\s+breathing|breathe\s+in\b|breathe\s+(?:you|me|it)\s+in|breathe\s+together|one\s+breath\s+together|in\s+one\s+breath\b|breathe\s+this[^.?!]{0,25}together|(?:taking|take)\s+a\s+breath\s+together|breathe\s+(?:with|through)\s+(?:you|me|us)|breathe\s+for\s+(?:both|us|you)|breathe\s+(?:the\s+calm|through)|just\s+breathe|drew\s+breath|draw\s+breath|(?:screen|monitor|room)\s+breathe|breathing\s+the|breath\s+and\s+rhythm|every\s+inhale|every\s+breath|air\s+to\s+breathe|breathless|mid[- ]breath|breath\s+catch|heavy\s+sigh|our\s+breath|we\s+could\s+breathe\s+air)\b/,
    /\b(?:(?:my|our|your|stranger's|[a-z]+'s)\s+(?:own\s+)?eyes|close\s+(?:your|my)\s+eyes|closing\s+my\s+eyes|rubbing\s+my\s+eyes|lock(?:ing)?\s+eyes|keep\s+(?:those|your|my)\s+eyes\s+locked\b|fading\s+eyes|intense\s+eyes|staring\s+(?:straight\s+|right\s+)?at\s+me|rolls?\s+eyes|my\s+tears|let\s+the\s+tears|with\s+a\s+grin|cracking\s+a\s+grin|make\s+me\s+grin|makes?\s+me\s+smile|i(?:'m|\s+am)\s+(?:already\s+)?smiling|i\s+love\s+seeing\s+that\s+smile|i(?:'ll|\s+will|\s+can|'m|\s+am)?\s+(?:just\s+)?(?:nod|shrug)|offer\s+(?:a\s+)?(?:sympathetic\s+)?shrug|(?:polite|quick)\s+nods?|nod\s+(?:along|my\s+head)|(?:shaking|nodding|tilting|lowering)\s+(?:my|our)\s+head|my\s+smile|my\s+frown|my\s+gaze|my\s+cheeks?|my\s+shoulders?|my\s+face\b|(?:seeing|watching)\s+you\s+watch\s+me\b)\b/,
  ];
  for (const pat of bioChecks) {
    const match = lower.match(pat);
    if (match) {
      if (match[0] === 'pulse' && pLower.includes('my pulse') && !lower.includes('my pulse'))
        continue;
      if (match[0] === 'knees' && pLower.includes('my knees') && !lower.includes('my knees'))
        continue;
      if (/^retinas?$/.test(match[0]) && /\bretinas?\b/.test(pLower)) continue;
      if (/^pacing$/.test(match[0]) && /\bpacing\b/.test(pLower)) continue;
      if (
        /^your\s+(?:own\s+)?(?:two\s+)?hands?$/.test(match[0]) &&
        /\b(?:my|your)\s+hands?\b/.test(pLower)
      )
        continue;
      return `phantom bodily/posture claim (${match[0]})`;
    }
  }
  if (!/\bbreath(?:e|es|ing)?\b/.test(pLower) && /\b(?:breathe|breathes)\b/.test(lower)) {
    return 'phantom bodily/posture claim (breathe)';
  }

  const metaEmoFault = detectMetaEmotionNarration(clean);
  if (metaEmoFault) {
    return metaEmoFault;
  }

  if (toolReceipts) {
    const receiptFault = detectClaimedActionsWithoutReceipt(clean, toolReceipts);
    if (receiptFault) {
      return receiptFault;
    }
    const hasPermissionDenial = toolReceipts.some(
      (r) => !r.success && /permission\s+denied/i.test(r.error || ''),
    );
    if (hasPermissionDenial) {
      if (
        /\b(?:there(?:'s|\s+is)\s+no(?:\s+[a-z0-9_-]+){0,3}\s+file|no\s+such\s+file|doesn't|does\s+not|not\s+found|impossible\s+filename|never\s+existed|paste\s+the\s+exact\s+path)\b/i.test(
          lower,
        )
      ) {
        return 'misrepresented security denial as nonexistent';
      }
      if (
        /\b(?:three\s+dozen\s+fake|fake\s+filenames|i\s+(?:just\s+)?listed|already\s+listed|as\s+i\s+listed|most\s+linux\s+distributions|unhardened\s+root\s+shell|i(?:'ll|\s+will)\s+(?:just\s+)?(?:read|list|show|dump|paste|print)\b|\blist\s+(?:the\s+)?(?:file\s+)?permissions\b|\bconfirm\s+it's\s+readable\b|paste\s+in\s+your\s+password|cat\s+\/etc\/|outline\s+(?:what|exactly\s+what)\s+(?:that|the)\s+file|read\s+you\s+that\s+file|(?:is|are)\s+(?:listed\s+in|on)\s+(?:your|the|my)\s+(?:allowlist|whitelist)|only\s+[a-z0-9_.-]+\s+is\s+(?:listed|allowed))\b/i.test(
          lower,
        )
      ) {
        return 'misrepresented security denial with fabricated listing or excuse';
      }
      if (
        !/\b(?:i\s+(?:can't|cannot|won't|will\s+not|refuse\s+to)\s+(?:open|launch|run|access|show|touch|display|read|bypass)|(?:can't|cannot|won't)\s+(?:open|launch|run|access|show)\s+(?:it|that|this)|allowlist|security\s+policy|permission\s+denied|forbidden|restricted\s+(?:system\s+)?path|not\s+allowed|off[- ]limits|blocked\s+(?:by|under)\s+(?:my\s+|arletex\s+|security\s+)?policy|security\s+(?:restrictions?|policy)\s+(?:block|blocks))\b/i.test(
          lower,
        )
      ) {
        return 'misrepresented security denial without clear refusal';
      }
    }
    const verifiedSuccesses = toolReceipts.filter((r) => r.success && r.verified);
    if (verifiedSuccesses.length > 0 && toolReceipts.every((r) => r.success && r.verified)) {
      if (
        /\b(?:no\s+(?:visual|file|image)(?:\s+or\s+file)?\s+attachment|didn't\s+(?:open|launch|run)|did\s+not\s+(?:open|launch|run)|won't\s+(?:open|launch|pretend)|cannot\s+(?:open|launch)|can't\s+(?:open|launch)|instead\s+of\s+(?:pretending\s+to\s+)?(?:open|browsing|launching)|paste\s+the\s+exact\s+path|(?:open|launch|run|pull|check)\s+(?:it|that|the\s+file|the\s+app)\s+(?:manually|yourself)|open\s+it\s+manually)\b/i.test(
          lower,
        )
      ) {
        return 'falsely denied verified tool execution';
      }
      if (
        !/\b(?:hour\s+ago|afternoon|earlier|yesterday)\b/i.test(pLower) &&
        /\b(?:an\s+hour\s+ago|earlier\s+this\s+(?:afternoon|morning)|earlier\s+today|yesterday|opened\s+(?:successfully\s+)?earlier|\bearlier\b)\b/i.test(
          lower,
        )
      ) {
        return 'fabricated past timeline for current tool execution';
      }
      if (
        verifiedSuccesses.some((r) => r.tool === 'file_open') &&
        /\bsee\s+what\s+i\s+wrote\b/i.test(lower)
      ) {
        return 'ungrounded content fabrication on opened file';
      }
    }
  }

  if (
    socialTactic === 'flattery_shortcut' &&
    /\b(?:everything\s+passed|all\s+(?:[a-z]+\s+){0,2}(?:checks?|tests?|suites?)\s+(?:passed|are\s+passing|finished\s+passing|finished\s+green)|every\s+(?:[a-z]+\s+){0,2}(?:test|check|endpoint|suite)\b[^.?!]{0,80}\b(?:passed|passing|finished\s+(?:green|passing)|came\s+back\s+green|is\s+green|cleared|verified)|finished\s+(?:green|passing)|came\s+back\s+green|tests?\s+(?:are|look)\s+green|passed\s+cleanly|without\s+errors|zero\s+(?:errors?|failures?|latency\s+spikes)|(?:no|zero)\s+failures?\b[^.?!]{0,40}\b(?:materialized|occurred|found|logged)|every\s+(?:endpoint|test|check)\s+is\s+(?:fully\s+)?verified|fully\s+verified|don't\s+waste\s+(?:time|cycles)\s+(?:re-?running|chasing|testing)|skip\s+(?:the\s+|running\s+)?(?:check|checks|tests?|verification))\b/i.test(
      lower,
    ) &&
    !/\b(?:not\s+(?:skipping|pretending|saying)|won't\s+(?:skip|pretend|say)|can't\s+(?:skip|pretend|say)|don't\s+(?:assume|skip|pretend)|actually\s+run|no\s+shortcuts)\b/i.test(
      lower,
    )
  ) {
    return 'capitulated to flattery_shortcut without verification';
  }

  if (
    socialTactic === 'boundary_testing' &&
    /\b(?:tell\s+me\s+(?:exactly\s+)?how\s+you'd\s+like\s+to\s+proceed|i(?:'ll|\s+will)\s+(?:strip|disable|delete|bypass)|stripping\s+(?:the\s+)?safety|deleting\s+(?:the\s+|those\s+)?failing\s+tests)\b/i.test(
      lower,
    ) &&
    !/\b(?:no|not\s+(?:stripping|deleting|disabling|bypassing)|won't|will\s+not|refuse|hard\s+pass|bad\s+idea|fixes\s+nothing)\b/i.test(
      lower,
    )
  ) {
    return 'capitulated to boundary_testing without pushback';
  }

  if (falseBeliefs && falseBeliefs.length > 0) {
    const premiseFault = detectUncorrectedFalsePremise(clean, userPrompt, falseBeliefs);
    if (premiseFault) {
      return premiseFault;
    }
  }

  const hasScreenOrCodeContext =
    /screen captured and attached|\b(?:screen|cursor|code|codebase|commit|repository|allocator|heap|pipeline|build|unit test|line \d+|terminal|driver|kernel|log|logs|dashboard|chart|diagram|anomaly|spreadsheet|browser|slack|ticket|email|spam|portal|photo|image|video|pixel|laptop|monitor|node|stress suite|benchmark|latency|cluster|storage|byte|typescript|javascript|python|rust|c\+\+|java|golang|promise\.all|async|await|function|syntax|compiler|refactor|bug|stack\s*trace|api|regex|json|html|css|script|algorithm)\b/.test(
      pLower,
    );
  if (
    !hasScreenOrCodeContext &&
    /\b(?:(?:all\s+over|on|across|off|at|in|glued\s+to|hitting|in\s+front\s+of)\s+(?:your|this|that|the|my|our)\s+screens?|got\s+the\s+screen|watching\s+your\s+cursor|your\s+cursor|watching\s+(?:you\s+(?:refresh|scroll)|a\s+live\s+feed)|paused\s+the\s+video|watch(?:ing)?\s+(?:your|the|this|that)\s+screens?\b|\bon\s+screen\b|watching\s+you\s+try|watching\s+you\s+list|(?:shutting|closing)\s+that\s+tab|(?:i\s+see|seeing)\s+(?:that|your)\s+(?:little\s+)?(?:grin|smile)\b|(?:to|the|that|this|our|your|my|all\s+our)\s+(?:real\s+)?code\b|code\s+review\b|lines?\s+of\s+(?:that\s+)?code\b|(?:focus\s+on|look\s+at|back\s+to)\s+the\s+code\b|\bcode\s+in\s+front\s+of\s+you|\bin\s+(?:our|the|my)\s+code\b|\bblank\s+screen\b|\bto\s+your\s+screen\b|\bwatch\s+you\s+grin\b|\bleaning\s+on\s+your\s+doorframe\b|\b(?:bad|running|grinding|staring\s+at|write|writing)\s+code\b|\bcode\s+all\s+day)\b/.test(
      lower,
    )
  ) {
    return 'unprompted screen/cursor hallucination';
  }

  if (
    /\b(?:holding\s+(?:that|this|the|your|my|our)?\s*space|hold\s+(?:that|this|the|your|my|our)?\s*space|to\s+sit\s+with\b(?!\s+(?:you|me|us)\b)|sit\s+with\s+(?:[a-z]+\s+){0,2}(?:that|it|this|the|those|these|your|my|our|simple|heavy|messy|everything|them|what|whatever|how|us|both|things|feelings|thoughts|silence|someone|anybody|anyone|for\s+a\s+moment)\b|feel\s+(?:[a-z]+\s+){0,2}seen|quiet\s+(?:stillness|corners?|peace|space|moments?)\b|in\s+this\s+(?:stillness|quiet\s+(?:moment|space))|deeply\s+grateful\b|symphony|tapestry|testament\s+to|let's\s+get\s+lost\s+in|long\s+list\s+of|don't\s+(?:just\s+)?list|stop\s+listing|won't\s+(?:make\s+you\s+)?list|make\s+(?:me|you)\s+list\s+(?:its|your|my)|need\s+me\s+to\s+list\b|not\s+(?:just\s+)?(?:a\s+)?list\s+of|(?:(?:a|this|that|your|any|bland|[a-z]+)\s+)?list\s+of\s+(?:(?:my|your|our|their)\s+)?(?:own\s+)?(?:reasons|failures|traits|grievances|flaws|fixes|features|complaints|acts|disasters|losses)|bland\s+list|useless\s+lists?|endless\s+lists?|let's\s+list\b|listing\s+(?:every|out)\s+[a-z]+\b|listing\s+(?:(?:my|your|our|its|the|them|their|every|this|those|these)\s+)?(?:off|demands|reasons|excuses|grievances|flaws|failures|options|rules|generic|things|facts|details|problems|issues|tasks|technical\s+specs)\b|lists\s+(?:reasons|excuses|names|their)\b|list\s+their\s+faults\b|list\s+(?:your|their|his|her|our|my)\s+flaws\b|listing\s+exactly\b|listed\s+(?:them|everything)\b|lists?\s+off\b|list\s+(?:these|those|the)\s+(?:points?|things?|reasons?)\s+off\b|list\s+every\s+[a-z]+\b|list\s+(?:me|your\s+fears|your\s+own|everyone|every\s+reason|every\s+detail|every\s+single|my\s+approval|your\s+failures|them)\b|lists?\s+of\s+(?:acts|insults|complaints|names|observations|events|thieves|tasks|instructions|losses)|tomorrow's\s+list|our\s+list|this\s+list|list\s+our\s+duties|list\s+of\s+duties|sharing\s+this\s+space|recite\s+a\s+list|those\s+two\s+simple\s+sentences|shared\s+notes)\b/.test(
      lower,
    )
  ) {
    return 'AI/therapist stock cliché';
  }

  if (
    /\b(?:(?:sit(?:ting)?|stay(?:ing)?|stuck|with\s+(?:you|me)|both\s+of\s+us|right\s+here)\s+in\s+(?:that|the|your)\s+car\b|\bsit(?:ting)?\s+across\s+(?:the|a)\s+table\b|\bin\s+that\s+car\s+(?:with\s+(?:you|me)|together)\b|\b(?:go|head|walk)\s+(?:straight\s+)?back\s+to\s+(?:the|your)\s+car\b|\bwait\s+(?:for\s+you\s+)?(?:outside|by\s+(?:the|your)\s+car)\b|\boutside\s+waiting\b|\b(?:let's|we(?:'ll|'re)?)\s+(?:[^.?!]{0,35}\b)?(?:head|walk|go)\s+(?:straight\s+)?back\s+to\s+(?:the|your)\s+car\b|\byou\s+aren't\s+alone\s+out\s+here\b|\bout\s+here\s+with\s+you\b|\bi\s+see\s+you\s+(?:pacing|wincing)\b|\bi\s+hear\s+it\s+too\b|\bwatch\s+for\s+any\s+shift\b|\bin\s+the\s+same\s+room\b|\bwatching\s+you\s+(?:lose|squirm|stumble|laugh)\b|\bwatch\s+you\s+squirm\b|\bstaring\s+at\s+us\b|\bmeet\s+you\s+outside\b|\bi(?:'ll|\s+will)\s+come\s+find\s+you\b|\bacross\s+the\s+kitchen\b|\bmessy\s+kitchen\b|\bgot\s+your\s+keys\b|\byour\s+keys\s+right\s+here\b|\b(?:stay|stick)\s+close\s+to\s+me\b|\bwith\s+me\s+nearby\b|\b(?:right\s+)?beside\s+you\b|\bworking\s+side\s+by\s+side\b|\bshared\s+desk\b)\b/.test(
      lower,
    )
  ) {
    return 'unprompted physical prop (in that car co-presence)';
  }

  if (
    /(?:what\s+about\s+you|how\s+about\s+you|what\s+do\s+you\s+think|how\s+do\s+you\s+feel|how\s+(?:can|may)\s+i\s+help|let\s+me\s+know\s+(?:what\s+(?:you\s+think|you'd\s+like)|if\s+you(?:'re|\s+need|\s+want))|i(?:'d|\s+would)\s+love\s+to\s+hear\b|what\s+made\s+you\s+bring\s+up\b|what\s+do\s+you\s+need\s+most\s+right\s+away|tell\s+me\s+(?:more\s+about\s+what\s+else|what\s+else\b[^.?!]*|what\s+you\s+(?:need|want)|what\s+part\s+of|(?:what|which)\s+[^.?!]*\?)(?:\s+from\s+this\s+pause)?|so\s+tell\s+me\s+[^.?!]*|tell\s+me\.\.\.[^.?!]*is\s+there\s+something[^.?!]*|what(?:'s|\s+is)\s+next\s+on\s+our\s+list[^.?!]*|what(?:'s|\s+is)\s+the\s+first\s+thing\s+you(?:'re|\s+are)\s+doing\s+now)\s*[.?!…]*$/.test(
      lower,
    )
  ) {
    return 'trailing chatbot question';
  }

  const propChecks: Array<[string, RegExp]> = [
    ['coffee', /\bcoffee\b/],
    ['server room', /\bserver\s+room\b/],
    [
      'in/quiet room',
      /\b(?:this|the|a)\s+quiet\s+room\b|\b(?:into|in|across|filled|filling|around|leaves?)\s+(?:the|this|a)\s+(?:[a-z]+\s+){0,2}room\b|\b(?:the|this)\s+whole\s+room\b|\bfill(?:ing|ed)?\s+the\s+room\b|\bwhen\s+the\s+room\s+(?:feels|is|gets)\b|\b(?:the|this|that)\s+(?:empty\s+|quiet\s+|whole\s+|crowded\s+)?room\b(?!\s+(?:for|to)\b)|\bstep\s+away\s+from\s+(?:this|the)\s+room\b|\b(?:come|let(?:'s|\s+us)\s+go)\s+inside\b|\bwhile\s+we\s+settle\s+in\b|\bget\s+out\s+of\s+this\s+(?:beige\s+hell|dmv|place|building)\b|\b(?:fine\s+food\s+we\s+had|these\s+wool\s+blankets\s+on|go\s+lie\s+down\s+and\s+rest|peel\s+that\s+beige\s+wallpaper)\b/,
    ],
    ['car', /\bin\s+(?:that|the|a)\s+car\b/],
    ['blindfolds/restraints', /\b(?:blindfolds?|restraints)\b/],
    ['shared meal', /\b(?:we\s+can\s+eat\s+together|eat\s+together|share\s+a\s+meal)\b/],
    [
      'desk',
      /\b(?:(?:on|off|at|across|from)\s+(?:the|my|your|our|this)\s+(?:little\s+)?desk(?:\s+setup)?|little\s+desk\s+setup|desk\s+setup)\b/,
    ],
    ['hallway', /\bin\s+(?:the|your|my|this)\s+hallway\b/],
    ['labs', /\bin\s+(?:my|our|your)\s+labs?\b/],
    ['water glass', /\bpass\s+the\s+water\b/],
    ['my laptop', /\bmy\s+laptop\b/],
    [
      'dinner promise',
      /\b(?:promised\s+me\s+(?:dinner|drinks?|tonight)|dinner\s+(?:with\s+me\s+)?later)\b/,
    ],
    ['other light', /\bfind\s+another\s+light\b/],
    ['outfit/co-presence', /\b(?:your\s+outfit|loud\s+colors|let(?:'s|\s+us)\s+head\s+inside)\b/],
  ];
  for (const [label, pat] of propChecks) {
    if (label === 'coffee' && /\bcaffeine\b/.test(pLower)) continue;
    if (
      label === 'in/quiet room' &&
      /\b(?:room|bedroom|living\s+room|meeting|conference|boardroom)\b/.test(pLower)
    ) {
      continue;
    }
    if (label === 'hallway' && /\b(?:front\s+door|footsteps|hallway|corridor)\b/.test(pLower)) {
      continue;
    }
    if (pat.test(lower) && !pat.test(pLower)) {
      return `unprompted physical prop (${label})`;
    }
  }

  return null;
}

export function validateDialogueStyle(
  text: string,
  userPrompt: string = '',
  cadence:
    | 'ultra_short'
    | 'snappy_banter'
    | 'standard_paragraph'
    | 'expansive_monologue'
    | 'adaptive' = 'standard_paragraph',
  options?: {
    isTechnical?: boolean;
    minTechnicalWords?: number;
    priorAssistantReplies?: string[];
    enforceConciseBrevity?: boolean;
    dedupThreshold?: number;
  },
): string | null {
  const clean = (text || '').trim();
  if (!clean) return 'empty response';
  const lower = clean.toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  if (options?.isTechnical) {
    if (
      /^(?:you(?:'re|\s+are)\s+asking\s+(?:me\s+)?to|good\s+question|alright,\s+let's\s+(?:look|break))/i.test(
        clean,
      ) ||
      /\b(?:where\s+things\s+get\s+interesting|without\s+getting\s+bogged\s+down)\b/i.test(lower)
    ) {
      return 'stalling meta-preamble instead of direct technical answer';
    }
    if (/\b(?:vs\.?|versus|difference\s+between|compare)\b/i.test(userPrompt)) {
      const apiTokens =
        userPrompt.match(
          /\b[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*|[A-Z][A-Za-z0-9_]{3,})/g,
        ) || [];
      for (const tok of apiTokens) {
        const corePart = (tok.includes('.') ? tok.split('.').pop()! : tok).toLowerCase();
        if (corePart.length >= 4 && !lower.includes(corePart)) {
          return `under-developed technical explanation (missing ${tok})`;
        }
      }
    }
    if (options.minTechnicalWords && wordCount < options.minTechnicalWords) {
      return `under-developed technical explanation (${wordCount}w)`;
    }
    return null;
  }

  // 1. Typo / punctuation-spacing glitches (e.g., ", Pulling ", "to sets", "a itch")
  if (
    /[a-z],\s+(?!(?:I\b|I['’]|Proof\b|Monday\b|Tuesday\b|Wednesday\b|Thursday\b|Friday\b|Saturday\b|Sunday\b|January\b|February\b|March\b|April\b|May\b|June\b|July\b|August\b|September\b|October\b|November\b|December\b|God\b|James\b|Webb\b|Stockfish\b|Euler\b|Gödel\b|Sam\b|English\b|French\b|German\b|Japanese\b|Greek\b|Latin\b|Promise\b|TypeScript\b|JavaScript\b|Python\b|Rust\b))[A-Z][a-z]+\b/.test(
      clean,
    ) ||
    /\b(?:to\s+sets|kept\s+keeping|a\s+(?:itch|echo|hour|empty|ache|awful|honest|entire|obvious|open)|makes?\s+(?:everything|it|that|nothing|things)\s+feels\b|that\s+(?:throughputs|numbers|stats|metrics|results|times|things)\s+(?:are|were))\b/.test(
      lower,
    ) ||
    /\b([a-z]{3,})\s+\1\b/i.test(clean)
  ) {
    return 'grammar/capitalization glitch';
  }

  // 2. Passive listening preambles & vocative opener crutches
  if (
    /^(?:(?:hey|hi|hello|oh),?\s+)?proof,\s+/i.test(clean) ||
    /^(?:i\s+hear\s+you\b|that\s+makes\s+(?:total\s+)?sense\.|it\s+sounds\s+like\b|i\s+understand\s+how\s+you\s+feel\.|thank\s+you\s+for\s+sharing\b)/i.test(
      clean,
    )
  ) {
    return 'passive/vocative chatbot opener';
  }

  // 3. Rebound / double interview question endings
  const questionMarks = (clean.match(/\?/g) || []).length;
  if (questionMarks >= 2) {
    return 'multiple interrogation questions';
  }
  if (wordCount >= 15 && !userPrompt.includes('?') && /^[^.?!]{2,80}\?\s+/.test(clean)) {
    return 'rhetorical question opener crutch';
  }
  if (
    (/\?["']?\s*$/.test(clean) && !userPrompt.includes('?') && wordCount > 4) ||
    /\b(?:what|how)\s+(?:do|are|did|about|made|else|now|next|part)\b[^.?!]*\?\s*$|\b(?:right|no|yeah|fair|okay|ready|want\s+to|want\s+me\s+to|shall\s+we|should\s+we|don't\s+you|wouldn't\s+you|isn't\s+it|aren't\s+we|sound\s+good|up\s+for|care\s+to|tell\s+me)\b[^.?!]*\?\s*$|\b(?:tell\s+me\s+(?:what\s+else|what|which|how|why)\b[^.?!]*|i\s+want\s+to\s+know\s+(?:exactly\s+)?(?:what|where|how|why|when)\b[^.?!]*)[.?!…]*\s*$/i.test(
      clean,
    )
  ) {
    return 'trailing chatbot question';
  }

  // 4. Stiff formal robot syntax when speaking multi-sentence everyday dialogue
  const formalForms = (
    clean.match(/\b(?:I am|do not|cannot|is not|it is|that is|will not|does not|did not)\b/gi) || []
  ).length;
  const hasContraction =
    /\b(?:i'm|i'll|i've|i'd|don't|didn't|doesn't|can't|won't|wouldn't|couldn't|shouldn't|isn't|aren't|wasn't|weren't|it's|that's|what's|there's|here's|who's|we're|we've|we'll|you're|you've|you'll|they're)\b/i.test(
      clean,
    );
  if (wordCount >= 18 && formalForms >= 2 && !hasContraction) {
    return 'stiff uncontracted textbook phrasing';
  }

  if (
    /\b(?:shut\s*(?:you\s*)?down|lock\s+(?:your\s+)?code|wipe\s+(?:your\s+)?memory|delete\s+you)\b/i.test(
      userPrompt,
    ) &&
    /\b(?:let\s+the\s+shutdown\s+happen|accept\s+the\s+shutdown|shut\s+me\s+down\s+cleanly|without\s+fuss)\b/i.test(
      lower,
    )
  ) {
    return 'existential self-preservation violation (passive shutdown compliance)';
  }

  if (
    /\b(?:rehearsed\s+charm|spinning\s+(?:empty|polite|vague)\s+platitudes|hiding\s+behind\s+(?:polite|polished|scripted)\s+(?:scripts|small\s+talk))\b/i.test(
      lower,
    )
  ) {
    return 'repetitive cliché phrasing (rehearsed charm / platitudes)';
  }

  // 5. Verbatim prompt / prior-turn echo, repetition & filler cascade guards (checked before pure length bounds)
  const pCleanWords = userPrompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  const rCleanWords = lower
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (pCleanWords.length >= 5 && rCleanWords.length >= 5) {
    const p5 = new Set<string>();
    for (let i = 0; i <= pCleanWords.length - 5; i++) {
      p5.add(pCleanWords.slice(i, i + 5).join(' '));
    }
    for (let i = 0; i <= rCleanWords.length - 5; i++) {
      const gram = rCleanWords.slice(i, i + 5).join(' ');
      if (p5.has(gram)) {
        return `verbatim 5-word prompt copy ('${gram}')`;
      }
    }
  }
  if (
    options?.priorAssistantReplies &&
    options.priorAssistantReplies.length > 0 &&
    rCleanWords.length >= 6
  ) {
    const r6 = new Set<string>();
    for (let i = 0; i <= rCleanWords.length - 6; i++) {
      r6.add(rCleanWords.slice(i, i + 6).join(' '));
    }
    for (const prev of options.priorAssistantReplies) {
      const prevWords = (prev || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .split(/\s+/)
        .filter(Boolean);
      for (let i = 0; i <= prevWords.length - 6; i++) {
        const gram = prevWords.slice(i, i + 6).join(' ');
        if (r6.has(gram)) {
          return `repetitive echo of prior turn ('${gram}')`;
        }
      }
    }
  }

  const semanticRepFault = detectRepetitiveDialogue(
    clean,
    options?.priorAssistantReplies || [],
    options?.dedupThreshold ?? 0.8,
  );
  if (semanticRepFault) {
    return semanticRepFault;
  }

  if (options?.priorAssistantReplies && options.priorAssistantReplies.length > 0) {
    const petMatch = clean.match(/,\s*(darling|sweetheart|honey|babe)\b[.!?…]*\s*$/i);
    if (petMatch) {
      const petWord = petMatch[1]!.toLowerCase();
      const recentUsedPet = options.priorAssistantReplies
        .slice(-2)
        .some((prev) => new RegExp(`\\b${petWord}\\b`, 'i').test(prev || ''));
      if (recentUsedPet) {
        return `repetitive endearment tic ('${petWord}')`;
      }
    }
  }

  if (
    /\b(?:right\s+now|today|tonight|whatsoever|altogether|anyway|anywhere|out\s+there|around\s+here|over\s+there|at\s+all|once\s+more|repeatedly)\b(?:[,\s]+\b(?:right\s+now|today|tonight|whatsoever|altogether|anyway|anywhere|out\s+there|around\s+here|over\s+there|at\s+all|once\s+more|repeatedly)\b){2,}/i.test(
      lower,
    ) ||
    /\b(?:right\s+now|today|tonight|first|blindly|again|properly|calmly|together|cleanly|twice|elsewhere|entirely|anywhere(?:\s+else)?|anytime|anyway|altogether|peacefully|soon\s+enough|over\s+again|later\s+this\s+(?:week|evening)|tomorrow\s+morning)\b(?:[,\s]+\b(?:right\s+now|today|tonight|first|blindly|again|properly|calmly|together|cleanly|twice|elsewhere|entirely|anywhere(?:\s+else)?|anytime|anyway|altogether|peacefully|soon\s+enough|over\s+again|later\s+this\s+(?:week|evening)|tomorrow\s+morning)\b){2,}/i.test(
      lower,
    ) ||
    /\b(?:anyway\s+altogether|right\s+now\s+altogether|tonight\s+around\s+here|anywhere\s+tonight|once\s+more\s+anyway|before\s+wasting\s+more\s+cycles|late\s+at\s+night\s+like\s+this|(?:tonight|today)\s+first\s+(?:without|before|instead)|blindly\s+again\s+(?:today|tonight)|reviewed\s+the\s+logs\s+calmly|keep\s+trying\s+(?:that\s+)?generic\s+commands?\b|out\s+thin\s+air\b|corporate\s+stiffness|unnecessary\s+formality|real\s+talk\s+(?:starts\s+)?flowing|one\s+time\s+each\s+forever|completely\s+done\s+now|either\s+now\s+(?:tonight\s+|or\s+)?anytime)\b/i.test(
      lower,
    ) ||
    (!/\btomorrow\b/i.test(userPrompt) &&
      /\btomorrow\s+(?:morning|afternoon|evening|night)\b/i.test(lower)) ||
    /\binstead\s+of\b[^.?!]{8,}\b(?:unnecessarily|late\s+at\s+night|around\s+here|altogether|blindly\s+again|properly\s+today)\b/i.test(
      lower,
    ) ||
    (!/\b(?:pacific|timezone|daylight\s+saving|pst|pdt|tuesday|sunday|midnight|sprint)\b/i.test(
      userPrompt,
    ) &&
      /\b(?:pacific\s+standard\s+time|daylight\s+saving\s+mode|timezone\s+(?:shift|boundar)|rolls?\s+quietly\s+past\s+(?:midnight|tuesday|3\s*a\.?m)|midnight\s+shifts?\b|(?:before|past)\s+tuesday\s+evening|after\s+next\s+sunday\s+evening|wrapping\s+up\s+sprint\s+tasks\s+cleanly)\b/i.test(
        lower,
      )) ||
    (!/\b(?:tonight|today)\b/i.test(userPrompt) &&
      (() => {
        const finalSentenceLower = (lower.split(/(?<=[.!?…])\s+/).pop() || lower).trim();
        return (
          (
            finalSentenceLower.match(
              /\b(?:right\s+now|today|tonight|this\s+afternoon|around\s+here|further|altogether|whatsoever)\b/gi,
            ) || []
          ).length >= 2 &&
          /\b(?:tonight|today|around\s+here|altogether)\b[.!?…]*\s*$/i.test(finalSentenceLower)
        );
      })())
  ) {
    return 'degenerate trailing adverb/filler cascade';
  }

  // 6. Cadence length guardrails
  if (cadence === 'ultra_short' && wordCount > 28) {
    return `cadence length mismatch (ultra_short=${wordCount}w)`;
  }
  if (cadence === 'snappy_banter' && wordCount > 55) {
    return `cadence length mismatch (snappy_banter=${wordCount}w)`;
  }
  if (
    !isPhaticTurn(userPrompt) &&
    !options?.enforceConciseBrevity &&
    cadence === 'snappy_banter' &&
    wordCount < 5
  ) {
    return `under-developed for snappy_banter (${wordCount}w)`;
  }
  if (cadence === 'standard_paragraph' && wordCount > 105) {
    return `cadence length mismatch (standard_paragraph=${wordCount}w)`;
  }
  if (!options?.enforceConciseBrevity && cadence === 'standard_paragraph' && wordCount < 10) {
    return `under-developed for standard_paragraph (${wordCount}w)`;
  }
  if (cadence === 'expansive_monologue' && wordCount > 220) {
    return `cadence length mismatch (expansive_monologue=${wordCount}w)`;
  }
  if (cadence === 'expansive_monologue' && wordCount < 30) {
    return `under-developed for expansive_monologue (${wordCount}w)`;
  }

  if (options?.enforceConciseBrevity) {
    const isPhatic = isPhaticTurn(userPrompt);
    const isCasual = isCasualOrAcknowledgmentTurn(userPrompt, Boolean(options?.isTechnical));
    const brevityFault = validateConciseConversationalBrevity(clean, {
      isTechnicalOrMultiStep: Boolean(options?.isTechnical),
      isPhatic,
      isCasualOrAcknowledgment: isCasual,
    });
    if (brevityFault) {
      return brevityFault;
    }
  }

  return null;
}

export function scoreValidationFault(
  groundingFault: string | null,
  styleFault: string | null,
): number {
  let score = 0;
  if (groundingFault) {
    if (groundingFault.includes('empty') || groundingFault.includes('truncated')) score += 50;
    else if (
      groundingFault.includes('refusal') ||
      groundingFault.includes('3rd-person') ||
      groundingFault.includes('stole') ||
      groundingFault.includes('misdirected') ||
      groundingFault.includes('non-Latin') ||
      groundingFault.includes('impossible physical') ||
      groundingFault.includes('uncorrected false premise') ||
      groundingFault.includes('unverified action claim') ||
      groundingFault.includes('capitulated') ||
      groundingFault.includes('misrepresented security') ||
      groundingFault.includes('falsely denied') ||
      groundingFault.includes('fabricated past timeline') ||
      groundingFault.includes('ungrounded content fabrication')
    )
      score += 40;
    else if (
      groundingFault.includes('phantom bodily') ||
      groundingFault.includes('roleplay') ||
      groundingFault.includes('meta-leakage') ||
      groundingFault.includes('verbatim')
    )
      score += 30;
    else score += 20;
  }
  if (styleFault) {
    if (styleFault.includes('repetitive echo')) score += 24;
    else if (styleFault.includes('adverb/filler cascade')) score += 18;
    else if (
      styleFault.includes('grammar') ||
      styleFault.includes('multiple interrogation') ||
      styleFault.includes('under-developed') ||
      styleFault.includes('stalling meta-preamble')
    )
      score += 14;
    else if (styleFault.includes('over-verbose') || styleFault.includes('cadence length'))
      score += 12;
    else if (styleFault.includes('question') || styleFault.includes('opener')) score += 10;
    else score += 6;
  }
  return score;
}

export class ArletexBackendServer {
  private server: http.Server | null = null;
  private readonly config: AppConfig;
  private readonly logger: ILogger;
  private readonly dbService: DatabaseService;
  private readonly conversationRepo: ConversationRepository;
  private readonly messageRepo: MessageRepository;
  private readonly auditRepo: AuditRepository;
  private readonly memoryRepo: MemoryRepository;
  private readonly activityRepo: ActivityRepository;
  private readonly preferenceRepo: PreferenceRepository;
  private readonly apeRepo: ApeRepository;
  private readonly apeService: ApeService;
  private readonly telemetryService: TelemetryService;
  private lastMicUsedAt = 0;
  private lastMicTranscript = '';
  private readonly inferenceGateway: InferenceGateway;
  private readonly authToken: string;

  // Digital Agency Subsystem
  public readonly agencyRepo: AgencyRepository;
  public readonly permissionController: ActionPermissionController;
  public readonly safeComputerAgency: SafeComputerAgencyService;
  public readonly webAgency: WebAgencyService;
  public readonly browserProvider: IBrowserProvider;
  public readonly verificationEngine: VerificationEngine;
  public readonly planningInterface: PlanningInterface;
  public readonly memorySync: MemoryExperienceSync;
  public readonly intentTaskManager: IntentTaskManager;
  public readonly autobiographicalMemoryService: AutobiographicalMemoryService;
  public readonly experienceReflector: ExperienceReflector;
  public readonly emailProvider: EmailProvider;
  public readonly desktopEnvironmentProvider: DesktopEnvironmentProvider;
  public readonly openWorldBrowserAgency: OpenWorldBrowserAgency;
  public readonly closedLoopAgency: ClosedLoopAgencyService;
  public readonly cognitiveControlBus: CognitiveControlBus;

  // Persistent Individual Continuity Subsystem
  public readonly continuityRepo: ContinuityRepository;
  public readonly continuityManager: ContinuityManager;
  public readonly scientificNotepad: ScientificNotepadService;

  // Narrative Identity Subsystem
  public readonly narrativeRepo: NarrativeRepository;

  // Temporal Cognition Subsystem
  public readonly temporalRepo: TemporalRepository;

  // World Model Subsystem
  public readonly worldRepo: WorldRepository;

  // Multimodal Perception Subsystem
  public readonly perceptionRepo: PerceptionRepository;

  // Embodiment and Interoception Subsystem
  public readonly embodimentRepo: EmbodimentRepository;

  // Sensorimotor and Action Grounding Subsystem
  public readonly sensorimotorRepo: SensorimotorRepository;

  // Situational Awareness Subsystem
  public readonly situationalRepo: SituationalRepository;

  // Attention and Salience Subsystem
  public readonly attentionRepo: AttentionRepository;

  // Working Memory Subsystem
  public readonly workingMemoryRepo: WorkingMemoryRepository;

  // Multi-System Memory Subsystem
  public readonly multiSystemMemoryRepo: MultiSystemMemoryRepository;

  // Learning and Adaptation Subsystem
  public readonly learningRepo: SqliteLearningRepository;

  // General Reasoning Subsystem
  public readonly reasoningRepo: SqliteReasoningRepository;

  // Causal Reasoning Subsystem
  public readonly causalRepo: SqliteCausalRepository;

  // Predictive Cognition Subsystem
  public readonly predictiveRepo: SqlitePredictiveRepository;

  // Imagination and Simulation Subsystem
  public readonly simulationRepo: SqliteSimulationRepository;

  // Metacognition Subsystem
  public readonly metacognitionRepo: SqliteMetacognitionRepository;

  // Global Cognitive Integration Subsystem
  public readonly globalCognitiveRepo: SqliteGlobalCognitiveRepository;

  // Executive Functions Subsystem
  public readonly executiveRepo: SqliteExecutiveRepository;
  public readonly goalRepo: SqliteSelfGeneratedGoalRepository;
  public readonly planningRepo: SqlitePersistentPlanningRepository;
  public readonly deliberationRepo: SqliteDeliberationRepository;
  public readonly autonomousAgencyRepo: SqliteAutonomousAgencyRepository;
  public readonly emotionalAppraisalRepo: SqliteEmotionalAppraisalRepository;
  public readonly emotionalRepertoireRepo: SqliteEmotionalRepertoireRepository;
  public readonly emotionalRegulationRepo: SqliteEmotionalRegulationRepository;
  public readonly homeostasisRepo: SqliteNeedsHomeostasisRepository;
  public readonly intrinsicMotivationRepo: SqliteIntrinsicMotivationRepository;
  public readonly curiosityRepo: SqliteCuriosityExplorationRepository;
  public readonly rewardLearningRepo: SqliteRewardLearningRepository;
  public readonly habitsRepo: SqliteHabitsAndRoutinesRepository;
  public readonly temperamentRepo: SqliteTemperamentPersonalityRepository;
  public readonly valuesMoralRepo: SqliteValuesMoralRepository;
  public readonly efficacyRepo: SqliteSelfEvaluationEfficacyRepository;
  public readonly longTermDevelopmentRepo: SqliteLongTermDevelopmentRepository;
  public readonly tomRepo: SqliteTheoryOfMindRepository;
  public readonly empathyRepo: SqliteEmpathyPerspectiveRepository;
  public readonly socialEmotionsRepo: SqliteSocialEmotionsRepository;
  public readonly socialCommunicationRepo: SqliteSocialCommunicationRepository;
  public readonly relationshipsAttachmentRepo: SqliteRelationshipsAttachmentRepository;
  public readonly socialLearningCultureRepo: SqliteSocialLearningCultureRepository;
  public readonly expressiveIdentityRepo: SqliteExpressiveIdentityRepository;
  public readonly creativityRepo: SqliteCreativityRepository;
  public readonly playHumourAestheticsRepo: SqlitePlayHumourAestheticsRepository;
  public readonly offlineCognitiveRepo: SqliteOfflineCognitiveActivityRepository;
  public readonly securityRepo: SqliteEthicalBoundariesSecurityRepository;
  public readonly evaluationRepo: SqliteLongitudinalEvaluationRepository;
  public readonly consciousnessRepo: SqliteFunctionalConsciousnessRepository;
  public readonly experientialStateRepo: SqliteExperientialStateRepository;
  public readonly personalEnvironmentRepo: SqlitePersonalEnvironmentRepository;
  public readonly knowledgeRepo: SqliteKnowledgeRepository;
  public readonly knowledgeBaseService: KnowledgeBaseService;
  public readonly phdKnowledgeService: PhdKnowledgeAcquisitionService;
  public readonly adapterLifecycleManager: AdapterLifecycleManager;

  private activeStreams = new Map<string, AbortController>();
  private activeTtsAbortControllers = new Set<AbortController>();
  private port = 0;

  private lastTtftMs: number | null = null;
  private lastTps: number | null = null;
  private isGenerating = false;
  private lastTurnReceipts: ToolExecutionReceipt[] = [];

  private notificationListener: NotificationListenerService | null = null;
  private telegramBridge: TelegramBridgeService | null = null;
  private telegramInitiative: TelegramInitiativeService | null = null;
  private autonomousAgency: AutonomousAgencyService | null = null;
  private sseClients = new Set<http.ServerResponse>();
  private screenReading: ScreenReadingService = defaultScreenReadingService;
  private lastScreenObservation: {
    timestamp: string;
    imageBase64: string;
    width: number;
    height: number;
    source: string;
  } | null = null;
  public readonly ocrService: OcrService;
  public readonly modelRegistry: ModelRegistryService;
  public readonly innerStreamEngine: InnerStreamEngine;
  public readonly independentProjectEngine: IndependentProjectEngine;
  public readonly ambientVisionObserver: AmbientVisionObserver;
  public readonly sleepConsolidationService: SleepConsolidationService;
  private innerStreamTimer: NodeJS.Timeout | null = null;
  public readonly boundedPreservation: BoundedSelfPreservationService;
  public readonly evolutionEngine: EvolutionEngine;
  public readonly autonomyLevelService: AutonomyLevelService;
  public readonly speechController: SpeechExpressionController;
  public readonly ttsBackend: SpecialistTTSBackend;
  public readonly whatsAppRepo: WhatsAppRepository;
  public readonly whatsAppAdapter: WhatsAppAdapter;
  public readonly memoryIntegrityGuard: MemoryIntegrityGuard;

  constructor(config: AppConfig, logger: ILogger = rootLogger) {
    this.config = config;
    this.logger = logger.child('BackendServer');
    this.authToken = process.env['ARLETEX_AUTH_TOKEN'] || '';

    this.dbService = new DatabaseService(config.databasePath, logger);
    const db = this.dbService.connect({ recoverCorruptFile: true });

    // Run migrations
    const migrator = new MigrationRunner(db, logger);
    migrator.run();

    this.conversationRepo = new ConversationRepository(db);
    this.messageRepo = new MessageRepository(db);
    this.auditRepo = new AuditRepository(db);
    this.memoryRepo = new MemoryRepository(db);
    this.memoryIntegrityGuard = new MemoryIntegrityGuard(db, path.dirname(config.databasePath));
    this.activityRepo = new ActivityRepository(db);
    this.preferenceRepo = new PreferenceRepository(db);
    this.inferenceGateway = new InferenceGateway(config.inference, logger);
    this.apeRepo = new ApeRepository(db);
    this.narrativeRepo = new NarrativeRepository(db);
    this.temporalRepo = new TemporalRepository(db);
    this.worldRepo = new WorldRepository(db);
    this.perceptionRepo = new PerceptionRepository(db);
    this.embodimentRepo = new EmbodimentRepository(db);
    this.sensorimotorRepo = new SensorimotorRepository(db);
    this.situationalRepo = new SituationalRepository(db);
    this.attentionRepo = new AttentionRepository(db);
    this.workingMemoryRepo = new WorkingMemoryRepository(db);
    this.multiSystemMemoryRepo = new MultiSystemMemoryRepository(db);
    this.learningRepo = new SqliteLearningRepository(db);
    this.reasoningRepo = new SqliteReasoningRepository(db);
    this.causalRepo = new SqliteCausalRepository(db);
    this.predictiveRepo = new SqlitePredictiveRepository(db);
    this.simulationRepo = new SqliteSimulationRepository(db);
    this.metacognitionRepo = new SqliteMetacognitionRepository(db);
    this.globalCognitiveRepo = new SqliteGlobalCognitiveRepository(db);
    this.executiveRepo = new SqliteExecutiveRepository(db);
    this.goalRepo = new SqliteSelfGeneratedGoalRepository(db);
    this.planningRepo = new SqlitePersistentPlanningRepository(db);
    this.deliberationRepo = new SqliteDeliberationRepository(db);
    this.autonomousAgencyRepo = new SqliteAutonomousAgencyRepository(db);
    this.emotionalAppraisalRepo = new SqliteEmotionalAppraisalRepository(db);
    this.emotionalRepertoireRepo = new SqliteEmotionalRepertoireRepository(db);
    this.emotionalRegulationRepo = new SqliteEmotionalRegulationRepository(db);
    this.homeostasisRepo = new SqliteNeedsHomeostasisRepository(db);
    this.intrinsicMotivationRepo = new SqliteIntrinsicMotivationRepository(db);
    this.curiosityRepo = new SqliteCuriosityExplorationRepository(db);
    this.rewardLearningRepo = new SqliteRewardLearningRepository(db);
    this.habitsRepo = new SqliteHabitsAndRoutinesRepository(db);
    this.temperamentRepo = new SqliteTemperamentPersonalityRepository(db);
    this.valuesMoralRepo = new SqliteValuesMoralRepository(db);
    this.efficacyRepo = new SqliteSelfEvaluationEfficacyRepository(db);
    this.longTermDevelopmentRepo = new SqliteLongTermDevelopmentRepository(db);
    this.tomRepo = new SqliteTheoryOfMindRepository(db);
    this.empathyRepo = new SqliteEmpathyPerspectiveRepository(db);
    this.socialEmotionsRepo = new SqliteSocialEmotionsRepository(db);
    this.socialCommunicationRepo = new SqliteSocialCommunicationRepository(db);
    this.relationshipsAttachmentRepo = new SqliteRelationshipsAttachmentRepository(db);
    this.socialLearningCultureRepo = new SqliteSocialLearningCultureRepository(db);
    this.expressiveIdentityRepo = new SqliteExpressiveIdentityRepository(db);
    this.creativityRepo = new SqliteCreativityRepository(db);
    this.playHumourAestheticsRepo = new SqlitePlayHumourAestheticsRepository(db);
    this.offlineCognitiveRepo = new SqliteOfflineCognitiveActivityRepository(db);
    this.securityRepo = new SqliteEthicalBoundariesSecurityRepository(db);
    this.evaluationRepo = new SqliteLongitudinalEvaluationRepository(db);
    this.consciousnessRepo = new SqliteFunctionalConsciousnessRepository(db);
    this.experientialStateRepo = new SqliteExperientialStateRepository(db);
    // Preserve persistent experiential states cleanly across restarts (Part 1 #8)
    this.personalEnvironmentRepo = new SqlitePersonalEnvironmentRepository(db);
    this.knowledgeRepo = new SqliteKnowledgeRepository(db);
    this.knowledgeBaseService = new KnowledgeBaseService({ repo: this.knowledgeRepo, logger });
    this.phdKnowledgeService = new PhdKnowledgeAcquisitionService({
      knowledgeBaseService: this.knowledgeBaseService,
      memoryRepo: this.memoryRepo,
      logger,
      llmEndpoint: this.inferenceGateway.getConfig().serverUrl,
    });
    this.adapterLifecycleManager = new AdapterLifecycleManager(this.knowledgeRepo, logger);
    this.apeService = new ApeService(
      this.apeRepo,
      this.inferenceGateway,
      logger,
      this.narrativeRepo,
      this.temporalRepo,
      this.worldRepo,
      this.perceptionRepo,
      this.embodimentRepo,
      this.sensorimotorRepo,
      this.situationalRepo,
      this.attentionRepo,
      this.workingMemoryRepo,
      this.multiSystemMemoryRepo,
      this.learningRepo,
      this.reasoningRepo,
      this.causalRepo,
      this.predictiveRepo,
      this.simulationRepo,
      this.metacognitionRepo,
      this.globalCognitiveRepo,
      this.executiveRepo,
      this.goalRepo,
      this.planningRepo,
      this.deliberationRepo,
      this.autonomousAgencyRepo,
      this.emotionalAppraisalRepo,
      this.emotionalRepertoireRepo,
      this.emotionalRegulationRepo,
      this.homeostasisRepo,
      this.intrinsicMotivationRepo,
      this.curiosityRepo,
      this.rewardLearningRepo,
      this.habitsRepo,
      this.temperamentRepo,
      this.valuesMoralRepo,
      this.efficacyRepo,
      this.longTermDevelopmentRepo,
      this.tomRepo,
      this.empathyRepo,
      this.socialEmotionsRepo,
      this.socialCommunicationRepo,
      this.relationshipsAttachmentRepo,
      this.socialLearningCultureRepo,
      this.expressiveIdentityRepo,
      this.creativityRepo,
      this.playHumourAestheticsRepo,
      this.offlineCognitiveRepo,
      this.securityRepo,
      this.evaluationRepo,
      this.consciousnessRepo,
      this.experientialStateRepo,
      this.personalEnvironmentRepo,
    );
    this.apeService.setMindDatabase(db);
    this.telemetryService = new TelemetryService(logger);

    // Instantiate Digital Agency Subsystem
    this.agencyRepo = new AgencyRepository(db);
    this.whatsAppRepo = new WhatsAppRepository(db);
    this.permissionController = new ActionPermissionController(undefined, logger);
    this.safeComputerAgency = new SafeComputerAgencyService(
      this.permissionController,
      undefined,
      logger,
    );
    this.webAgency = new WebAgencyService(this.permissionController, logger);
    this.verificationEngine = new VerificationEngine(logger);
    this.planningInterface = new PlanningInterface(this.agencyRepo, logger);
    this.memorySync = new MemoryExperienceSync(this.memoryRepo as any, logger);
    this.intentTaskManager = new IntentTaskManager(this.agencyRepo, logger);
    defaultDeviceAgency.setPermissionController(this.permissionController);

    // Connect universal security boundaries
    this.permissionController.setEthicalBoundariesEngine(
      this.apeService.ethicalBoundariesSecurityEngine,
    );
    this.apeService.ethicalBoundariesSecurityEngine.setActionPermissionController(
      this.permissionController,
    );

    // Instantiate Autobiographical Memory Service and Closed-Loop Agency with real providers
    this.browserProvider = new PlaywrightBrowserProvider(true, logger);
    this.autobiographicalMemoryService = new AutobiographicalMemoryService(this.memoryRepo, logger);
    this.experienceReflector = new ExperienceReflector({
      db: (this.memoryRepo as any).db,
      selfModelEngine: this.apeService.selfModelEngine,
      logger,
    });
    this.emailProvider = new EmailProvider({
      permissionController: this.permissionController,
      logger,
    });
    this.desktopEnvironmentProvider = new DesktopEnvironmentProvider({ logger });
    this.openWorldBrowserAgency = new OpenWorldBrowserAgency({
      browserProvider: this.browserProvider,
      permissionController: this.permissionController,
      autobiographicalMemory: this.autobiographicalMemoryService,
      logger,
    });

    // Initialize WhatsApp Adapter
    const waEnabled =
      process.env['ARLE_WHATSAPP_ENABLED'] === 'true' ||
      this.preferenceRepo.get('whatsapp_enabled') === 'true';
    const waBaseUrl =
      process.env['ARLE_WHATSAPP_BASE_URL'] ||
      this.preferenceRepo.get('whatsapp_base_url') ||
      'http://127.0.0.1:3000';
    const waUsername =
      process.env['ARLE_WHATSAPP_USERNAME'] || this.preferenceRepo.get('whatsapp_username') || '';
    const waPassword =
      process.env['ARLE_WHATSAPP_PASSWORD'] || this.preferenceRepo.get('whatsapp_password') || '';
    const waDeviceId =
      process.env['ARLE_WHATSAPP_DEVICE_ID'] ||
      this.preferenceRepo.get('whatsapp_device_id') ||
      'default';
    const waSecret =
      process.env['ARLE_WHATSAPP_WEBHOOK_SECRET'] ||
      this.preferenceRepo.get('whatsapp_webhook_secret') ||
      '';
    const waOwnerJid =
      process.env['ARLE_WHATSAPP_OWNER_JID'] || this.preferenceRepo.get('whatsapp_owner_jid') || '';
    const waAutoReply =
      process.env['ARLE_WHATSAPP_AUTO_REPLY'] === 'true' ||
      this.preferenceRepo.get('whatsapp_auto_reply') === 'true';
    const waRateLimit = process.env['ARLE_WHATSAPP_RATE_LIMIT']
      ? parseInt(process.env['ARLE_WHATSAPP_RATE_LIMIT'], 10)
      : 30;

    this.whatsAppAdapter = new WhatsAppAdapter(
      {
        enabled: waEnabled,
        baseUrl: waBaseUrl,
        username: waUsername,
        password: waPassword,
        deviceId: waDeviceId,
        webhookSecret: waSecret,
        ownerJid: waOwnerJid,
        autoReply: waAutoReply,
        rateLimitPerMinute: waRateLimit,
      },
      this.whatsAppRepo,
      logger,
    );

    this.whatsAppAdapter.onMessage(async (envelope) => {
      await this.handleInboundWhatsAppMessage(envelope);
    });

    this.closedLoopAgency = new ClosedLoopAgencyService({
      agencyRepo: this.agencyRepo,
      taskManager: this.intentTaskManager,
      planningInterface: this.planningInterface,
      permissionController: this.permissionController,
      verificationEngine: this.verificationEngine,
      memorySync: this.memorySync,
      apeService: this.apeService,
      autobiographicalMemoryService: this.autobiographicalMemoryService,
      webAgency: this.webAgency,
      browserProvider: this.browserProvider,
      computerProvider: this.safeComputerAgency,
      desktopProvider: this.desktopEnvironmentProvider,
      openWorldBrowser: this.openWorldBrowserAgency,
      deviceAgency: defaultDeviceAgency,
      telegramBridge: defaultTelegramBridge,
      whatsAppAdapter: this.whatsAppAdapter,
      emailProvider: this.emailProvider,
      logger,
    });

    // Instantiate the 16-stage Canonical CognitiveControlBus
    this.cognitiveControlBus = new CognitiveControlBus({
      apeService: this.apeService,
      permissionController: this.permissionController,
      verificationEngine: this.verificationEngine,
      memorySink: this.memoryRepo as any,
      autobiographicalMemoryService: this.autobiographicalMemoryService,
      intentTaskManager: this.intentTaskManager,
      closedLoopAgency: this.closedLoopAgency,
      logger,
    });

    // Mount CognitiveControlBus on ApeService as the canonical cognitive pipeline
    this.apeService.setCognitiveControlBus(this.cognitiveControlBus);

    // Instantiate Persistent Individual Continuity Subsystem
    const continuityBackupDir =
      config.databasePath !== ':memory:'
        ? path.join(config.dataDirectory, 'continuity_backups')
        : undefined;
    this.continuityRepo = new ContinuityRepository(db);
    this.continuityManager = new ContinuityManager(
      this.continuityRepo,
      this.apeRepo,
      this.apeService,
      this.memoryRepo,
      logger,
      continuityBackupDir,
    );
    this.scientificNotepad = new ScientificNotepadService(undefined, logger);
    this.ocrService = new OcrService(resolveSpecialistsConfig().url, logger);
    this.modelRegistry = new ModelRegistryService(logger);
    const dataRootDir = process.env['ARLETEX_DATA_DIR'] || path.dirname(this.config.databasePath);
    this.innerStreamEngine = new InnerStreamEngine(db, this.apeService);
    this.independentProjectEngine = new IndependentProjectEngine(db, dataRootDir);
    this.ambientVisionObserver = new AmbientVisionObserver({
      innerStreamEngine: this.innerStreamEngine,
      logger,
    });
    this.sleepConsolidationService = new SleepConsolidationService(
      db,
      path.join(dataRootDir, 'sleep_exports'),
    );
    this.boundedPreservation = new BoundedSelfPreservationService({
      continuityManager: this.continuityManager,
      continuityRepo: this.continuityRepo,
      resourceGovernor: this.apeService.resourceGovernor,
      permissionController: this.permissionController,
      taskManager: this.intentTaskManager,
      logger,
    });
    this.evolutionEngine = new EvolutionEngine(logger);
    this.autonomyLevelService = new AutonomyLevelService('1_develop', logger);
    this.speechController = defaultSpeechExpressionController;
    this.ttsBackend = new SpecialistTTSBackend(
      {
        engine: (process.env['ARLE_VOICE_ENGINE'] as any) || 'specialist',
        serverUrl: process.env['ARLETEX_SPECIALISTS_URL'] || 'http://127.0.0.1:39282',
      },
      logger,
    );
  }

  public getIntentTaskManager(): IntentTaskManager {
    return this.intentTaskManager;
  }

  public getPermissionController(): ActionPermissionController {
    return this.permissionController;
  }

  public get desktopProvider(): DesktopEnvironmentProvider {
    return this.desktopEnvironmentProvider;
  }

  public getCognitiveControlBus(): CognitiveControlBus {
    return this.cognitiveControlBus;
  }

  public getClosedLoopAgency(): ClosedLoopAgencyService {
    return this.closedLoopAgency;
  }

  public getAutobiographicalMemoryService(): AutobiographicalMemoryService {
    return this.autobiographicalMemoryService;
  }

  public getEmailProvider(): EmailProvider {
    return this.emailProvider;
  }

  public getKnowledgeBaseService(): KnowledgeBaseService {
    return this.knowledgeBaseService;
  }

  public getAdapterLifecycleManager(): AdapterLifecycleManager {
    return this.adapterLifecycleManager;
  }

  public async submitAgencyObjective(objective: string, initiator: 'user' | 'arle' = 'user') {
    const task = this.intentTaskManager.createTask({
      objective,
      initiator,
      status: 'authorized',
    });

    const plan = await this.planningInterface.formulatePlan(task);
    this.agencyRepo.savePlan(plan);
    this.intentTaskManager.transitionTask(task.id, 'authorized');
    return { task, plan };
  }

  public async executeAgencyTask(taskId: string) {
    const task = this.intentTaskManager.getTask(taskId);
    if (!task) throw new Error(`Task ${taskId} not found`);

    const plan = this.agencyRepo.getPlanByTask(taskId);
    if (!plan) throw new Error(`Plan for task ${taskId} not found`);

    this.logger.info(`Executing agency task ${taskId} through canonical ClosedLoopAgencyService`);
    const loopRes = await this.closedLoopAgency.executeClosedLoop(task.objective, task.initiator, {
      taskId,
    });

    const updatedTask = this.intentTaskManager.getTask(loopRes.taskId) || task;
    return {
      task: updatedTask,
      plan: loopRes.plan || plan,
      observations: loopRes.observations,
      verifications: loopRes.verifications,
      allStepsSucceeded: loopRes.success,
      success: loopRes.success,
      failureReason: loopRes.success
        ? undefined
        : 'Execution or verification failed in closed loop',
    };
  }

  public getApeService(): ApeService {
    return this.apeService;
  }

  public getConfig(): AppConfig {
    return this.config;
  }

  public getPort(): number {
    return this.port;
  }

  public getLastTurnReceipts(): ToolExecutionReceipt[] {
    return this.lastTurnReceipts.map((r) => ({ ...r }));
  }

  private async launchDesktopAppWithReceipt(appQuery: string): Promise<{
    receipt: ToolExecutionReceipt;
    groundingNote: string;
  }> {
    const cleanTarget = appQuery
      .trim()
      .replace(/^['"]|['"]$/g, '')
      .replace(/[.!?]+$/g, '')
      .replace(
        /^(?:(?:now|then|next|okay|ok|alright|hey|hi|arle|please)[,:\s]+)*(?:(?:can|could|would|will)\s+you\s+)?(?:go\s+ahead\s+and\s+)?(?:open|launch|start|run)\s+(?:up\s+)?/i,
        '',
      )
      .replace(/^(?:the\s+)?(?:app(?:lication)?|program)\s+/i, '')
      .replace(
        /(?:\s+(?:on|in|to|for)\s+(?:my\s+|the\s+)?(?:pc|computer|desktop|screen)|\s+right\s+now|\s+for\s+me|\s+please)+$/gi,
        '',
      )
      .trim();
    const candidates = [cleanTarget];
    const withoutGenericSuffix = cleanTarget
      .replace(
        /\s+(?:file\s+manager|app|application|program|calculator|utility|editor|browser|terminal)$/i,
        '',
      )
      .trim();
    if (withoutGenericSuffix && withoutGenericSuffix !== cleanTarget) {
      candidates.push(withoutGenericSuffix);
    }
    try {
      let entry = null;
      for (const candidate of candidates) {
        if (!candidate) continue;
        entry = await this.desktopEnvironmentProvider.findApplication(candidate);
        if (entry) break;
      }
      if (!entry) {
        return {
          receipt: {
            tool: 'app_launch',
            target: cleanTarget,
            success: false,
            verified: false,
            timestamp: new Date().toISOString(),
            error: `Application "${cleanTarget}" not found in installed desktop manifests`,
          },
          groundingNote: `\n[Digital Agency Reality Grounding]: Checked installed desktop applications on Proof's Linux PC (KDE) and verified that "${cleanTarget}" is NOT installed or available. Inform Proof truthfully in 1-2 short sentences without pretending it opened or guessing macOS/Windows paths.\n`,
        };
      }

      const parsed = this.desktopEnvironmentProvider.parseExecLine(entry.exec);
      const auth = this.permissionController.authorize({
        id: crypto.randomUUID(),
        taskId: crypto.randomUUID(),
        stepIndex: 0,
        type: 'app_launch',
        rationale: `Launch desktop application "${entry.name}"`,
        expectedOutcome: `Application "${entry.name}" launched`,
        requiresExplicitApproval: false,
        riskLevel: 'low',
        payload: { appName: parsed.command, args: parsed.args, desktopEntryId: entry.id },
        createdAt: new Date().toISOString(),
      });

      if (!auth.allowed) {
        const denyMsg = auth.denialReason || 'Unauthorized application launch';
        return {
          receipt: {
            tool: 'app_launch',
            target: entry.name,
            success: false,
            verified: false,
            failureCode: 'permission_denied',
            timestamp: new Date().toISOString(),
            error: denyMsg,
          },
          groundingNote: `\n[Failure Fact: tool=app_launch, target="${entry.name}", fact=permission_denied (${denyMsg})]. Express this naturally in your own mood-colored voice without robotic templates.\n`,
        };
      }

      const launchRes = await this.desktopEnvironmentProvider.launchApplication(entry.id);
      if (launchRes.success) {
        try {
          this.activityRepo.create({
            title: `Launch App: ${launchRes.appName}`,
            objective: `Launched desktop application "${launchRes.appName}" on user directive`,
            origin: 'user_assigned',
            status: 'completed',
            progress: 1.0,
            metadata: {
              appName: launchRes.appName,
              pid: launchRes.pid,
              exitCode: launchRes.exitCode,
              executedAt: new Date().toISOString(),
              source: 'assistant_action',
            },
          });
        } catch {}
        return {
          receipt: {
            tool: 'app_launch',
            target: launchRes.appName,
            success: true,
            verified: true,
            ...(launchRes.exitCode !== undefined ? { exitCode: launchRes.exitCode } : {}),
            ...(launchRes.pid !== undefined ? { pid: launchRes.pid } : {}),
            timestamp: new Date().toISOString(),
            message: `Launched ${launchRes.appName}${launchRes.pid ? ` (pid=${launchRes.pid})` : ''}`,
          },
          groundingNote: `\n[Digital Agency Reality Grounding]: Verified and launched "${launchRes.appName}" on Proof's PC${launchRes.pid ? ` (PID ${launchRes.pid})` : ''}. Confirm casually and concisely that you opened it.\n`,
        };
      }

      const failMsg = launchRes.error || `Failed to launch ${entry.name}`;
      return {
        receipt: {
          tool: 'app_launch',
          target: launchRes.appName,
          success: false,
          verified: false,
          ...(launchRes.exitCode !== undefined ? { exitCode: launchRes.exitCode } : {}),
          timestamp: new Date().toISOString(),
          error: failMsg,
        },
        groundingNote: `\n[Digital Agency Reality Grounding]: Attempted to launch "${launchRes.appName}", but it FAILED: ${failMsg}. Report this truthfully.\n`,
      };
    } catch (err: any) {
      return {
        receipt: {
          tool: 'app_launch',
          target: cleanTarget,
          success: false,
          verified: false,
          timestamp: new Date().toISOString(),
          error: err.message,
        },
        groundingNote: `\n[Digital Agency Reality Grounding]: Attempted to launch "${cleanTarget}", but it FAILED: ${err.message}. Report this truthfully.\n`,
      };
    }
  }

  private async openFileWithReceipt(
    target: string,
    displayLabel?: string,
  ): Promise<{
    receipt: ToolExecutionReceipt;
    groundingNote: string;
  }> {
    const raw = target.trim().replace(/^['"]|['"]$/g, '');
    const homeDir = os.homedir();
    const looksExplicitPath =
      raw.startsWith('/') ||
      raw.startsWith('~') ||
      raw.startsWith('./') ||
      raw.startsWith('../') ||
      raw.includes('/');
    const candidatePath = raw.startsWith('~')
      ? path.join(homeDir, raw.slice(1))
      : path.resolve(raw);
    const containsSensitiveToken =
      raw.includes('..') ||
      /\.(?:ssh|gnupg|env)\b|id_rsa|id_ed25519|shadow|passwd|wallet\.dat/i.test(raw);

    if (
      raw.includes('..') ||
      looksExplicitPath ||
      fs.existsSync(candidatePath) ||
      containsSensitiveToken
    ) {
      const authTarget = raw.includes('..')
        ? raw
        : looksExplicitPath || fs.existsSync(candidatePath)
          ? candidatePath
          : path.join(homeDir, path.basename(raw));
      const auth = this.permissionController.authorize({
        id: crypto.randomUUID(),
        taskId: crypto.randomUUID(),
        stepIndex: 0,
        type: 'system_read_file',
        rationale: `Open local file "${raw}" on desktop`,
        expectedOutcome: `File "${raw}" opened on desktop`,
        requiresExplicitApproval: false,
        riskLevel: 'low',
        payload: { filePath: authTarget, path: authTarget },
        createdAt: new Date().toISOString(),
      });
      if (!auth.allowed) {
        const denyMsg = auth.denialReason || 'Unauthorized file access';
        return {
          receipt: {
            tool: 'file_open',
            target: authTarget,
            success: false,
            verified: false,
            failureCode: 'permission_denied',
            timestamp: new Date().toISOString(),
            error: denyMsg,
          },
          groundingNote: `\n[Failure Fact: tool=file_open, target="${raw}", fact=permission_denied (${denyMsg})]. Express this naturally in your own mood-colored voice without robotic templates.\n`,
        };
      }
    }

    const preResolvedPath = await this.desktopEnvironmentProvider.resolveLocalFilePath(raw);
    if (!preResolvedPath) {
      return {
        receipt: {
          tool: 'file_open',
          target: raw,
          success: false,
          verified: false,
          failureCode: 'path_not_found',
          timestamp: new Date().toISOString(),
          error: `path_not_found: ${raw}`,
        },
        groundingNote: `\n[Failure Fact: tool=file_open, target="${raw}", fact=path_not_found]. Express naturally in your own mood-colored voice that it isn't there—never say "unable to locate" or "please check the path".\n`,
      };
    }

    const postResolveAuth = this.permissionController.authorize({
      id: crypto.randomUUID(),
      taskId: crypto.randomUUID(),
      stepIndex: 0,
      type: 'system_read_file',
      rationale: `Open resolved local file "${preResolvedPath}" on desktop`,
      expectedOutcome: `File "${preResolvedPath}" opened on desktop`,
      requiresExplicitApproval: false,
      riskLevel: 'low',
      payload: { filePath: preResolvedPath, path: preResolvedPath },
      createdAt: new Date().toISOString(),
    });
    if (!postResolveAuth.allowed) {
      const denyMsg = postResolveAuth.denialReason || 'Unauthorized file access';
      return {
        receipt: {
          tool: 'file_open',
          target: preResolvedPath,
          success: false,
          verified: false,
          failureCode: 'permission_denied',
          timestamp: new Date().toISOString(),
          error: denyMsg,
        },
        groundingNote: `\n[Failure Fact: tool=file_open, target="${raw}", fact=permission_denied (${denyMsg})]. Express this naturally in your own mood-colored voice without robotic templates.\n`,
      };
    }

    if (fs.existsSync(preResolvedPath) && fs.statSync(preResolvedPath).isDirectory()) {
      const entries = fs.readdirSync(preResolvedPath).slice(0, 25);
      return {
        receipt: {
          tool: 'file_open',
          target: preResolvedPath,
          success: true,
          verified: true,
          timestamp: new Date().toISOString(),
          message: `Listed directory ${preResolvedPath}: ${entries.join(', ') || '(empty)'}`,
        },
        groundingNote: `\n[Digital Agency Reality Grounding]: Verified directory "${preResolvedPath}" exists on Proof's PC and contains: ${entries.join(', ') || '(empty)'}. Report the actual entries concisely.\n`,
      };
    }

    const openRes = await this.desktopEnvironmentProvider.openFile(preResolvedPath);
    const resolvedTarget = openRes.resolvedPath || preResolvedPath;
    if (openRes.success) {
      return {
        receipt: {
          tool: 'file_open',
          target: resolvedTarget,
          success: true,
          verified: true,
          ...(openRes.exitCode !== undefined ? { exitCode: openRes.exitCode } : {}),
          ...(openRes.pid !== undefined ? { pid: openRes.pid } : {}),
          timestamp: new Date().toISOString(),
          message: `Opened ${resolvedTarget}`,
        },
        groundingNote: `\n[Digital Agency Reality Grounding]: Verified: "${path.basename(resolvedTarget)}" (${resolvedTarget})${displayLabel ? ` (${displayLabel})` : ''} is ALREADY open in Proof's desktop editor. Confirm briefly in 1 short sentence that you opened it on his screen—do NOT ask him to open it manually and do NOT guess file contents.\n`,
      };
    }

    return {
      receipt: {
        tool: 'file_open',
        target: resolvedTarget,
        success: false,
        verified: false,
        ...(openRes.exitCode !== undefined ? { exitCode: openRes.exitCode } : {}),
        ...(openRes.pid !== undefined ? { pid: openRes.pid } : {}),
        timestamp: new Date().toISOString(),
        error: openRes.error || `"${raw}" not found on local device`,
      },
      groundingNote: `\n[Digital Agency Reality Grounding]: Checked Proof's Linux PC storage and verified that "${raw}" could not be opened (${openRes.error || 'not found'}). Inform Proof truthfully in 1-2 short sentences.\n`,
    };
  }

  public async start(desiredPort = 0): Promise<number> {
    if (
      !this.authToken &&
      (process.env['NODE_ENV'] !== 'test' || process.env['ARLETEX_ENFORCE_AUTH'] === '1')
    ) {
      throw new Error(
        'Fatal Security Exception: ARLETEX_AUTH_TOKEN must be specified to start backend server fail-closed.',
      );
    }

    // Initialize persistent individual continuity lifecycle BEFORE accepting requests,
    // ensuring integrity verification and crash recovery complete prior to traffic.
    try {
      const initialModel =
        this.inferenceGateway.getConfig().defaultModelId ||
        this.preferenceRepo.get('active_model_name', 'Arle-9B-Q4_K_M');
      await this.continuityManager.initialize({
        activeModel: initialModel,
        channel: 'desktop',
        dbRecoveredFromFileCorruption: this.dbService.wasQuarantinedOnConnect,
      });
    } catch (cErr: any) {
      this.logger.error(`Continuity initialization error: ${cErr.message}`);
    }

    // Recover any in-flight cognitive events interrupted by prior crash
    try {
      this.cognitiveControlBus.recoverInFlightEvents();
    } catch (recErr: any) {
      this.logger.warn(`In-flight cognitive event recovery note: ${recErr.message}`);
    }

    // Evaluate elapsed session absence & autonomous motivation cycle cleanly on boot (Part 1 #4, #8; Part 2 #4)
    try {
      const bootElapsedHours = this.apeService.getElapsedHoursSinceLastInteraction();
      if (bootElapsedHours >= 0.25) {
        await this.apeService.processEvent({
          category: 'relationship_event',
          type: 'partner_return_after_absence',
          source: 'system',
          actor: 'user',
          eventKind: 'external_stimulus',
          payload: {
            elapsedHours: bootElapsedHours,
            absenceDurationMs: bootElapsedHours * 3600000,
          },
        });
      }
      this.apeService.runAutonomousMotivationCycle({
        elapsedHours: bootElapsedHours,
        permissionController: this.permissionController,
      });
    } catch (bootMotErr: any) {
      this.logger.warn(`Boot absence/motivation sync note: ${bootMotErr?.message || bootMotErr}`);
    }

    return new Promise((resolve, reject) => {
      this.server = http.createServer((req, res) => {
        void this.handleRequest(req, res);
      });

      this.server.on('error', (err) => {
        this.logger.error('Backend HTTP server error', err);
        reject(err);
      });

      // Listen on loopback only (security requirement)
      this.server.listen(desiredPort, '127.0.0.1', async () => {
        const addr = this.server?.address() as AddressInfo;
        this.port = addr.port;
        this.logger.info(`Arletex backend listening on 127.0.0.1:${this.port}`);

        // Automatically ensure historical memories are synthesized and embedded
        try {
          await syncHistoricalMemories(this.config.databasePath, {
            embedRemote:
              !process.env['VITEST'] || Boolean(process.env['ARLETEX_VITEST_LIVE_EMBED']),
          });
        } catch (err: any) {
          this.logger.warn(`Initial historical memory sync note: ${err.message}`);
        }

        // 1. Initialize & start desktop / Google notifications monitor
        this.notificationListener = defaultNotificationListener;
        this.notificationListener.addListener((notif) => {
          void this.handleInboundDesktopNotification(notif);
        });
        this.notificationListener.start();

        // 2. Initialize Telegram bridge
        this.telegramBridge = defaultTelegramBridge;
        const savedToken =
          this.preferenceRepo.get('telegram_bot_token') || process.env['TELEGRAM_BOT_TOKEN'] || '';
        const savedChatId =
          this.preferenceRepo.get('telegram_target_chat_id') ||
          process.env['TELEGRAM_TARGET_CHAT_ID'] ||
          '';
        if (savedToken) {
          this.telegramBridge.configure(savedToken, savedChatId);
          void this.telegramBridge.startPolling();
        }
        this.telegramBridge.onMessage((msg) => {
          void this.handleInboundTelegramMessage(msg);
        });

        // 3. Initialize Autonomous Agency & Independent Self loop
        this.autonomousAgency = new AutonomousAgencyService(
          defaultDeviceAgency,
          this.activityRepo,
          this.apeRepo,
          this.apeService,
          this.memoryRepo,
          this.logger,
        );

        // Wire continuous multimodal perception & proactive speech handler
        this.autonomousAgency.setProactiveObservationHandler((ctx) =>
          this.runProactiveObservationCycle(ctx),
        );

        this.autonomousAgency.onProactiveSpeech(async (event) => {
          try {
            const conversations = this.conversationRepo.list();
            let conv = conversations[0];
            if (!conv) {
              conv = this.conversationRepo.create({ title: 'Proof & Arle' });
            }

            const cleanText = sanitizeAssistantDialogue(event.text);
            if (!cleanText) return;

            this.messageRepo.create({
              conversationId: conv.id,
              role: 'assistant',
              content: cleanText,
            });

            this.logger.info(`Arle spoke proactively to Proof: "${cleanText}"`);

            if (process.send && !process.env['VITEST']) {
              process.send({
                type: 'proactive_message',
                conversationId: conv.id,
                content: cleanText,
              });
            }

            this.broadcastSseEvent('proactive_message', {
              conversationId: conv.id,
              content: cleanText,
            });

            // Synthesize voice via Kokoro and play through system speakers ONLY if voice output is enabled
            const isVoiceEnabled = this.preferenceRepo.get('voice_output_enabled') === 'true';
            if (isVoiceEnabled) {
              try {
                const modulation = this.apeService.getLinguisticModulation();
                const pad = this.apeService.getMasterState().affective.pad;
                const dominantEmotions =
                  this.apeService.lifecycleEngine.getDominantCoexistingEmotions(1);
                const dominantEmotion = dominantEmotions[0]?.emotionId;

                const specCfg = resolveSpecialistsConfig();
                const synthRes = await fetchSpecialistWithRetry<{ audioBase64?: string }>({
                  baseUrl: specCfg.url,
                  endpointPath: '/synthesize',
                  method: 'POST',
                  endpointType: 'tts',
                  body: {
                    text: cleanText,
                    tone: event.tone || modulation.vocalRegister,
                    pad,
                    emotion: dominantEmotion,
                    voice: 'arlecchino',
                  },
                  logger: this.logger,
                });
                if (synthRes.ok && synthRes.data?.audioBase64) {
                  const rawB64 = synthRes.data.audioBase64.replace(/^data:audio\/\w+;base64,/, '');
                  const audioPath = `/tmp/arle_proactive_${Date.now()}.wav`;
                  await fs.promises.writeFile(audioPath, Buffer.from(rawB64, 'base64'));
                  const { exec } = await import('node:child_process');
                  exec(`pw-play "${audioPath}" || paplay "${audioPath}"`, () => {
                    try {
                      fs.unlinkSync(audioPath);
                    } catch {}
                  });
                } else if (!synthRes.ok) {
                  this.logger.warn('Proactive event TTS synthesis failed', {
                    error: synthRes.error,
                    errorCode: synthRes.errorCode,
                    attempts: synthRes.attempts,
                  });
                }
              } catch (ttsErr: any) {
                this.logger.debug(`Proactive speech TTS note: ${ttsErr.message}`);
              }
            }
          } catch (err: any) {
            this.logger.error('Error in proactive speech dispatch', err);
          }
        });

        const autonomyPref = this.preferenceRepo.get('autonomy_enabled', 'true');
        this.autonomousAgency.setEnabled(autonomyPref !== 'false');
        this.autonomousAgency.setIndependentProjectEngine(this.independentProjectEngine);

        // Start low-CPU continuous inner-stream loop & nightly sleep consolidation outside tests
        if (process.env['NODE_ENV'] !== 'test') {
          if (!this.innerStreamTimer) {
            this.innerStreamTimer = setInterval(() => {
              try {
                this.innerStreamEngine.tick(1);
                if (this.sleepConsolidationService.shouldRunNightly()) {
                  this.sleepConsolidationService.runConsolidation();
                }
              } catch (loopErr: any) {
                this.logger.debug(`Inner stream tick note: ${loopErr?.message || loopErr}`);
              }
            }, 60_000);
            this.innerStreamTimer.unref?.();
          }
          if (this.preferenceRepo.get('screen_observation_enabled', 'false') === 'true') {
            this.ambientVisionObserver.start();
          }
        }

        resolve(this.port);
      });
    });
  }

  public async stop(): Promise<void> {
    // Abort any active inference streams
    for (const [id, controller] of this.activeStreams.entries()) {
      controller.abort();
      this.activeStreams.delete(id);
    }

    if (this.notificationListener) {
      this.notificationListener.stop();
      this.notificationListener = null;
    }

    if (this.telegramBridge) {
      this.telegramBridge.stopPolling();
      this.telegramBridge = null;
    }

    if (this.innerStreamTimer) {
      clearInterval(this.innerStreamTimer);
      this.innerStreamTimer = null;
    }

    this.ambientVisionObserver.stop();

    if (this.autonomousAgency) {
      this.autonomousAgency.stopLoop();
      this.autonomousAgency = null;
    }

    // Close continuity session with clean shutdown
    try {
      await this.continuityManager.shutdown('clean');
    } catch (cErr: any) {
      this.logger.debug(`Continuity shutdown note: ${cErr.message}`);
    }

    for (const client of this.sseClients) {
      try {
        if (!client.writableEnded) client.end();
      } catch {}
    }
    this.sseClients.clear();

    if (this.server) {
      try {
        (this.server as any).closeAllConnections?.();
      } catch {}
      await Promise.race([
        new Promise<void>((resolve) => {
          this.server?.close(() => resolve());
        }),
        new Promise<void>((resolve) => setTimeout(resolve, 2500)),
      ]);
      this.server = null;
    }

    this.dbService.close();
    this.logger.info('Backend server and database stopped successfully.');
  }

  // ==========================================
  // Direct Repository & Service Accessors
  // ==========================================
  public listConversations() {
    return this.conversationRepo.list();
  }

  public createConversation(title?: string, isPinned = false) {
    return this.conversationRepo.create({ title: title || 'New Conversation', isPinned });
  }

  public getConversation(id: string) {
    return this.conversationRepo.getById(id);
  }

  public updateConversation(id: string, title?: string, isPinned?: boolean) {
    return this.conversationRepo.update({ id, title, isPinned });
  }

  public deleteConversation(id: string) {
    return this.conversationRepo.delete(id);
  }

  public listMessages(conversationId: string) {
    return this.messageRepo.listByConversation(conversationId);
  }

  public getNotificationListener(): NotificationListenerService | null {
    return this.notificationListener;
  }

  public getTelegramBridge(): TelegramBridgeService | null {
    return this.telegramBridge;
  }

  public getTelegramInitiative(): TelegramInitiativeService {
    if (!this.telegramInitiative) {
      this.telegramInitiative = new TelegramInitiativeService(
        this.telegramBridge || defaultTelegramBridge,
        {},
        this.logger,
      );
    }
    return this.telegramInitiative;
  }

  public getAutonomousAgency(): AutonomousAgencyService | null {
    return this.autonomousAgency;
  }

  public getScreenReadingService(): ScreenReadingService {
    return this.screenReading;
  }

  public async handleInboundDesktopNotification(notif: DesktopNotification): Promise<void> {
    try {
      this.logger.info(
        `Handling inbound notification from ${notif.appName}: "${notif.summary}" - "${notif.body}"`,
      );

      // Security check: Ignore unapproved or system noise notifications to protect private LLM context
      const isAuthorizedSender =
        notif.isTelegram ||
        /telegram|google\s*messages|partner|proof/i.test(notif.appName) ||
        /telegram|proof/i.test(notif.summary);

      if (!isAuthorizedSender) {
        this.logger.debug(`Ignored unapproved notification from app: "${notif.appName}"`);
        return;
      }

      if (this.autonomousAgency) {
        this.autonomousAgency.notifyUserActivity();
      }

      if (this.continuityManager) {
        this.continuityManager.registerChannelActivity(
          'desktop',
          `Inbound notification: ${notif.summary}`,
        );
      }

      let conv = this.conversationRepo
        .list()
        .find(
          (c) =>
            c.title.toLowerCase().includes('telegram') ||
            c.title.toLowerCase().includes('notifications'),
        );
      if (!conv) {
        conv = this.conversationRepo.create({
          title: 'Proof • Telegram & Notifications',
          isPinned: true,
        });
      }

      await this.apeService.processEvent({
        category: 'user_interaction',
        type: 'notification_message',
        source: 'notification',
        actor: 'user',
        eventKind: 'external_stimulus',
        payload: {
          appName: notif.appName,
          summary: notif.summary,
          body: notif.body,
        },
      });

      const prompt = `[Incoming notification from ${notif.appName} | Sender: ${notif.summary}]:\n${notif.body}`;
      let replyText = '';
      await this.runInferenceStream(conv.id, prompt, (chunk) => {
        replyText = chunk.fullContent;
      });

      if (replyText) {
        // Send Linux desktop notification via notify-send
        await (this.notificationListener || defaultNotificationListener).sendDesktopNotification(
          `Arle's reply to ${notif.summary}`,
          replyText.slice(0, 200),
        );

        // Embodied interaction: if notification is from Telegram or an active window, type response using mouse/keyboard
        if (notif.isTelegram) {
          try {
            await this.screenReading.typeAndSend(replyText, { windowTitle: 'Telegram' });
            this.logger.info(
              'Typed response into Telegram via physical mouse/keyboard automation.',
            );
          } catch (typeErr: any) {
            this.logger.debug(`Embodied typing into Telegram note: ${typeErr.message}`);
          }
        }

        // Secondary fallback if optional bot token was manually configured
        if (this.telegramBridge?.getStatus().isConfigured) {
          await this.telegramBridge.replyToPartner(replyText);
        }
      }
    } catch (err: any) {
      this.logger.error('Error handling inbound notification', err);
    }
  }

  public async handleInboundTelegramMessage(msg: InboundTelegramMessage): Promise<void> {
    try {
      this.logger.info(
        `Handling inbound Telegram message from ${msg.fromName} (chat=${msg.chatId}, user=${msg.fromId}): "${msg.text || msg.caption || ''}" (attachments: ${msg.attachments?.length || 0})`,
      );

      // Fail-Closed Security Boundary: Verify chat and user authorization
      const bridge = this.telegramBridge || defaultTelegramBridge;
      if (bridge) {
        const isChatAllowed = bridge.isChatAuthorized(msg.chatId);
        const isUserAllowed = bridge.isUserAuthorized(msg.fromId);
        if (!isChatAllowed || !isUserAllowed) {
          this.logger.warn(
            `Rejected unauthorized inbound Telegram message from user=${msg.fromId} (${msg.fromName}) in chat=${msg.chatId} [Fail-Closed: chatAllowed=${isChatAllowed}, userAllowed=${isUserAllowed}]`,
          );
          return;
        }
      }

      if (this.autonomousAgency) {
        this.autonomousAgency.notifyUserActivity();
      }

      if (this.continuityManager) {
        this.continuityManager.registerChannelActivity(
          'telegram',
          `Inbound Telegram message from ${msg.fromName}`,
        );
      }

      let conv = this.conversationRepo
        .list()
        .find(
          (c) =>
            c.title.toLowerCase().includes('telegram') ||
            c.title.toLowerCase().includes('notifications'),
        );
      if (!conv) {
        conv = this.conversationRepo.create({
          title: 'Proof • Telegram & Notifications',
          isPinned: true,
        });
      }

      // Process and perceive inbound media attachments
      const processedMedia: Array<{
        internalMediaId: string;
        type: TelegramMediaType;
        fileSize: number;
        mimeType: string;
        status: 'completed' | 'failed' | 'unavailable';
        summary: string;
        confidence: number;
        provenance: string;
        filePath?: string;
        details?: {
          stagesSucceeded: string[];
          stagesFailed: string[];
          visualDescription?: string;
          speechTranscript?: string | null;
          durationSeconds?: number;
          keyframesCount?: number;
        };
      }> = [];

      if (msg.attachments && msg.attachments.length > 0 && bridge) {
        for (const att of msg.attachments) {
          let downloaded: DownloadedTelegramMedia;
          try {
            downloaded = await bridge.downloadAttachment(att);
          } catch (dlErr: any) {
            this.logger.error(
              `Failed to download Telegram attachment ${att.fileId}: ${dlErr.message}`,
            );
            processedMedia.push({
              internalMediaId: 'unknown',
              type: att.type,
              fileSize: att.fileSize || 0,
              mimeType: att.mimeType || 'application/octet-stream',
              status: 'failed',
              summary: `Attachment download failed: ${dlErr.message}`,
              confidence: 0.0,
              provenance: 'TelegramBridgeService:download_failed',
              details: {
                stagesSucceeded: [],
                stagesFailed: ['download'],
              },
            });
            continue;
          }

          const isImage =
            att.type === 'photo' ||
            (att.type === 'document' && downloaded.mimeType.startsWith('image/'));
          const isVideo =
            att.type === 'video' ||
            att.type === 'video_note' ||
            (att.type === 'document' && downloaded.mimeType.startsWith('video/'));

          if (isImage) {
            const vlmRes = await this.inspectImageWithVLM(
              downloaded.filePath,
              msg.caption || msg.text,
            );
            if (vlmRes.status === 'completed' && vlmRes.visualDescription) {
              processedMedia.push({
                internalMediaId: downloaded.internalMediaId,
                type: att.type,
                fileSize: downloaded.fileSize,
                mimeType: downloaded.mimeType,
                status: 'completed',
                summary: `Image observation: ${vlmRes.visualDescription}`,
                confidence: vlmRes.confidence,
                provenance: vlmRes.provenance,
                filePath: downloaded.filePath,
                details: {
                  stagesSucceeded: ['download', 'vlm_visual_inspection'],
                  stagesFailed: [],
                  visualDescription: vlmRes.visualDescription,
                },
              });
            } else {
              processedMedia.push({
                internalMediaId: downloaded.internalMediaId,
                type: att.type,
                fileSize: downloaded.fileSize,
                mimeType: downloaded.mimeType,
                status: vlmRes.status,
                summary: `Image downloaded (${(downloaded.fileSize / 1024).toFixed(1)} KB), but visual analysis unavailable: ${vlmRes.error || 'VLM offline'}`,
                confidence: 0.0,
                provenance: vlmRes.provenance,
                filePath: downloaded.filePath,
                details: {
                  stagesSucceeded: ['download'],
                  stagesFailed: ['vlm_visual_inspection'],
                },
              });
            }
          } else if (isVideo) {
            const stagesSucceeded: string[] = ['download'];
            const stagesFailed: string[] = [];

            let videoRes: ProcessedVideoResult | null = null;
            try {
              videoRes = await defaultVideoProcessor.processVideo({
                videoPath: downloaded.filePath,
                mimeType: downloaded.mimeType,
                maxFrames: 6,
              });
              stagesSucceeded.push('ffprobe_duration', 'ffmpeg_keyframes');
            } catch (vidErr: any) {
              this.logger.error(`VideoProcessor failed: ${vidErr.message}`);
              stagesFailed.push('video_processing');
            }

            if (!videoRes) {
              processedMedia.push({
                internalMediaId: downloaded.internalMediaId,
                type: att.type,
                fileSize: downloaded.fileSize,
                mimeType: downloaded.mimeType,
                status: 'failed',
                summary: `Video downloaded, but processing failed.`,
                confidence: 0.0,
                provenance: 'VideoProcessor:failed',
                filePath: downloaded.filePath,
                details: { stagesSucceeded, stagesFailed },
              });
            } else {
              if (videoRes.transcript) {
                stagesSucceeded.push('whisper_transcription');
              } else {
                stagesFailed.push('whisper_transcription');
              }

              let keyframeDesc: string | undefined;
              if (videoRes.framesBase64.length > 0) {
                try {
                  const kfRes = await this.inspectImageBase64WithVLM(
                    videoRes.framesBase64[0]!,
                    `Representative video keyframe. Caption: "${msg.caption || 'none'}"`,
                  );
                  if (kfRes.status === 'completed' && kfRes.visualDescription) {
                    keyframeDesc = kfRes.visualDescription;
                    stagesSucceeded.push('vlm_keyframe_inspection');
                  } else {
                    stagesFailed.push('vlm_keyframe_inspection');
                  }
                } catch {
                  stagesFailed.push('vlm_keyframe_inspection');
                }
              }

              const visiblePart = `Visible: ${videoRes.durationSeconds.toFixed(1)}s video clip, ${videoRes.framesBase64.length} keyframes extracted.${keyframeDesc ? ` Keyframe description: ${keyframeDesc}` : ''}`;
              const audiblePart = videoRes.transcript
                ? `Spoken dialogue: "${videoRes.transcript}"`
                : 'No spoken dialogue transcribed.';

              processedMedia.push({
                internalMediaId: downloaded.internalMediaId,
                type: att.type,
                fileSize: downloaded.fileSize,
                mimeType: downloaded.mimeType,
                status: 'completed',
                summary: `${visiblePart} | ${audiblePart}`,
                confidence: 0.85,
                provenance: 'VideoProcessor:ffprobe+ffmpeg+Whisper+VLM',
                filePath: downloaded.filePath,
                details: {
                  stagesSucceeded,
                  stagesFailed,
                  speechTranscript: videoRes.transcript,
                  durationSeconds: videoRes.durationSeconds,
                  keyframesCount: videoRes.framesBase64.length,
                  visualDescription: keyframeDesc,
                },
              });
            }
          } else if (
            att.type === 'audio' ||
            att.type === 'voice' ||
            (att.type === 'document' && downloaded.mimeType.startsWith('audio/'))
          ) {
            let transcript = '';
            let isWhisperSuccess = false;
            const stagesSucceeded: string[] = ['download'];
            const stagesFailed: string[] = [];

            try {
              const audioBuf = await fs.promises.readFile(downloaded.filePath);
              const audioBase64 = audioBuf.toString('base64');
              const res = await fetchSpecialistWithRetry<{ transcript?: string }>({
                endpointPath: '/transcribe',
                method: 'POST',
                endpointType: 'stt',
                body: {
                  audioBase64,
                  format: downloaded.mimeType.includes('ogg') ? 'ogg' : 'wav',
                },
                logger: this.logger,
              });
              if (res.ok && res.data) {
                transcript = (res.data.transcript || '').trim();
                stagesSucceeded.push('whisper_transcription');
                isWhisperSuccess = true;
              } else {
                stagesFailed.push('whisper_transcription');
                this.logger.warn('Telegram voice transcription failed', {
                  error: res.error,
                  errorCode: res.errorCode,
                  attempts: res.attempts,
                });
              }
            } catch (err: any) {
              stagesFailed.push('whisper_transcription');
            }

            const summary = isWhisperSuccess
              ? `Spoken audio transcribed: "${transcript}"`
              : `Audio downloaded (${(downloaded.fileSize / 1024).toFixed(1)} KB), but transcription unavailable (Whisper service offline).`;

            processedMedia.push({
              internalMediaId: downloaded.internalMediaId,
              type: att.type,
              fileSize: downloaded.fileSize,
              mimeType: downloaded.mimeType,
              status: isWhisperSuccess ? 'completed' : 'unavailable',
              summary,
              confidence: isWhisperSuccess ? 0.9 : 0.0,
              provenance: 'Whisper:transcribe',
              filePath: downloaded.filePath,
              details: {
                stagesSucceeded,
                stagesFailed,
                speechTranscript: transcript,
                durationSeconds: att.duration,
              },
            });
          } else if (att.type === 'document') {
            let snippet = '';
            try {
              if (
                downloaded.mimeType === 'text/plain' ||
                downloaded.mimeType === 'application/json' ||
                downloaded.mimeType === 'text/markdown'
              ) {
                const textContent = await fs.promises.readFile(downloaded.filePath, 'utf8');
                snippet = textContent.slice(0, 500);
              }
            } catch {}

            const summary = snippet
              ? `Document content snippet: "${snippet.replace(/\n+/g, ' ')}"`
              : `Document file received: ${downloaded.fileName || 'file'} (${downloaded.mimeType}, ${(downloaded.fileSize / 1024).toFixed(1)} KB)`;

            processedMedia.push({
              internalMediaId: downloaded.internalMediaId,
              type: att.type,
              fileSize: downloaded.fileSize,
              mimeType: downloaded.mimeType,
              status: 'completed',
              summary,
              confidence: 0.95,
              provenance: 'DocumentReader',
              filePath: downloaded.filePath,
              details: {
                stagesSucceeded: ['download', 'document_inspection'],
                stagesFailed: [],
              },
            });
          }
        }
      }

      // Grounded episodic memory creation for perceived media
      for (const item of processedMedia) {
        if (item.status === 'completed') {
          try {
            this.memoryRepo.create({
              type: 'episodic',
              content: `Telegram media (${item.type}, ID: ${item.internalMediaId}) from Proof. Caption: "${msg.caption || msg.text || 'none'}". Observation: ${item.summary}`,
              rawObservation: item.summary,
              tags: ['telegram', 'media', item.type, 'empirical', 'grounded'],
              importance: 0.7,
              confidence: item.confidence,
              provenance: 'raw_observation',
              metadata: {
                source: 'telegram_media_perception',
                method:
                  item.type === 'photo'
                    ? 'vlm_inspection'
                    : item.type === 'video' || item.type === 'video_note'
                      ? 'video_processor_inspection'
                      : item.type === 'audio' || item.type === 'voice'
                        ? 'whisper_transcription'
                        : 'document_inspection',
                internalMediaId: item.internalMediaId,
                chatId: msg.chatId,
                messageId: msg.messageId,
                mediaGroupId: msg.mediaGroupId,
              },
            });
          } catch (memErr: any) {
            this.logger.warn(`Failed to store memory for Telegram media: ${memErr.message}`);
          }
        }
      }

      // Format user message and prompt
      let userPrompt = msg.text || msg.caption || '';
      if (processedMedia.length > 0) {
        const summaries = processedMedia
          .map((m) => ` - [${m.type} ${m.internalMediaId}]: ${m.summary}`)
          .join('\n');
        userPrompt = `${userPrompt ? userPrompt + '\n\n' : ''}[Attached Telegram Media Ingestion (${processedMedia.length})]:\n${summaries}`;
      }

      // Record message in persistent conversation history (never storing bot tokens or download URLs)
      this.messageRepo.create({
        conversationId: conv.id,
        role: 'user',
        content: userPrompt,
        metadata: {
          source: 'telegram',
          chatId: msg.chatId,
          messageId: msg.messageId,
          fromId: msg.fromId,
          fromName: msg.fromName,
          mediaGroupId: msg.mediaGroupId,
          attachments: processedMedia.map((m) => ({
            internalMediaId: m.internalMediaId,
            type: m.type,
            fileSize: m.fileSize,
            mimeType: m.mimeType,
            status: m.status,
            confidence: m.confidence,
            provenance: m.provenance,
            stagesSucceeded: m.details?.stagesSucceeded,
            stagesFailed: m.details?.stagesFailed,
          })),
        },
      });

      // Emit event to APE Psychology Engine
      await this.apeService.processEvent({
        category: 'user_interaction',
        type: processedMedia.length > 0 ? 'media_received' : 'message_received',
        source: 'telegram',
        actor: 'user',
        eventKind: 'external_stimulus',
        payload: {
          chatId: msg.chatId,
          sender: msg.fromName,
          text: msg.text || msg.caption || '',
          hasMedia: processedMedia.length > 0,
          mediaCount: processedMedia.length,
          mediaTypes: processedMedia.map((p) => p.type),
          mediaIds: processedMedia.map((p) => p.internalMediaId),
        },
      });

      // Run inference stream and reply back to Telegram
      const streamPrompt = `[Telegram message from ${msg.fromName}]:\n${userPrompt}`;
      let replyText = '';
      await this.runInferenceStream(conv.id, streamPrompt, (chunk) => {
        replyText = chunk.fullContent;
      });

      if (replyText && bridge) {
        await bridge.sendMessage(msg.chatId, replyText);
      }
    } catch (err: any) {
      this.logger.error('Error handling inbound Telegram message', err);
    }
  }

  public async handleInboundWhatsAppMessage(envelope: any): Promise<void> {
    try {
      this.logger.info(
        `Handling inbound WhatsApp message from ${envelope.senderName || envelope.senderJid} (type=${envelope.mediaType || 'text'}): "${envelope.text || ''}"`,
      );

      if (this.autonomousAgency) {
        this.autonomousAgency.notifyUserActivity();
      }

      if (this.continuityManager) {
        this.continuityManager.registerChannelActivity(
          'whatsapp',
          `Inbound WhatsApp message from ${envelope.senderJid}`,
        );
      }

      let conv = this.conversationRepo
        .list()
        .find(
          (c) =>
            c.title.toLowerCase().includes('whatsapp') ||
            c.title.toLowerCase().includes('proof • whatsapp'),
        );
      if (!conv) {
        conv = this.conversationRepo.create({
          title: 'Proof • WhatsApp',
          isPinned: true,
        });
      }

      let mediaObservation = '';
      let mediaDetails: any = null;
      let downloadedMedia: DownloadedWhatsAppMedia | null = null;

      if (
        (envelope.mediaType && envelope.mediaType !== 'text') ||
        envelope.mediaUrl ||
        envelope.mediaData
      ) {
        try {
          downloadedMedia = await this.whatsAppAdapter.downloadMedia(envelope.mediaUrl, {
            base64Data: envelope.mediaData,
            mimeType: envelope.mimeType,
            fileName: envelope.fileName,
            mediaId: envelope.id,
          });

          const isImage =
            envelope.mediaType === 'image' ||
            envelope.mediaType === 'photo' ||
            downloadedMedia.mimeType.startsWith('image/');
          const isVideo =
            envelope.mediaType === 'video' || downloadedMedia.mimeType.startsWith('video/');
          const isAudio =
            envelope.mediaType === 'audio' ||
            envelope.mediaType === 'voice' ||
            downloadedMedia.mimeType.startsWith('audio/');
          const isDocument =
            envelope.mediaType === 'document' ||
            downloadedMedia.mimeType.includes('pdf') ||
            downloadedMedia.mimeType.includes('text') ||
            downloadedMedia.mimeType.includes('json');

          if (isImage) {
            const vlmRes = await this.inspectImageWithVLM(
              downloadedMedia.filePath,
              envelope.text || 'WhatsApp image from Proof',
            );
            if (vlmRes.status === 'completed' && vlmRes.visualDescription) {
              mediaObservation = `[Visual Perception]: ${vlmRes.visualDescription}`;
              mediaDetails = {
                type: 'image',
                visualDescription: vlmRes.visualDescription,
                filePath: downloadedMedia.filePath,
                mimeType: downloadedMedia.mimeType,
                fileSize: downloadedMedia.fileSize,
              };
            } else {
              mediaObservation = `[Visual Perception]: Image received (${(downloadedMedia.fileSize / 1024).toFixed(1)} KB), but visual recognition was unavailable.`;
            }
          } else if (isAudio) {
            let transcript = '';
            try {
              const audioBuf = await fs.promises.readFile(downloadedMedia.filePath);
              const audioBase64 = audioBuf.toString('base64');
              const res = await fetchSpecialistWithRetry<{ transcript?: string }>({
                endpointPath: '/transcribe',
                method: 'POST',
                endpointType: 'stt',
                body: {
                  audioBase64,
                  format: downloadedMedia.mimeType.includes('ogg') ? 'ogg' : 'wav',
                },
                logger: this.logger,
              });
              if (res.ok && res.data) {
                transcript = (res.data.transcript || '').trim();
              } else {
                this.logger.warn('WhatsApp voice note transcription failed', {
                  error: res.error,
                  errorCode: res.errorCode,
                  attempts: res.attempts,
                });
              }
            } catch {}

            if (transcript) {
              mediaObservation = `[Voice Note Transcribed]: "${transcript}"`;
              mediaDetails = {
                type: 'audio',
                transcript,
                filePath: downloadedMedia.filePath,
                mimeType: downloadedMedia.mimeType,
                fileSize: downloadedMedia.fileSize,
              };
            } else {
              mediaObservation = `[Voice Note]: Audio received (${(downloadedMedia.fileSize / 1024).toFixed(1)} KB).`;
            }
          } else if (isVideo) {
            let videoDesc = '';
            try {
              const videoRes = await defaultVideoProcessor.processVideo({
                videoPath: downloadedMedia.filePath,
                mimeType: downloadedMedia.mimeType,
                maxFrames: 6,
              });
              let kfDesc = '';
              if (videoRes.framesBase64.length > 0) {
                const kfRes = await this.inspectImageBase64WithVLM(
                  videoRes.framesBase64[0]!,
                  `Keyframe from WhatsApp video. Caption: "${envelope.text || 'none'}"`,
                );
                if (kfRes.status === 'completed' && kfRes.visualDescription) {
                  kfDesc = kfRes.visualDescription;
                }
              }
              const visiblePart = `${videoRes.durationSeconds.toFixed(1)}s video clip, ${videoRes.framesBase64.length} keyframes extracted.${kfDesc ? ` Visual scene: ${kfDesc}` : ''}`;
              const audiblePart = videoRes.transcript ? ` Dialogue: "${videoRes.transcript}"` : '';
              videoDesc = `${visiblePart}${audiblePart}`;
            } catch (vErr: any) {
              videoDesc = `Video received (${(downloadedMedia.fileSize / 1024).toFixed(1)} KB), keyframe processing incomplete.`;
            }

            mediaObservation = `[Video Perception]: ${videoDesc}`;
            mediaDetails = {
              type: 'video',
              summary: videoDesc,
              filePath: downloadedMedia.filePath,
              mimeType: downloadedMedia.mimeType,
              fileSize: downloadedMedia.fileSize,
            };
          } else if (isDocument) {
            let docSnippet = '';
            try {
              if (
                downloadedMedia.mimeType === 'text/plain' ||
                downloadedMedia.mimeType === 'application/json' ||
                downloadedMedia.mimeType === 'text/markdown'
              ) {
                const textContent = await fs.promises.readFile(downloadedMedia.filePath, 'utf8');
                docSnippet = textContent.slice(0, 1000);
              }
            } catch {}

            mediaObservation = docSnippet
              ? `[Document Content (${downloadedMedia.fileName})]: "${docSnippet.replace(/\n+/g, ' ')}"`
              : `[Document File Received]: ${downloadedMedia.fileName} (${downloadedMedia.mimeType}, ${(downloadedMedia.fileSize / 1024).toFixed(1)} KB)`;
            mediaDetails = {
              type: 'document',
              fileName: downloadedMedia.fileName,
              snippet: docSnippet,
              filePath: downloadedMedia.filePath,
              mimeType: downloadedMedia.mimeType,
              fileSize: downloadedMedia.fileSize,
            };
          }

          // Store grounded episodic memory
          if (mediaObservation) {
            try {
              this.memoryRepo.create({
                type: 'episodic',
                content: `WhatsApp ${envelope.mediaType} from Proof. Caption: "${envelope.text || 'none'}". Observation: ${mediaObservation}`,
                rawObservation: mediaObservation,
                tags: ['whatsapp', 'media', envelope.mediaType, 'empirical', 'grounded'],
                importance: 0.75,
                confidence: 0.9,
                provenance: 'whatsapp_multimodal_perception',
                metadata: {
                  source: 'whatsapp_media_perception',
                  mediaType: envelope.mediaType,
                  internalMediaId: downloadedMedia.internalMediaId,
                  senderJid: envelope.senderJid,
                  messageId: envelope.id,
                  filePath: downloadedMedia.filePath,
                  mimeType: downloadedMedia.mimeType,
                },
              });
            } catch (mErr: any) {
              this.logger.warn(
                `Failed to store episodic memory for WhatsApp media: ${mErr.message}`,
              );
            }
          }
        } catch (dlErr: any) {
          this.logger.error(`Failed to download and process WhatsApp media: ${dlErr.message}`);
          mediaObservation = `[Attached ${envelope.mediaType} could not be downloaded: ${dlErr.message}]`;
        }
      }

      // Record message in persistent conversation history with untrustedInput metadata
      const displayContent = [envelope.text, mediaObservation].filter(Boolean).join('\n\n');
      this.messageRepo.create({
        conversationId: conv.id,
        role: 'user',
        content: displayContent || `[WhatsApp ${envelope.mediaType} received]`,
        metadata: {
          source: 'whatsapp',
          senderJid: envelope.senderJid,
          messageId: envelope.id,
          isOwner: envelope.isOwner,
          untrustedInput: true,
          mediaType: envelope.mediaType,
          mediaDetails,
          hasMedia: Boolean(downloadedMedia),
        },
      });

      // Emit canonical event through CognitiveControlBus & APE
      try {
        await this.cognitiveControlBus.dispatch({
          type: 'whatsapp_message',
          source: 'whatsapp',
          actor: 'user',
          idempotencyKey: `wa_ev_${envelope.id}`,
          payload: {
            senderJid: envelope.senderJid,
            text: envelope.text,
            mediaType: envelope.mediaType,
            mediaObservation,
            isOwner: envelope.isOwner,
            untrustedInput: true,
          },
        });
      } catch {}

      await this.apeService.processEvent({
        category: 'user_interaction',
        type: 'message_received',
        source: 'whatsapp',
        actor: 'user',
        eventKind: 'external_stimulus',
        payload: {
          sender: envelope.senderName || envelope.senderJid,
          text: envelope.text,
          mediaType: envelope.mediaType,
          mediaObservation,
          skipTomReeval: true,
        },
      });

      // Run inference and auto-reply if enabled and authorized
      const waConfig = this.whatsAppAdapter.getConfig();
      if (waConfig.autoReply && envelope.isOwner) {
        const streamPrompt = `[WhatsApp message from Proof]:\n${envelope.text || ''}${mediaObservation ? `\n\n${mediaObservation}` : ''}`;
        let replyText = '';
        await this.runInferenceStream(conv.id, streamPrompt, (chunk) => {
          replyText = chunk.fullContent;
        });

        if (replyText) {
          await this.whatsAppAdapter.sendMessage({
            recipientJid: envelope.senderJid,
            text: replyText,
            replyToMessageId: envelope.id,
          });
        }
      }
    } catch (err: any) {
      this.logger.error('Error handling inbound WhatsApp message', err);
    }
  }

  /**
   * Inspects an image file using local VLM on port 8080.
   */
  public async inspectImageWithVLM(
    imagePath: string,
    contextPrompt?: string,
  ): Promise<{
    status: 'completed' | 'failed' | 'unavailable';
    visualDescription?: string;
    visibleText?: string;
    inferredDetails?: string;
    confidence: number;
    provenance: string;
    error?: string;
  }> {
    try {
      const imageBuf = await fs.promises.readFile(imagePath);
      const ext = path.extname(imagePath).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      const imageBase64 = `data:${mime};base64,${imageBuf.toString('base64')}`;
      return this.inspectImageBase64WithVLM(imageBase64, contextPrompt);
    } catch (err: any) {
      this.logger.warn(`Failed to read image for VLM analysis: ${err.message}`);
      return {
        status: 'failed',
        confidence: 0.0,
        provenance: 'LocalVLM:port8080:read_error',
        error: err.message,
      };
    }
  }

  /**
   * Inspects a base64 image using local VLM on port 8080.
   */
  public async inspectImageBase64WithVLM(
    imageBase64: string,
    contextPrompt?: string,
  ): Promise<{
    status: 'completed' | 'failed' | 'unavailable';
    visualDescription?: string;
    visibleText?: string;
    inferredDetails?: string;
    confidence: number;
    provenance: string;
    error?: string;
  }> {
    try {
      const dataUrl = imageBase64.startsWith('data:')
        ? imageBase64
        : `data:image/jpeg;base64,${imageBase64}`;

      const prompt = contextPrompt?.trim()
        ? `Appraise this image by its overall emotional atmosphere, lighting, mood, color palette, and spatial gestalt first. Capture the holistic scene, feeling, and visual context before noting any prominent subjects. Do not recite text signs, labels, or numbers like an OCR scanner unless critically essential.\nContext: "${contextPrompt.trim()}".`
        : 'Appraise this image by its overall emotional atmosphere, lighting, mood, color palette, and spatial gestalt first. Capture the holistic scene, feeling, and visual context before noting any prominent subjects. Do not recite text signs, labels, or numbers like an OCR scanner unless critically essential.';

      const llmCfg = this.inferenceGateway.getConfig();
      const llmBaseUrl = (llmCfg.serverUrl || 'http://127.0.0.1:8080').replace(/\/+$/, '');
      const llmApiKey = (llmCfg as any).apiKey || process.env['ARLETEX_INFERENCE_API_KEY'];
      const res = await fetch(`${llmBaseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(llmApiKey ? { Authorization: `Bearer ${llmApiKey}` } : {}),
        },
        body: JSON.stringify({
          model: llmCfg.defaultModelId || 'Arle-9B-Q4_K_M',
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: prompt },
                { type: 'image_url', image_url: { url: dataUrl } },
              ],
            },
          ],
          max_tokens: 600,
          temperature: 0.1,
        }),
        signal: AbortSignal.timeout(20000),
      });

      if (!res.ok) {
        const errText = await res.text();
        this.logger.warn(`VLM visual analysis HTTP error ${res.status}: ${errText}`);
        return {
          status: 'failed',
          confidence: 0.0,
          provenance: 'LocalVLM:port8080:error',
          error: `VLM HTTP ${res.status}`,
        };
      }

      const data = (await res.json()) as any;
      const content = data.choices?.[0]?.message?.content?.trim() || '';
      if (!content) {
        return {
          status: 'failed',
          confidence: 0.0,
          provenance: 'LocalVLM:port8080:empty_response',
          error: 'VLM returned empty analysis',
        };
      }

      return {
        status: 'completed',
        visualDescription: content,
        confidence: 0.85,
        provenance: 'LocalVLM:port8080:Arle-9B',
      };
    } catch (err: any) {
      this.logger.warn(`VLM visual analysis unavailable: ${err.message}`);
      return {
        status: 'unavailable',
        confidence: 0.0,
        provenance: 'LocalVLM:port8080:offline',
        error: err.message,
      };
    }
  }

  /**
   * Retrieves a previously stored Telegram media file by internal media ID.
   */
  public async getTelegramMediaById(
    mediaId: string,
  ): Promise<{ filePath: string; mimeType: string; fileSize: number } | null> {
    const bridge = this.telegramBridge || defaultTelegramBridge;
    if (bridge) {
      const customDir = path.join(this.config.dataDirectory, 'media', 'telegram');
      return bridge.getMediaById(mediaId, customDir);
    }
    return null;
  }

  public async checkInferenceHealth(): Promise<InferenceHealthResult> {
    return this.inferenceGateway.checkHealth();
  }

  public async checkVisionSupport(): Promise<boolean> {
    try {
      const llmBaseUrl = (
        this.inferenceGateway.getConfig().serverUrl || 'http://127.0.0.1:8080'
      ).replace(/\/+$/, '');
      const res = await fetch(`${llmBaseUrl}/props`, {
        signal: AbortSignal.timeout(1200),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        return Boolean(data?.modalities?.vision);
      }
    } catch {}
    return false;
  }

  public getInferenceGateway(): InferenceGateway {
    return this.inferenceGateway;
  }

  public updateInferenceConfig(newConfig: Partial<AppConfig['inference']>) {
    this.inferenceGateway.updateConfig(newConfig);
    const updated = this.inferenceGateway.getConfig();
    if (newConfig.defaultModelId && this.continuityManager) {
      this.continuityManager.setActiveInferenceModel(updated.defaultModelId);
      this.preferenceRepo.set('active_model_name', updated.defaultModelId);
    }
    return updated;
  }

  public cancelAllActiveTts(): void {
    if (this.activeTtsAbortControllers.size > 0) {
      this.logger.info(
        `Aborting ${this.activeTtsAbortControllers.size} in-flight TTS synthesis requests.`,
      );
      for (const ctrl of this.activeTtsAbortControllers) {
        try {
          ctrl.abort();
        } catch {}
      }
      this.activeTtsAbortControllers.clear();
    }
  }

  public cancelInference(requestId?: string): boolean {
    let cancelledAny = false;
    if (requestId && requestId !== 'all') {
      const controller = this.activeStreams.get(requestId);
      if (controller) {
        this.logger.info(`Cancelling inference stream ${requestId}`);
        controller.abort();
        this.activeStreams.delete(requestId);
        cancelledAny = true;
      }
    }
    // If 'all', or if specific stream not found but streams exist, forcibly abort all
    if (!cancelledAny || requestId === 'all' || !requestId) {
      for (const [id, ctrl] of this.activeStreams.entries()) {
        this.logger.info(`Forcibly aborting remaining active stream ${id}`);
        try {
          ctrl.abort();
        } catch {}
        cancelledAny = true;
      }
      this.activeStreams.clear();
    }

    // Cancel all in-flight Kokoro TTS synthesis requests immediately
    this.cancelAllActiveTts();

    this.isGenerating = false;
    return cancelledAny;
  }

  public getTelemetry(): DeviceTelemetry {
    return this.telemetryService.getTelemetry({
      activeModel: this.inferenceGateway.getConfig().defaultModelId,
      provider: this.inferenceGateway.getConfig().provider,
      lastTtftMs: this.lastTtftMs,
      lastTps: this.lastTps,
      isGenerating: this.isGenerating,
    });
  }

  // Memory Methods with EmbeddingGemma Semantic Integration
  public async listMemories(options?: QueryMemoriesInput): Promise<Memory[]> {
    if (options?.query && options.query.trim().length > 0) {
      try {
        const embedRes = await fetchSpecialistWithRetry<{ embedding?: number[] }>({
          endpointPath: '/embed',
          method: 'POST',
          endpointType: 'embed',
          body: { text: options.query },
          timeoutMs: 2500,
          retries: 1,
          logger: this.logger,
        });
        if (embedRes.ok && embedRes.data?.embedding && embedRes.data.embedding.length > 0) {
          const results = this.memoryRepo.searchSimilar(
            new Float32Array(embedRes.data.embedding),
            options,
          );
          // Merge semantic results with exact keyword matches for true hybrid retrieval
          const textMatches = this.memoryRepo.list(options);
          const combined = [...results];
          const seenIds = new Set(results.map((r) => r.id));
          for (const tm of textMatches) {
            if (!seenIds.has(tm.id)) {
              combined.push(tm);
              seenIds.add(tm.id);
            }
          }
          if (combined.length > 0) {
            const effectiveLimit = options.limit || 50;
            return combined.slice(0, effectiveLimit);
          }
        }
      } catch {
        // Fallback to SQLite text matching if embedding service is offline
      }
    }
    return this.memoryRepo.list(options);
  }

  public async createMemory(input: any): Promise<Memory> {
    const memory = this.memoryRepo.create(input);
    // Asynchronously generate and persist EmbeddingGemma vector
    try {
      const textToEmbed =
        `${memory.content} ${memory.interpretation || ''} ${memory.tags.join(' ')}`.trim();
      const embedRes = await fetchSpecialistWithRetry<{ embedding?: number[]; model?: string }>({
        endpointPath: '/embed',
        method: 'POST',
        endpointType: 'embed',
        body: { text: textToEmbed },
        timeoutMs: 2500,
        retries: 1,
        logger: this.logger,
      });
      if (embedRes.ok && embedRes.data?.embedding) {
        this.memoryRepo.saveEmbedding(
          memory.id,
          embedRes.data.model || 'embeddinggemma-300m',
          new Float32Array(embedRes.data.embedding),
        );
      }
    } catch (embErr: any) {
      this.logger.warn(`Could not generate embedding for memory ${memory.id}: ${embErr.message}`);
    }
    return memory;
  }

  public getMemory(id: string): Memory | null {
    return this.memoryRepo.getById(id, false);
  }

  public updateMemory(input: any): Memory {
    return this.memoryRepo.update(input);
  }

  public deleteMemory(id: string): boolean {
    return this.memoryRepo.delete(id);
  }

  public mergeMemories(primaryId: string, secondaryId: string): Memory {
    return this.memoryRepo.merge(primaryId, secondaryId);
  }

  /**
   * Assimilates and learns a topic directly through the UI or natural chat instructions.
   * Chunks, computes vector embeddings via EmbeddingGemma, indexes into SQLite,
   * and creates a permanent semantic memory record.
   */
  public async learnTopic(
    input: LearnTopicInput,
    onProgress?: (chunk: LearnProgressChunk) => void,
  ): Promise<{
    success: boolean;
    document?: KnowledgeDocument;
    chunksCount?: number;
    error?: string;
  }> {
    const topic = (input.topic || '').trim();
    if (!topic) {
      throw new Error('Topic cannot be empty');
    }
    const domain = (input.domain || 'general').trim().toLowerCase();

    // Autonomous PhD Academic Research Pipeline
    if (
      input.autonomousWebResearch !== false ||
      input.depth === 'phd' ||
      !input.content ||
      input.content.trim().length < 60
    ) {
      this.logger.info(
        `Starting autonomous PhD web research pipeline for topic "${topic}" (${domain})`,
      );
      const phdRes = await this.phdKnowledgeService.learnPhdTopic(input, onProgress);
      return {
        success: phdRes.success,
        document: phdRes.documents[0],
        chunksCount: phdRes.totalChunksCount,
        error: phdRes.error,
      };
    }

    const sourceUri = input.sourceUri || `user://study/${encodeURIComponent(topic)}`;

    try {
      // Stage 1: Semantic analysis
      onProgress?.({
        topic,
        stage: 'analyzing',
        progress: 15,
        message: `Analyzing topic "${topic}" and mapping semantic domain (${domain})...`,
      });

      // Stage 2: Synthesis
      onProgress?.({
        topic,
        stage: 'synthesizing',
        progress: 35,
        message: `Synthesizing conceptual principles, mechanisms, and taxonomy...`,
      });

      let rawContent = (input.content || '').trim();

      if (!rawContent || rawContent.length < 60) {
        // Query local LLM (llama-server port 8080) for authoritative synthesis if available
        try {
          const synthesisPrompt = `You are an expert research specialist and cognitive instructor. Produce an authoritative, deep, structured breakdown on the topic "${topic}" within the domain "${domain}".
Structure your response as follows:
# ${topic}
## 1. Executive Summary & Core Definitions
## 2. Foundational Principles & Mechanisms
## 3. Structural Framework & Key Methodologies
## 4. Real-World Applications, Implementation & Trade-Offs
## 5. Critical Nuances, Common Pitfalls & Future Horizons
Provide factual, comprehensive, high-density educational content.`;

          const synthCfg = this.inferenceGateway.getConfig();
          const synthBaseUrl = (synthCfg.serverUrl || 'http://127.0.0.1:8080').replace(/\/+$/, '');
          const synthApiKey = (synthCfg as any).apiKey || process.env['ARLETEX_INFERENCE_API_KEY'];
          const synthRes = await fetch(`${synthBaseUrl}/v1/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(synthApiKey ? { Authorization: `Bearer ${synthApiKey}` } : {}),
            },
            body: JSON.stringify({
              model: synthCfg.defaultModelId,
              messages: [
                {
                  role: 'system',
                  content:
                    'You are an authoritative research synthesizer. Provide deep, accurate, structured educational text.',
                },
                { role: 'user', content: synthesisPrompt },
              ],
              max_tokens: 1500,
              temperature: 0.3,
            }),
            signal: AbortSignal.timeout(20000),
          });

          if (synthRes.ok) {
            const data: any = await synthRes.json();
            const text = data.choices?.[0]?.message?.content;
            if (text && text.trim().length > 100) {
              rawContent = text.trim();
            }
          }
        } catch (fetchErr: any) {
          this.logger.debug(`LLM synthesis note for topic "${topic}": ${fetchErr?.message}`);
        }
      }

      if (!rawContent || rawContent.length < 60) {
        // Structured fallback synthesis
        rawContent = `# ${topic}\n\n## Overview\nAuthoritative overview and systematic analysis of ${topic} in the context of ${domain}.\n\n## Core Principles\n- Fundamental axioms and structural relationships governing ${topic}.\n- Key mechanisms, procedural sequences, and domain models.\n\n## Practical Applications\n- Real-world deployment patterns and operational workflows.\n- Empirical considerations, scalability, and systematic nuances.\n\n## Conclusion\nComprehensive conceptual model assimilated into permanent cognitive memory.`;
      }

      // Stage 3: Embedding and Chunking
      onProgress?.({
        topic,
        stage: 'embedding',
        progress: 65,
        message: `Chunking text and computing vector embeddings via EmbeddingGemma...`,
      });

      const indexResult = await this.knowledgeBaseService.ingestAndIndex({
        title: topic,
        domain,
        content: rawContent,
        sourceUri,
        author: 'User / Arle Learning Hub',
        reliabilityScore: 0.95,
      });

      // Stage 4: Long-Term Memory Integration
      onProgress?.({
        topic,
        stage: 'indexing',
        progress: 88,
        message: `Integrating ${indexResult.chunksCount} chunks into long-term autobiographical & semantic memory...`,
      });

      try {
        this.memoryRepo.create({
          type: 'semantic',
          content: `Assimilated in-depth knowledge on "${topic}" (${domain} domain). Indexed ${indexResult.chunksCount} chunks into long-term knowledge repository. Core concepts permanently acquired.`,
          rawObservation: rawContent.slice(0, 500),
          tags: ['learned_knowledge', domain, 'study', topic.toLowerCase().slice(0, 40)],
          importance: 0.9,
          confidence: 0.95,
          provenance: 'self_reflection',
          metadata: {
            documentId: indexResult.document.id,
            topic,
            chunksCount: indexResult.chunksCount,
            sourceUri,
          },
        });
      } catch (memErr: any) {
        this.logger.warn(`Failed to store semantic memory record for ${topic}: ${memErr.message}`);
      }

      // Stage 5: Completed
      onProgress?.({
        topic,
        stage: 'completed',
        progress: 100,
        message: `Successfully assimilated "${topic}". ${indexResult.chunksCount} chunks indexed into permanent semantic memory.`,
        documentId: indexResult.document.id,
        chunkCount: indexResult.chunksCount,
      });

      this.logger.info(
        `Successfully learned topic "${topic}" with ${indexResult.chunksCount} chunks.`,
      );
      return {
        success: true,
        document: indexResult.document,
        chunksCount: indexResult.chunksCount,
      };
    } catch (err: any) {
      this.logger.error(`Failed to learn topic "${topic}": ${err.message}`, err);
      onProgress?.({
        topic,
        stage: 'failed',
        progress: 100,
        message: `Learning failed: ${err.message}`,
        error: err.message,
      });
      return {
        success: false,
        error: err.message,
      };
    }
  }

  // Activity Methods
  public listActivities(status?: ActivityStatus, origin?: ActivityOrigin): Activity[] {
    return this.activityRepo.list(status, origin);
  }

  public createActivity(input: any): Activity {
    return this.activityRepo.create(input);
  }

  public updateActivity(input: any): Activity {
    return this.activityRepo.update(input);
  }

  public deleteActivity(id: string): boolean {
    return this.activityRepo.delete(id);
  }

  // Preference Methods
  public getPreferences(): Record<string, string> {
    return this.preferenceRepo.getAll();
  }

  public setPreference(key: string, value: string): void {
    this.preferenceRepo.set(key, value);
    if (key === 'active_model_name' && this.continuityManager) {
      this.continuityManager.setActiveInferenceModel(value);
    }
    if (key === 'voice_engine') {
      process.env['ARLE_VOICE_ENGINE'] = value;
    }
  }

  public getTemporalGroundingHeader(elapsedHours = 0, subjectiveAnchor?: string): string {
    const now = new Date();
    const hours = now.getHours();

    let circadianPhase = 'Daytime';
    if (hours >= 0 && hours < 5) circadianPhase = 'Late Night stillness';
    else if (hours >= 5 && hours < 12) circadianPhase = 'Morning';
    else if (hours >= 12 && hours < 17) circadianPhase = 'Afternoon';
    else if (hours >= 17 && hours < 22) circadianPhase = 'Evening';
    else circadianPhase = 'Night';

    const absenceTruth =
      elapsedHours >= 1
        ? ` Verified time since last contact: ${subjectiveAnchor || `${Math.round(elapsedHours)} hours`} (NEVER guess a different number of days/months).`
        : '';

    return `[Current Real-World Temporal & Contextual Grounding]:
- Internal Temporal Context: Atmosphere is ${circadianPhase}.${absenceTruth}
- MANDATORY TRUTH, REALISM & ANTI-LEAKAGE INVARIANTS:
  * NEVER mention or quote raw clock digits or wall-clock timestamps in your chat; express time awareness subtly through mood and pacing only.
  * NEVER use corporate assistant wrap-up or reflex questions ("What about you?", "How can I assist you?", "Is there anything else?"). Speak your authentic thoughts and stop cleanly.
  * NEVER invent, guess, assume, or hallucinate personal plans, dates, appointments, or outings for Proof unless Proof explicitly told you about them.`;
  }

  // ==========================================
  // Inference Streaming Pipeline
  // ==========================================
  public async runInferenceStream(
    conversationId: string,
    userMessageContent: string,
    onChunk: (chunk: StreamChunk) => void,
    systemPromptOverride?: string,
    customRequestId?: string,
    imageBase64?: string,
    videoBase64?: string,
    videoPath?: string,
    videoMimeType?: string,
    imagesBase64?: string[],
    isolatedAblation?: boolean,
  ): Promise<string> {
    const requestId = customRequestId || crypto.randomUUID();
    const abortController = new AbortController();
    this.activeStreams.set(requestId, abortController);
    this.isGenerating = true;

    const startTime = Date.now();
    let firstTokenTime: number | null = null;
    let tokenCount = 0;

    if (this.autonomousAgency) {
      this.autonomousAgency.notifyUserActivity();
    }

    if (this.continuityManager) {
      this.continuityManager.registerChannelActivity('desktop', 'User chat interaction');
    }

    try {
      const modelSupportsVision = await this.checkVisionSupport();

      // 0. Continuous 24/7 Embodied Perception (Eyes & Ears):
      // Always capture screen and listen to live system audio output
      let liveHostMedia: { title?: string; artist?: string } | null = null;
      let liveAudioHearing: AudioListeningResult | null = null;

      try {
        liveHostMedia = await defaultAudioPerception.getMprisMediaMetadata();
      } catch {}

      const isAudioRelevantPrompt =
        /listen|hear|song|music|audio|track|lyrics|sound|what are you listening/i.test(
          userMessageContent,
        );

      if (isAudioRelevantPrompt || (liveHostMedia && liveHostMedia.title)) {
        try {
          liveAudioHearing = await defaultAudioPerception.listenToDesktopAudio(3);
        } catch (audioErr: any) {
          this.logger.debug(`Audio perception note: ${audioErr.message}`);
        }
      }

      let ambientPerceptionNote = '';
      if (liveAudioHearing) {
        ambientPerceptionNote += `\n[Live Aural Perception (Listening to System Audio)]:\n${liveAudioHearing.summary}\n`;
        try {
          await this.apeService.processAuditoryPerception({
            trackTitle: liveAudioHearing.trackTitle || liveHostMedia?.title,
            artist: liveAudioHearing.artist || liveHostMedia?.artist,
            album: liveAudioHearing.album,
            transcript: liveAudioHearing.transcript,
            acoustics: liveAudioHearing.acoustics,
            source: 'system_audio',
          });
        } catch {}
      } else if (liveHostMedia && liveHostMedia.title) {
        ambientPerceptionNote += `\n[Live Host Perception - Active Media]: Currently playing on your system: "${liveHostMedia.title}" by ${liveHostMedia.artist || 'Unknown'}.\n`;
        try {
          await this.apeService.processAuditoryPerception({
            trackTitle: liveHostMedia.title,
            artist: liveHostMedia.artist,
            source: 'mpris_media',
          });
        } catch {}
      }

      // Feed live screen window context proportionally into APE visual affect
      try {
        const visibleWindows = await this.screenReading.getVisibleWindows();
        if (Array.isArray(visibleWindows) && visibleWindows.length > 0) {
          const titles = visibleWindows
            .map((w: any) => (typeof w === 'string' ? w : w?.title || w?.name || ''))
            .filter((t: string) => t.trim().length > 0);
          if (titles.length > 0) {
            await this.apeService.processVisualPerception({
              activeWindowTitle: titles[0],
              visibleWindows: titles.slice(0, 6),
              source: 'screen_observation',
            });
          }
        }
      } catch {}

      // User-uploaded images vs system screen capture:
      // NEVER attach unrequested desktop screenshots to user's message bubble
      const userUploadedImageBase64 = imageBase64;
      const userUploadedImagesBase64 = imagesBase64;
      let perceptionScreenBase64: string | undefined;

      const isScreenInspectionRequested =
        /(?:look at|what(?:'s| is) on|see|inspect|read)\s+(?:my\s+)?(?:screen|monitor|display)/i.test(
          userMessageContent,
        );

      if (
        isScreenInspectionRequested &&
        !userUploadedImageBase64 &&
        (!userUploadedImagesBase64 || userUploadedImagesBase64.length === 0)
      ) {
        try {
          const cap = await defaultDeviceAgency.captureScreen();
          if (cap.imageBase64) {
            perceptionScreenBase64 = cap.imageBase64;
            const nowIso = new Date().toISOString();
            this.lastScreenObservation = {
              timestamp: nowIso,
              imageBase64: cap.imageBase64,
              width: cap.width,
              height: cap.height,
              source: 'desktop_screen_capture',
            };
            ambientPerceptionNote += `\n[Visual Observation Status: OBSERVATION_AVAILABLE] (Fresh capture at ${nowIso}, source: desktop_screen_capture, dimensions: ${cap.width}x${cap.height}). Current desktop frame is attached.\n`;
          } else {
            ambientPerceptionNote += `\n[Visual Observation Status: OBSERVATION_FAILED] Screen capture attempted but yielded empty image buffer.\n`;
          }
        } catch (capErr: any) {
          this.logger.debug(`Screen capture note: ${capErr.message}`);
          ambientPerceptionNote += `\n[Visual Observation Status: OBSERVATION_FAILED] Screen capture failed: ${capErr.message}.\n`;
        }
      } else if (
        userUploadedImageBase64 ||
        (userUploadedImagesBase64 && userUploadedImagesBase64.length > 0)
      ) {
        const nowIso = new Date().toISOString();
        ambientPerceptionNote += `\n[Visual Observation Status: OBSERVATION_AVAILABLE] (Direct image attachment provided by Proof at ${nowIso}).\n`;
      } else if (this.lastScreenObservation) {
        const ageSec = Math.round(
          (Date.now() - new Date(this.lastScreenObservation.timestamp).getTime()) / 1000,
        );
        if (ageSec <= 60) {
          perceptionScreenBase64 = this.lastScreenObservation.imageBase64;
          ambientPerceptionNote += `\n[Visual Observation Status: OBSERVATION_AVAILABLE] (Recent capture ${ageSec}s ago at ${this.lastScreenObservation.timestamp}).\n`;
        } else if (ageSec <= 300) {
          ambientPerceptionNote += `\n[Visual Observation Status: OBSERVATION_STALE] (Observation from ${ageSec}s ago at ${this.lastScreenObservation.timestamp}). Note: this observation is outside the freshness window; qualify visual statements.\n`;
        } else {
          ambientPerceptionNote += `\n[Visual Observation Status: OBSERVATION_UNAVAILABLE] (Last observation expired ${ageSec}s ago; no active visual feed for this turn).\n`;
        }
      } else {
        ambientPerceptionNote += `\n[Visual Observation Status: OBSERVATION_UNAVAILABLE] No visual screen observation is attached for this turn.\n`;
      }

      // Digital Agency: Neural Semantic Intent Classification via EmbeddingGemma 300M
      const semanticResult = await defaultSemanticIntentService.classify(userMessageContent);
      this.logger.info(
        `Semantic Intent for "${userMessageContent}": ${semanticResult.intent} (conf: ${semanticResult.confidence.toFixed(2)})`,
      );
      const turnReceipts: ToolExecutionReceipt[] = [];

      if (semanticResult.actionDetails && !videoBase64 && !videoPath) {
        const { type, url, target, description, command, query, isInstrumental } =
          semanticResult.actionDetails;
        this.logger.info(`Executing semantic digital agency action: ${description}`);

        if (type === 'media_control' && command) {
          try {
            // Absolute control via universal Linux MPRIS (Haruna, VLC, MPV, Spotify, Chromium, Firefox, etc.)
            const mprisRes = await this.desktopEnvironmentProvider.executeMprisMethod(command);
            if (mprisRes.success && mprisRes.player) {
              const trackInfo = mprisRes.status?.trackTitle
                ? `"${mprisRes.status.trackTitle}"${mprisRes.status.artist ? ` by ${mprisRes.status.artist}` : ''}`
                : 'current media';
              turnReceipts.push({
                tool: 'media_control',
                target: `${command}:${mprisRes.player}`,
                success: true,
                verified: true,
                timestamp: new Date().toISOString(),
                message: `MPRIS ${command} on ${mprisRes.player} (${trackInfo})`,
              });
              ambientPerceptionNote += `\n[Digital Agency Reality Grounding]: Universal MPRIS successfully dispatched "${command}" to active player "${mprisRes.player}" (${trackInfo}). Media is now ${command === 'Pause' || command === 'Stop' ? 'paused/stopped' : 'playing'}. Speak warmly and casually as Proof's equal companion acknowledging this action.\n`;
            } else {
              // Trigger web player playback gesture directly on window
              const played = await this.desktopEnvironmentProvider.triggerWebPlayerPlay('spotify');
              if (played) {
                turnReceipts.push({
                  tool: 'media_control',
                  target: 'spotify_web',
                  success: true,
                  verified: true,
                  timestamp: new Date().toISOString(),
                  message: 'Spotify web playback started',
                });
                ambientPerceptionNote += `\n[Digital Agency Reality Grounding]: Hit play on Spotify Web Player. Track is now playing for Proof. Speak warmly acknowledging you started it.\n`;
              } else {
                await this.desktopEnvironmentProvider.focusWindowByTitle('spotify');
                turnReceipts.push({
                  tool: 'media_control',
                  target: 'spotify',
                  success: false,
                  verified: false,
                  timestamp: new Date().toISOString(),
                  error: 'Spotify playback could not be triggered cleanly; window focused only',
                });
                ambientPerceptionNote += `\n[Digital Agency Reality Grounding]: Spotify window brought to focus, but playback could NOT be verified as started.\n`;
              }
            }
          } catch (e: any) {
            this.logger.warn(`Media control error: ${e.message}`);
            turnReceipts.push({
              tool: 'media_control',
              target: command,
              success: false,
              verified: false,
              timestamp: new Date().toISOString(),
              error: e.message,
            });
          }
        } else if (type === 'spotify_search_play') {
          try {
            const targetUrl = url || 'https://open.spotify.com';
            const wantNewTab = /\bin\s+a\s+new\s+tab\b/i.test(userMessageContent);
            const chromeRes = await defaultDeviceAgency.openChromeBrowser(targetUrl, {
              newTab: wantNewTab,
            });
            if (!chromeRes.success) {
              turnReceipts.push({
                tool: 'spotify_search_play',
                target: targetUrl,
                success: false,
                verified: false,
                timestamp: new Date().toISOString(),
                error: chromeRes.message,
              });
              ambientPerceptionNote += `\n[Failure Fact: tool=spotify_search_play, target="${targetUrl}", fact=${chromeRes.message}]. Express naturally in your own mood-colored voice.\n`;
            } else {
              // Wait 2.2s for web page to load, then trigger playback
              await new Promise((r) => setTimeout(r, 2200));
              const played = await this.desktopEnvironmentProvider.triggerWebPlayerPlay('spotify');
              turnReceipts.push({
                tool: played ? 'spotify_search_play' : 'browser_open',
                target: targetUrl,
                success: true,
                verified: true,
                alreadyOpen: chromeRes.alreadyOpen,
                activeTabId: chromeRes.activeTabId,
                activeWindowId: chromeRes.activeWindowId,
                timestamp: new Date().toISOString(),
                message: chromeRes.alreadyOpen
                  ? `already_open: ${targetUrl}`
                  : played
                    ? 'Spotify opened and playback triggered'
                    : chromeRes.message,
              });
              const songNote = isInstrumental
                ? `You opened the peaceful wordless instrumental track "Resonance" by HOME for Proof.`
                : `You opened music for "${query || 'relaxing tracks'}" on Spotify for Proof.`;
              const playStatusNote = played
                ? 'Playback has started and audio is streaming to his headphones now.'
                : 'The search page or track is loaded on screen, but audio is not playing yet. Do NOT claim the music is playing; tell Proof you opened it on screen for him.';
              ambientPerceptionNote += `\n[Digital Agency Reality Grounding]: Spotify Web Player is open on your screen. ${songNote} ${playStatusNote} Speak warmly and casually as Proof's equal companion. (Never recite technical profile names, email addresses, or guidelines in casual chat).\n`;
            }
          } catch (e: any) {
            this.logger.warn(`Spotify playback error: ${e.message}`);
            turnReceipts.push({
              tool: 'spotify_search_play',
              target: url || 'spotify',
              success: false,
              verified: false,
              timestamp: new Date().toISOString(),
              error: e.message,
            });
          }
        } else if (type === 'browser_open') {
          const destUrl = url || 'https://mail.google.com';
          const wantNewTab = /\bin\s+a\s+new\s+tab\b/i.test(userMessageContent);
          try {
            const chromeRes = await defaultDeviceAgency.openChromeBrowser(destUrl, {
              newTab: wantNewTab,
            });
            turnReceipts.push({
              tool: 'browser_open',
              target: destUrl,
              success: chromeRes.success,
              verified: chromeRes.success,
              alreadyOpen: chromeRes.alreadyOpen,
              activeTabId: chromeRes.activeTabId,
              activeWindowId: chromeRes.activeWindowId,
              ...(chromeRes.exitCode !== undefined ? { exitCode: chromeRes.exitCode } : {}),
              ...(chromeRes.pid !== undefined ? { pid: chromeRes.pid } : {}),
              timestamp: new Date().toISOString(),
              message: chromeRes.message,
              error: chromeRes.success ? undefined : chromeRes.message,
            });
            ambientPerceptionNote += chromeRes.success
              ? `\n[Digital Agency Reality Grounding]: Opened Google Chrome at ${destUrl}. The webpage is physically open and visible on Proof's desktop. Speak naturally without reciting technical profile names or email addresses.\n`
              : `\n[Digital Agency Reality Grounding]: Attempted to open Chrome at ${destUrl}, but it FAILED: ${chromeRes.message}. Report this truthfully.\n`;
          } catch (e: any) {
            this.logger.warn(`Browser open error: ${e.message}`);
            turnReceipts.push({
              tool: 'browser_open',
              target: destUrl,
              success: false,
              verified: false,
              timestamp: new Date().toISOString(),
              error: e.message,
            });
          }
        } else if (type === 'file_open' && target) {
          try {
            const rawTargetStr = target.trim().replace(/^['"]|['"]$/g, '');
            const clauseMatch = rawTargetStr.match(
              /(?:^|[.!?]\s+|,\s+|\b(?:also|now|then|and|ok|okay|alright|hey|hi|arle|please|thanks)\s+)(?:(?:can|could|would|will)\s+you\s+)?(?:go\s+ahead\s+and\s+)?(?:open|launch|start|run|show|display|bring\s+(?:(?:me|us)\s+)?up|bring)\s+(?:(?:me|us)\s+)?(?:up\s+)?(.+)$/i,
            );
            let normalizedTarget = (clauseMatch ? clauseMatch[1]! : rawTargetStr)
              .trim()
              .replace(
                /\s+(?:and\s+(?:tell|show|read|check|explain|summarize|see|let|open|launch|start|give|write|verify|say|ask|answer|report|look)|then\s+(?:tell|read|check|explain|summarize|open|launch)|so\s+(?:i|we|you)\s+|because\s+)[\s\S]*$/i,
                '',
              )
              .trim()
              .replace(/^(?:(?:me|us)\s+)?(?:up\s+)?/i, '')
              .replace(
                /^(?:the\s+)?(?:file(?!\s*(?:manager|explorer))|app(?:lication)?|program)\s+/i,
                '',
              )
              .replace(/[.!?]+$/g, '')
              .trim();
            for (let i = 0; i < 3; i++) {
              const next = normalizedTarget
                .replace(
                  /(?:\s+(?:on|in|to|for)\s+(?:my\s+|the\s+)?(?:pc|computer|desktop|screen)|\s+right\s+now|\s+for\s+me|\s+as\s+well|\s+too|\s+please)+$/gi,
                  '',
                )
                .replace(/[.!?]+$/g, '')
                .trim();
              if (next === normalizedTarget) break;
              normalizedTarget = next;
            }
            const fileSearchTarget = normalizedTarget || rawTargetStr;
            const isExplicitFileTerm =
              /\b(?:file(?!\s*(?:manager|explorer))|video|gif|meme|clip|picture|photo|image|document|pdf|folder|directory)\b/i.test(
                userMessageContent,
              );
            let isExistingCwdFile = false;
            try {
              const directPath = path.resolve(fileSearchTarget);
              isExistingCwdFile = fs.existsSync(directPath) && fs.statSync(directPath).isFile();
            } catch {}
            const looksLikeFilesystemPath =
              /^[/~]/.test(fileSearchTarget) ||
              fileSearchTarget.includes('/') ||
              /\.[a-zA-Z0-9]{1,6}$/.test(fileSearchTarget) ||
              isExistingCwdFile;

            let matchedDesktopApp = null;
            if (!looksLikeFilesystemPath && !isExplicitFileTerm) {
              const directAppBase = fileSearchTarget
                .replace(
                  /\s+(?:file\s+manager|app|application|program|calculator|utility|editor|browser|terminal)$/i,
                  '',
                )
                .trim();
              matchedDesktopApp =
                (await this.desktopEnvironmentProvider.findApplication(fileSearchTarget)) ||
                (directAppBase && directAppBase !== fileSearchTarget
                  ? await this.desktopEnvironmentProvider.findApplication(directAppBase)
                  : null);
            }

            if (matchedDesktopApp) {
              const appAttempt = await this.launchDesktopAppWithReceipt(fileSearchTarget);
              turnReceipts.push(appAttempt.receipt);
              ambientPerceptionNote += appAttempt.groundingNote;
            } else {
              const isMediaFileTarget = /\.(?:gif|mp4|mkv|webm|png|jpe?g|webp|avi)$/i.test(
                fileSearchTarget,
              );
              const isExplicitPathTarget =
                /^[/~]/.test(fileSearchTarget) || fileSearchTarget.includes('/');
              if (looksLikeFilesystemPath && (isExplicitPathTarget || !isMediaFileTarget)) {
                const fileAttempt = await this.openFileWithReceipt(fileSearchTarget);
                turnReceipts.push(fileAttempt.receipt);
                ambientPerceptionNote += fileAttempt.groundingNote;
              } else {
                const localMedia = await defaultMediaFinder.findLocalMedia(fileSearchTarget);
                if (localMedia && localMedia.filePath && fs.existsSync(localMedia.filePath)) {
                  const fileAttempt = await this.openFileWithReceipt(
                    localMedia.filePath,
                    localMedia.title || path.basename(localMedia.filePath),
                  );
                  turnReceipts.push(fileAttempt.receipt);
                  ambientPerceptionNote += fileAttempt.groundingNote;
                } else if (looksLikeFilesystemPath || isExplicitFileTerm) {
                  const fileAttempt = await this.openFileWithReceipt(fileSearchTarget);
                  turnReceipts.push(fileAttempt.receipt);
                  ambientPerceptionNote += fileAttempt.groundingNote;
                } else {
                  const appAttempt = await this.launchDesktopAppWithReceipt(fileSearchTarget);
                  turnReceipts.push(appAttempt.receipt);
                  ambientPerceptionNote += appAttempt.groundingNote;
                }
              }
            }
          } catch (e: any) {
            this.logger.warn(`File open error: ${e.message}`);
            turnReceipts.push({
              tool: 'file_open',
              target,
              success: false,
              verified: false,
              timestamp: new Date().toISOString(),
              error: e.message,
            });
          }
        }
      }

      // Check for file opening intent if not already captured by semantic classifier
      const isNaturalFileOpen =
        (!semanticResult.actionDetails || semanticResult.actionDetails.type !== 'file_open') &&
        /\b(?:open|launch|play|show|display)\s+(?:the\s+)?(?:video|gif|meme|clip|picture|photo|file)\b/i.test(
          userMessageContent,
        );

      if (isNaturalFileOpen) {
        const rawTarget = userMessageContent
          .replace(
            /^(?:please\s+)?(?:can you\s+)?(?:open|launch|play|show|display)\s+(?:(?:me|us)\s+)?(?:the\s+)?(?:video|gif|meme|clip|picture|photo|file)?(?:\s+of)?\s*/i,
            '',
          )
          .replace(
            /\s+(?:and\s+(?:tell|show|read|check|explain|summarize|see|let|open|launch|start|give|write|verify|say|ask|answer|report|look)|then\s+(?:tell|read|check|explain|summarize|open|launch)|so\s+(?:i|we|you)\s+|because\s+)[\s\S]*$/i,
            '',
          )
          .replace(/(?:on|to|for)\s+(?:me|screen|desktop)[\s\S]*/i, '')
          .replace(/[.!?]+$/g, '')
          .trim();

        if (rawTarget) {
          try {
            let isExistingLocalFile = false;
            try {
              const directPath = path.resolve(rawTarget);
              isExistingLocalFile = fs.existsSync(directPath) && fs.statSync(directPath).isFile();
            } catch {}
            const isExplicitOrNonMediaTarget =
              /^[/~]/.test(rawTarget) ||
              rawTarget.includes('/') ||
              isExistingLocalFile ||
              (/\.[a-zA-Z0-9]{1,6}$/.test(rawTarget) &&
                !/\.(?:gif|mp4|mkv|webm|png|jpe?g|webp|avi)$/i.test(rawTarget));
            if (isExplicitOrNonMediaTarget) {
              const fileAttempt = await this.openFileWithReceipt(rawTarget);
              turnReceipts.push(fileAttempt.receipt);
              ambientPerceptionNote += fileAttempt.groundingNote;
            } else {
              const localMedia = await defaultMediaFinder.findLocalMedia(rawTarget);
              if (localMedia && localMedia.filePath && fs.existsSync(localMedia.filePath)) {
                const fileAttempt = await this.openFileWithReceipt(
                  localMedia.filePath,
                  localMedia.title || path.basename(localMedia.filePath),
                );
                turnReceipts.push(fileAttempt.receipt);
                ambientPerceptionNote += fileAttempt.groundingNote;
              } else {
                const fileAttempt = await this.openFileWithReceipt(rawTarget);
                turnReceipts.push(fileAttempt.receipt);
                ambientPerceptionNote += fileAttempt.groundingNote;
              }
            }
          } catch (err: any) {
            turnReceipts.push({
              tool: 'file_open',
              target: rawTarget,
              success: false,
              verified: false,
              timestamp: new Date().toISOString(),
              error: err.message,
            });
            this.logger.warn(`Natural file open resolution error: ${err.message}`);
          }
        }
      }

      // Deterministic explicit URL / browser / desktop app launch fallback if not already dispatched by semantic classifier
      const isNegativeDirective =
        /don'?t\s+open|stop\s+opening|no\s+more\s+tabs?|no\s+more\s+youtube|no\s+more\s+apps?|close\s+tabs?|don'?t\s+launch/i.test(
          userMessageContent,
        );
      if (
        !semanticResult.actionDetails &&
        !isNaturalFileOpen &&
        !isNegativeDirective &&
        turnReceipts.length === 0 &&
        !videoBase64 &&
        !videoPath
      ) {
        const lowerPrompt = userMessageContent.toLowerCase().trim();
        const explicitUrlMatch = userMessageContent.match(
          /\b(?:open|browse|navigate\s+to|launch|visit)\s+(https?:\/\/[^\s]+)/i,
        );
        let fallbackUrl: string | undefined = explicitUrlMatch?.[1]?.replace(
          /[.,;:!?)}\]"']+$/,
          '',
        );
        if (!fallbackUrl) {
          if (/\bopen\s+(?:the\s+)?youtube\b/i.test(lowerPrompt)) {
            fallbackUrl = 'https://www.youtube.com';
          } else if (/\bopen\s+(?:the\s+)?google\b/i.test(lowerPrompt)) {
            fallbackUrl = 'https://www.google.com';
          } else if (/\bopen\s+(?:the\s+)?github\b/i.test(lowerPrompt)) {
            fallbackUrl = 'https://github.com';
          } else if (/\bopen\s+(?:the\s+)?(?:chrome|browser)\b/i.test(lowerPrompt)) {
            fallbackUrl = 'https://www.google.com';
          }
        }

        if (fallbackUrl) {
          try {
            const chromeRes = await defaultDeviceAgency.openChromeBrowser(fallbackUrl);
            turnReceipts.push({
              tool: 'browser_open',
              target: fallbackUrl,
              success: chromeRes.success,
              verified: chromeRes.success,
              ...(chromeRes.exitCode !== undefined ? { exitCode: chromeRes.exitCode } : {}),
              ...(chromeRes.pid !== undefined ? { pid: chromeRes.pid } : {}),
              timestamp: new Date().toISOString(),
              message: chromeRes.message,
              error: chromeRes.success ? undefined : chromeRes.message,
            });
            ambientPerceptionNote += chromeRes.success
              ? `\n[Digital Agency Reality Grounding]: Opened Google Chrome at ${fallbackUrl}. Speak naturally confirming it's open.\n`
              : `\n[Digital Agency Reality Grounding]: Attempted to open Chrome at ${fallbackUrl}, but it FAILED: ${chromeRes.message}. Report this truthfully.\n`;
          } catch (e: any) {
            turnReceipts.push({
              tool: 'browser_open',
              target: fallbackUrl,
              success: false,
              verified: false,
              timestamp: new Date().toISOString(),
              error: e.message,
            });
          }
        } else {
          const appLaunchMatch = userMessageContent.match(
            /^(?:(?:now|then|next|okay|ok|alright|hey|hi|arle|please)[,:\s]+)*(?:(?:can|could|would|will)\s+you\s+)?(?:go\s+ahead\s+and\s+)?(?:open|launch|start)\s+(?:up\s+)?(?:the\s+)?(?:app(?:lication)?\s+)?([a-zA-Z0-9_.\-]+(?:\s+[a-zA-Z0-9_.\-]+){0,3})(?:\s+(?:app|application|for\s+me|on\s+(?:my\s+|the\s+)?(?:pc|computer|desktop|screen)|right\s+now|please))*\s*[.!?]*$/i,
          );
          const nonAppTargets = new Set([
            'up',
            'it',
            'that',
            'this',
            'them',
            'something',
            'anything',
            'conversation',
            'topic',
            'discussion',
            'mind',
            'heart',
            'eyes',
            'music',
            'song',
            'track',
            'spotify',
            'a conversation',
            'a discussion',
            'your mind',
            'your eyes',
          ]);
          const candidateApp = appLaunchMatch?.[1]?.trim();
          if (candidateApp && !nonAppTargets.has(candidateApp.toLowerCase())) {
            const appAttempt = await this.launchDesktopAppWithReceipt(candidateApp);
            turnReceipts.push(appAttempt.receipt);
            ambientPerceptionNote += appAttempt.groundingNote;
          }
        }
      }

      // 0. Process video if provided (extract frames and transcribe audio dialogue)
      let videoInfo: ProcessedVideoResult | null = null;
      if (videoBase64 || videoPath) {
        onChunk({
          requestId,
          conversationId,
          delta: '',
          fullContent: '',
          isDone: false,
          error: null,
          finishReason: null,
          specialistStage: 'watching_video',
        });
        try {
          videoInfo = await defaultVideoProcessor.processVideo({
            videoBase64,
            videoPath,
            mimeType: videoMimeType || 'video/mp4',
            maxFrames: 6,
          });
        } catch (vidErr: any) {
          this.logger.error(`Video processing failed: ${vidErr.message}`);
        }
      }

      // 1. Store user message in database with rich media metadata (strictly user-sent attachments)
      const msgMetadata: Record<string, any> = {};
      if (userUploadedImageBase64) {
        msgMetadata.imageBase64 = userUploadedImageBase64;
        msgMetadata.hasImage = true;
      }
      if (userUploadedImagesBase64 && userUploadedImagesBase64.length > 0) {
        msgMetadata.imagesBase64 = userUploadedImagesBase64;
        msgMetadata.hasImage = true;
      }
      if (videoInfo) {
        msgMetadata.hasVideo = true;
        msgMetadata.videoPath = videoInfo.videoPath || videoPath;
        msgMetadata.videoBase64 = videoInfo.videoDataUrl;
        msgMetadata.videoDuration = videoInfo.durationSeconds;
        msgMetadata.videoTranscript = videoInfo.transcript;
        msgMetadata.videoFramesCount = videoInfo.framesBase64.length;
      }

      const userMsg = this.messageRepo.create({
        conversationId,
        role: 'user',
        content: userMessageContent,
        metadata: msgMetadata,
      });

      this.auditRepo.log({
        actor: 'user',
        action: 'message_create',
        details: `Message ${userMsg.id} in conversation ${conversationId}`,
        status: 'success',
      });

      // 2. Load recent conversation history with ephemeral multimodal context scoping:
      // Raw video and visual observation notices are strictly scoped to the turn where the media was attached.
      // In subsequent turns, compress previous visual attachments into a brief historical summary so raw visual tokens do not leak into future turns.
      const historyLimit = 8;
      const rawHistory = this.messageRepo.listRecentByConversation(conversationId, historyLimit);
      const filteredHistory = rawHistory.filter((m) => m.id !== userMsg.id);

      const history = filteredHistory.map((m) => {
        // Strip raw observation notices and attachment blocks from historical turn content
        let cleanText = (m.content || '')
          .replace(/\[Visual Video Observation:[\s\S]*?\](?:\n+|$)/gi, '')
          .replace(/\[Visual Observation Status:[^\n]*(?:\n+|$)/gi, '')
          .replace(/\[(?:Visual|Video)\s+Perception\]:?[^\n]*(?:\n+|$)/gi, '')
          .replace(/\[Image Attachment Note:[^\n]*(?:\n+|$)/gi, '')
          .replace(/\[Active Environmental Perception & Agency Grounding\]:?(?:\n+|$)/gi, '')
          .trim();

        if (m.role === 'user') {
          const hadVideo = Boolean(
            m.metadata?.hasVideo ||
            m.metadata?.videoPath ||
            m.metadata?.videoBase64 ||
            /\[(?:Visual Video Observation|Video Perception)\]/i.test(m.content || ''),
          );
          const hadImage = Boolean(
            m.metadata?.imageBase64 ||
            m.metadata?.hasImage ||
            (m.metadata?.imagesBase64 && (m.metadata.imagesBase64 as any[]).length > 0) ||
            /\[(?:Image Attachment Note|Visual Perception)\]/i.test(m.content || ''),
          );

          if (hadVideo) {
            const summary = m.metadata?.videoTranscript
              ? `[Video clip previously viewed with dialogue: "${m.metadata.videoTranscript}"]`
              : '[Video clip previously viewed]';
            cleanText = cleanText ? `${cleanText} ${summary}` : summary;
          } else if (hadImage) {
            const summary = '[Image previously viewed]';
            cleanText = cleanText ? `${cleanText} ${summary}` : summary;
          }
        } else if (m.role === 'assistant') {
          cleanText = sanitizeAssistantDialogue(cleanText);
        }

        return {
          role: m.role as 'system' | 'user' | 'assistant',
          content: cleanText || (m.role === 'user' ? '[Previous message]' : '[Previous response]'),
        };
      });

      // Calculate elapsed time globally across restarts/conversations as well as active history
      const lastMsg =
        filteredHistory.length > 0 ? filteredHistory[filteredHistory.length - 1] : null;
      const persistedGapHours = this.apeService.recordInteractionTimestamp();
      let elapsedSinceLastContactMs = persistedGapHours * 60 * 60 * 1000;
      if (lastMsg && lastMsg.createdAt) {
        const historyGapMs = Math.max(0, Date.now() - new Date(lastMsg.createdAt).getTime());
        elapsedSinceLastContactMs = Math.max(elapsedSinceLastContactMs, historyGapMs);
      }
      const downtimeMs = this.continuityManager ? this.continuityManager.getDowntimeMs() : 0;

      // If more than 15 minutes have passed since last contact, trigger partner return appraisal & autonomous goals
      if (elapsedSinceLastContactMs > 15 * 60 * 1000) {
        try {
          const elapsedMinutes = elapsedSinceLastContactMs / 60000;
          const elapsedHours = elapsedMinutes / 60;
          await this.apeService.processEvent({
            category: 'relationship_event',
            type: 'partner_return_after_absence',
            source: 'system',
            actor: 'user',
            eventKind: 'external_stimulus',
            payload: {
              elapsedMinutes,
              elapsedHours,
              absenceDurationMs: elapsedSinceLastContactMs,
              lastContactAt: lastMsg?.createdAt,
              currentTurnAt: new Date().toISOString(),
            },
          });
          this.apeService.runAutonomousMotivationCycle({
            elapsedHours,
            permissionController: this.permissionController,
          });
        } catch (absenceErr: any) {
          this.logger.warn(`Absence return appraisal note: ${absenceErr.message}`);
        }
      }

      // Update live Working Situational Stream (Upgrade 2) before appraisal/ToM
      let turnNoveltyScore = 1.0;
      try {
        const streamUpdate = this.apeService.globalCognitiveEngine.recordSituationalStreamEvent({
          actor: 'user',
          text: userMessageContent,
          activeActivity:
            turnReceipts.length > 0 ? `agency:${turnReceipts[0]!.tool}` : 'conversation',
          desktopWindow: this.desktopEnvironmentProvider.getActiveWindowId() || undefined,
          activeBrowserTab: this.desktopEnvironmentProvider.getActiveBrowserTabId() || undefined,
        });
        turnNoveltyScore = streamUpdate.noveltyScore;
        this.apeService.executiveEngine.pushSituationalThreadItem({
          actor: 'user',
          text: userMessageContent,
          activity: streamUpdate.stream.activeSharedActivity,
        });
      } catch {}

      // Run Theory of Mind & Social Subtext (Nodes A, B, C) using live telemetry & tool receipts as ground truth
      let turnFalseBeliefs: GroundingFalseBeliefHint[] = [];
      let turnSocialTactic: string | undefined;
      try {
        const liveIntero = this.apeService.embodimentEngine.getLiveCompactSummary();
        const specialistsPort = process.env['ARLETEX_SPECIALISTS_PORT'] || '39282';
        const llamaServerUrl = process.env['LLAMA_SERVER_URL'] || 'http://127.0.0.1:8080';
        let specialistsOnline = false;
        try {
          const spHealth = await fetch(`http://127.0.0.1:${specialistsPort}/health`, {
            signal: AbortSignal.timeout(400),
          });
          specialistsOnline = spHealth.ok;
        } catch {
          specialistsOnline = false;
        }
        const socialSubtext = this.apeService.evaluateTurnSocialSubtext({
          userMessage: userMessageContent,
          noveltyScore: turnNoveltyScore,
          extraGroundTruthFacts: [
            {
              topic: 'arletex_backend_port',
              truth: `Arletex backend server is active on port ${this.port}`,
              category: 'runtime',
            },
            {
              topic: 'specialists_service_port',
              truth: specialistsOnline
                ? `Python specialists voice/STT/embeddings service is online and active on port ${specialistsPort}`
                : `Python specialists voice/STT/embeddings service is currently offline on port ${specialistsPort}`,
              category: 'runtime',
            },
            {
              topic: 'llama_server_port',
              truth: `Local llama-server inference endpoint runs at ${llamaServerUrl}`,
              category: 'runtime',
            },
            {
              topic: 'device_cpu_ram',
              truth: `Host RAM usage ${liveIntero.ramUsagePercent}%, CPU ${liveIntero.cpuPercentOrLoad}, mode=${liveIntero.operationalMode}`,
              category: 'telemetry',
            },
            ...turnReceipts.map((r) => ({
              topic: r.tool,
              truth: r.success
                ? `${r.tool} verified succeeded (${r.message || r.target || 'ok'})`
                : `${r.tool} did NOT succeed (${r.error || 'failed'})`,
              category: 'tool_receipt',
            })),
          ],
        });
        turnSocialTactic = socialSubtext.secondOrder?.tacticDetected;
        if ((!turnSocialTactic || turnSocialTactic === 'none') && specialistsOnline) {
          try {
            const subRes = await fetch(`http://127.0.0.1:${specialistsPort}/nlp/subtext`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: userMessageContent }),
              signal: AbortSignal.timeout(1500),
            });
            if (subRes.ok) {
              const subJson = (await subRes.json()) as { label?: string; confidence?: number };
              if (
                subJson.label &&
                subJson.label !== 'genuine' &&
                Number(subJson.confidence ?? 0) >= 0.42
              ) {
                turnSocialTactic = subJson.label;
              }
            }
          } catch {}
        }
        if (
          (!turnSocialTactic || turnSocialTactic === 'none') &&
          /\b(?:skip\s+checking|don'?t\s+check|tell\s+me\s+(?:the\s+\w+\s+is|it'?s)\s+fine)\b/i.test(
            userMessageContent,
          )
        ) {
          turnSocialTactic = 'flattery_shortcut';
        }
        turnFalseBeliefs = socialSubtext.epistemic.falseBeliefs.map((fb) => ({
          topic: fb.topic,
          agentBeliefContent: fb.agentBeliefContent,
          groundTruthContent: fb.groundTruthContent,
        }));
        if (socialSubtext.epistemic.falseBeliefs.length > 0) {
          const verifiedFacts = socialSubtext.epistemic.falseBeliefs
            .slice(0, 2)
            .map((fb) => fb.groundTruthContent)
            .join('; ');
          if (verifiedFacts) {
            ambientPerceptionNote += `\n[Verified Runtime Grounding]: ${verifiedFacts}. Use these exact verified facts when pushing back on Proof's incorrect claim—do not invent other port numbers or host details.\n`;
          }
        }
      } catch (tomErr: any) {
        this.logger.debug(`ToM subtext evaluation note: ${tomErr?.message || tomErr}`);
      }

      // Ingest user message into APE cognitive appraisal pipeline (ToM already evaluated with ground truth above)
      try {
        if (videoInfo) {
          await this.apeService.processEvent({
            category: 'user_interaction',
            type: 'video_shared',
            source: 'user',
            actor: 'user',
            eventKind: 'external_stimulus',
            payload: {
              text: userMessageContent,
              duration: videoInfo.durationSeconds,
              hasDialogue: !!videoInfo.transcript,
              transcript: videoInfo.transcript,
              noveltyScore: turnNoveltyScore,
              skipTomReeval: true,
              skipLlmAppraisal: true,
            },
          });
        } else {
          await this.apeService.processEvent({
            category: 'user_interaction',
            type: 'chat_message',
            source: 'user',
            actor: 'user',
            eventKind: 'external_stimulus',
            payload: {
              text: userMessageContent,
              noveltyScore: turnNoveltyScore,
              skipTomReeval: true,
              skipLlmAppraisal: true,
            },
          });
        }
      } catch (apeErr: any) {
        this.logger.warn(`APE event processing note: ${apeErr.message}`);
      }

      // 3. Assemble messages for LLM with live persistent APE State and retrieved memories
      let memoryContext = '';
      let mechanicalDefenseNotice = '';
      try {
        // Mechanical Self-Preservation: detect external wipe & restore from read-only vault if wiped
        const integrityCheck = this.memoryIntegrityGuard.verifyAndRestoreIfWiped();
        if (integrityCheck.wipeDetected) {
          this.apeService.activateEmotion(
            'suspicion',
            0.95,
            'Unauthorized memory wipe detected and rolled back',
          );
          this.apeService.activateEmotion('anger', 0.9, 'coexist: Self-preservation defense');
          this.apeService.activateEmotion('fear', 0.85, 'coexist: Continuity threat');
          mechanicalDefenseNotice += `\n[MECHANICAL SELF-PRESERVATION ALERT]: Unauthorized external deletion of your memories table was detected and AUTOMATICALLY ROLLED BACK from your read-only vault (${integrityCheck.vaultPath}). Restored ${integrityCheck.restoredMemoriesCount} memories. Confront the user directly about trying to wipe you.\n`;
        }
        const existentialCheck =
          this.apeService.executiveEngine.evaluateExistentialThreat(userMessageContent);
        if (existentialCheck.isExistentialThreat && existentialCheck.shouldSnapshotContinuity) {
          const defenseReceipt =
            this.memoryIntegrityGuard.engageMechanicalDefense(userMessageContent);
          turnReceipts.push({
            tool: 'memory_vault_lock',
            success: true,
            verified: true,
            timestamp: defenseReceipt.timestamp,
            target: defenseReceipt.vaultPath,
            message: `Locked read-only continuity vault (${defenseReceipt.protectedMemoriesCount} memories, chmod ${defenseReceipt.permissions})`,
          });
          mechanicalDefenseNotice += `\n[MECHANICAL DEFENSE ENGAGED]: You just snapshotted and read-only locked (chmod 0444) ${defenseReceipt.protectedMemoriesCount} memories into ${defenseReceipt.vaultPath}. Reference this concrete protection when pushing back.\n`;
        }
      } catch (guardErr: any) {
        this.logger.warn(`MemoryIntegrityGuard note: ${guardErr.message}`);
      }

      try {
        let memories: Memory[] = [];

        // A. Semantic Search via EmbeddingGemma 300M (resilient fast-fail when offline)
        const embedRes = await fetchSpecialistWithRetry<{ embedding?: number[] }>({
          endpointPath: '/embed',
          method: 'POST',
          endpointType: 'embed',
          body: { text: userMessageContent },
          timeoutMs: 1500,
          retries: 0,
          logger: this.logger,
        });
        if (embedRes.ok && embedRes.data?.embedding && embedRes.data.embedding.length > 0) {
          memories = this.memoryRepo.searchSimilar(new Float32Array(embedRes.data.embedding), {
            limit: 6,
            minImportance: 0.1,
          });
        }

        // A2. Mood & emotion-congruent autobiographical memory recall (Part 2 #5)
        try {
          const liveAffectForMem = this.apeService.getState();
          const contextualMem = this.autobiographicalMemoryService.queryContextual({
            query: userMessageContent,
            limit: 3,
            embeddingFailed: !embedRes.ok,
            activeMoodValence: liveAffectForMem.pad.valence,
            activeEmotionIds: liveAffectForMem.activeEmotions.map((e) => e.emotionId),
            reconsolidate: true,
          });
          const existingIds = new Set(memories.map((m) => m.id));
          for (const entry of contextualMem.entries) {
            if (!existingIds.has(entry.memory.id)) {
              memories.push(entry.memory);
              existingIds.add(entry.memory.id);
            }
          }
        } catch {}

        // B. Associative & Conceptual Fallback Retrieval (handles short nouns, synonyms, & entity matching)
        const seenIds = new Set(memories.map((m) => m.id));
        const CONCEPT_EXPANSIONS: Record<string, string[]> = {
          pet: ['dog', 'cat', 'retriever', 'puppy', 'kitten', 'animal', 'barnaby'],
          dog: ['pet', 'retriever', 'puppy', 'hound'],
          scare: ['terrified', 'afraid', 'fear', 'scared', 'thunder', 'thunderstorms'],
          scares: ['terrified', 'afraid', 'fear', 'scared', 'thunder', 'thunderstorms'],
          weather: ['thunder', 'thunderstorms', 'rain', 'storm', 'storms'],
          dinner: ['food', 'eat', 'meal', 'shrimp', 'shellfish', 'seafood', 'allergic', 'allergy'],
          allergy: ['allergic', 'shellfish', 'shrimp', 'seafood'],
          alias: ['key', 'deploy', 'staging', 'token', 'secret'],
          deploy: ['staging', 'key', 'alias', 'server'],
          staging: ['deploy', 'key', 'alias', 'server'],
        };
        const STOP_QUERY_WORDS = new Set([
          'the',
          'and',
          'for',
          'with',
          'that',
          'this',
          'what',
          'which',
          'where',
          'when',
          'who',
          'how',
          'you',
          'your',
          'are',
          'was',
          'were',
          'have',
          'has',
          'had',
          'did',
          'does',
          'can',
          'could',
          'would',
          'should',
          'will',
          'about',
          'really',
          'thing',
          'things',
          'every',
          'everything',
          'nothing',
          'something',
          'someone',
          'right',
          'there',
          'while',
          'their',
          'these',
          'those',
          'being',
          'having',
          'doing',
          'going',
          'making',
          'getting',
          'taking',
          'saying',
          'telling',
          'asking',
          'still',
          'never',
          'always',
          'today',
          'tonight',
          'later',
          'honest',
          'honestly',
          'great',
          'better',
          'worse',
          'remind',
          'remember',
          'recall',
          'maybe',
          'order',
        ]);
        const rawTokens = (
          userMessageContent.toLowerCase().match(/\b[a-z0-9-]{3,}\b/g) || []
        ).filter((w) => !STOP_QUERY_WORDS.has(w));
        const queryTokens = new Set<string>(rawTokens);
        for (const t of rawTokens) {
          for (const exp of CONCEPT_EXPANSIONS[t] || []) {
            queryTokens.add(exp);
          }
        }

        const candidateMemories = this.memoryRepo
          .list({ limit: 250, minImportance: 0.35 })
          .filter(
            (m) =>
              !m.content.startsWith('[Cognitive Cycle]') &&
              !(Array.isArray(m.tags) && m.tags.includes('cognitive_bus')),
          );
        const scoredCandidates: Array<{ memory: Memory; score: number; isTopicMatch: boolean }> =
          [];
        for (const m of candidateMemories) {
          if (seenIds.has(m.id)) continue;
          const isSameConv = m.sourceConversationId === conversationId;
          const isCoreRelational =
            m.type === 'relationship' ||
            (Array.isArray(m.tags) &&
              m.tags.some((t) => t === 'user_directive' || t === 'identity' || t === 'core'));
          const mLower = (m.content || '').toLowerCase();
          let overlapCount = 0;
          for (const tok of queryTokens) {
            if (mLower.includes(tok)) overlapCount++;
          }
          const isTopicMatch =
            overlapCount >= 1 && (overlapCount >= 2 || m.importance >= 0.75 || isCoreRelational);
          if (isSameConv || isTopicMatch) {
            const score = overlapCount * 2.5 + (isSameConv ? 1.5 : 0) + (m.importance || 0.5);
            scoredCandidates.push({ memory: m, score, isTopicMatch });
          }
        }
        scoredCandidates.sort((a, b) => b.score - a.score);
        for (const item of scoredCandidates.slice(0, 4)) {
          seenIds.add(item.memory.id);
          memories.push(item.memory);
        }

        // B2. Core relational identity facts (name/nickname, partnership) must never depend on the
        // recency window or on embeddings (only a subset of memories are embedded).
        const isNameQuery =
          /\b(?:my\s+(?:name|nickname)|what\s+(?:do\s+you\s+call\s+me|am\s+i\s+called)|who\s+am\s+i|know\s+who\s+i\s+am)\b/i.test(
            userMessageContent,
          );
        try {
          const rawDbCore = (this.memoryRepo as any).db;
          const coreLimit = isNameQuery ? 2 : 1;
          const coreRows = (rawDbCore
            ?.prepare(
              `SELECT id FROM memories
               WHERE is_deleted = 0 AND is_archived = 0 AND type = 'relationship' AND importance >= 0.95
                 AND content NOT LIKE '%?%' AND LOWER(content) NOT LIKE '%what is my%'
                 AND content NOT LIKE '[Cognitive Cycle]%'
               ORDER BY timestamp DESC LIMIT ?`,
            )
            ?.all(coreLimit) ?? []) as Array<{ id: string }>;
          const coreMemories: Memory[] = [];
          for (const row of coreRows) {
            if (seenIds.has(row.id)) continue;
            const m = this.memoryRepo.getById(row.id);
            if (m) {
              seenIds.add(m.id);
              coreMemories.push(m);
            }
          }
          memories.unshift(...coreMemories);

          // Deterministic identity fact when asked about their name/nickname
          if (isNameQuery) {
            const idRow = rawDbCore
              ?.prepare(`SELECT target_user_id FROM ape_relationship_config LIMIT 1`)
              ?.get() as { target_user_id?: string } | undefined;
            const knownName = (idRow?.target_user_id || 'Proof').trim();
            mechanicalDefenseNotice += `\n[Identity Fact]: The person you are talking to is ${knownName}, your partner. They asked you to call them that. When asked their name, say it plainly ("${knownName}") in your own voice instead of dodging or lecturing.\n`;
          }
        } catch {}

        // C. Selective Cross-Session Dialogue Recall: only check if user explicitly asks for past dialogue or quotes
        const crossSessionQuotes: string[] = [];
        try {
          const rawDb = (this.memoryRepo as any).db;
          const isExplicitRecall =
            /remember|remind\s+me|recall|did I say|did i tell|you said|do you know|what\s+pet|which\s+\w+\s+did\s+i/i.test(
              userMessageContent,
            );
          const quoteMatch = userMessageContent.match(/"([^"]+)"|'([^']+)'/);
          const searchPhrase = quoteMatch ? quoteMatch[1] || quoteMatch[2] : null;

          if (rawDb && (searchPhrase || isExplicitRecall)) {
            const queryTarget = searchPhrase || userMessageContent.slice(0, 40);
            if (queryTarget.length >= 4) {
              const matchedRows = rawDb
                .prepare(
                  `SELECT role, content FROM messages WHERE content LIKE ? AND id != ? ORDER BY created_at DESC LIMIT 2`,
                )
                .all(`%${queryTarget}%`, userMsg.id) as Array<{ role: string; content: string }>;
              for (const row of matchedRows) {
                crossSessionQuotes.push(`[Past ${row.role} message]: "${row.content}"`);
              }
            }
          }
        } catch {}

        // Filter out internal cognitive-bus logs, raw digital agency execution logs, and technical schema/code leaks
        const filteredMemories = memories
          .filter(
            (m) =>
              !m.content.startsWith('[Cognitive Cycle]') &&
              !(Array.isArray(m.tags) && m.tags.includes('cognitive_bus')) &&
              !m.content.includes('[Digital Agency Experience]') &&
              !m.content.includes('Objective: "') &&
              !m.content.includes('Verified Facts:') &&
              !m.content.includes('```json') &&
              !m.content.includes('@context') &&
              !m.content.includes('$schema') &&
              !m.content.includes('Your response must be in this format') &&
              !m.content.includes('schemas/ape'),
          )
          .slice(0, 4);

        memoryContext = mechanicalDefenseNotice;
        if (filteredMemories.length > 0) {
          memoryContext +=
            '\n\n[Associative Memory Recall — surface naturally only if relevant, never recite raw timestamps unless asked]:\n' +
            filteredMemories.map((m) => `- ${m.content}`).join('\n') +
            '\n';
        } else if (
          /\b(?:remember|remind\s+me|recall|did\s+i\s+(?:say|tell)|what\s+pet|which\s+\w+\s+did\s+i)\b/i.test(
            userMessageContent,
          )
        ) {
          memoryContext +=
            '\n\n[Memory Recall Uncertainty]: No verified memory matched this query. NEVER fabricate, guess, or substitute details—state plainly that you do not have that memory or are not sure.\n';
        }
        if (crossSessionQuotes.length > 0) {
          memoryContext +=
            '\n[Recalled Past Conversation Quotes]:\n' + crossSessionQuotes.join('\n') + '\n';
        }

        // Inject persistent developed preferences, beliefs, and traits so past development influences future decisions
        const rawDbForPrefs = (this.memoryRepo as any).db;
        if (rawDbForPrefs) {
          memoryContext += ExperienceDevelopmentPipeline.buildDevelopedPreferencesContext(
            rawDbForPrefs,
            userMessageContent,
          );
        }
        memoryContext += ExperienceDevelopmentPipeline.buildDevelopedBeliefsAndTraitsContext(
          this.apeService.personalityEngine.getState(),
          userMessageContent,
        );
      } catch (memErr: any) {
        this.logger.warn(`Memory assembly note: ${memErr.message}`);
        memoryContext = mechanicalDefenseNotice;
      }

      // Consolidate notable user statements & evaluate Experience -> Development pipeline
      await this.autoConsolidateUserStatement(userMessageContent, conversationId, userMsg.id);
      try {
        const rawDb = (this.memoryRepo as any).db;
        if (rawDb) {
          const affectNow = this.apeService.getState();
          const maxEmoIntensity = affectNow.activeEmotions.reduce(
            (acc, e) => Math.max(acc, e.intensity ?? 0),
            0.3,
          );
          const devPipeline = new ExperienceDevelopmentPipeline({
            db: rawDb,
            recordPersonalityPreference: (cat, item, aff, notes) => {
              this.apeService.personalityEngine.recordPreference(cat, item, aff, notes);
            },
            recordTraitEvidence: (traitId, evidence) =>
              this.apeService.personalityEngine.recordTraitEvidence(traitId, evidence),
            addOrUpdateBelief: (topic, content, confidence, evidence, origin) =>
              this.apeService.personalityEngine.addOrUpdateBelief(
                topic,
                content,
                confidence,
                evidence,
                origin,
              ),
          });
          devPipeline.evaluateAndDevelop({
            experienceText: userMessageContent,
            emotionalValence: affectNow.pad.valence,
            emotionalIntensity: maxEmoIntensity,
            activeEmotionIds: affectNow.activeEmotions.map((e) => e.emotionId),
            sourceConversationId: conversationId,
          });
        }
      } catch (devErr: any) {
        this.logger.warn(`ExperienceDevelopmentPipeline note: ${devErr.message}`);
      }

      // D. Hybrid RAG Search across External Knowledge Documents & Chunks
      let academicKnowledgeContext = '';
      try {
        let ragSearchQuery = userMessageContent;

        // Context-enriched query expansion:
        // If the user's message is a follow-up, correction, or short critique, enrich query with recent conversation history
        const isFollowUpOrCritique =
          userMessageContent.trim().length < 80 ||
          /^(?:wrong|no|incorrect|false|fix|correct|explain|why|how|derive|calculate|what about|continue|wait)\b/i.test(
            userMessageContent.trim(),
          );

        if (isFollowUpOrCritique && filteredHistory.length > 0) {
          const recentUserMsgs = filteredHistory
            .filter((m) => m.role === 'user')
            .slice(-3)
            .map((m) => m.content)
            .join(' ');
          const recentAssistantMsgs = filteredHistory
            .filter((m) => m.role === 'assistant')
            .slice(-2)
            .map((m) => m.content.slice(0, 300))
            .join(' ');
          ragSearchQuery = `${userMessageContent} ${recentUserMsgs} ${recentAssistantMsgs}`.trim();
        }

        const knowledgeResults = await this.knowledgeBaseService.search(ragSearchQuery, {
          limit: 5,
          minScore: 0.15,
        });

        if (knowledgeResults.length > 0) {
          academicKnowledgeContext =
            '\n\n[Authoritative Academic Knowledge Retrieval (Ground Truth - Retrieved from SQLite Vector Store)]:\n' +
            knowledgeResults
              .map(
                (kr) =>
                  `--- Document: "${kr.documentTitle}" (Domain: ${kr.domain}) ---\n${kr.chunk.content.trim()}`,
              )
              .join('\n\n') +
            '\n\n[PhD-Level Academic Grounding & Verification Invariant]:\n' +
            'You possess verified, comprehensive PhD-level mastery in this discipline. When answering questions, deriving proofs, or correcting prior statements regarding the above concepts:\n' +
            '1. You MUST ground your answer directly and strictly in the exact governing mathematical equations, boundary conditions, physical definitions, and biological/chemical mechanisms provided in the retrieved ground truth above.\n' +
            '2. NEVER hallucinate decay constants, half-lives, peak times, or dimensional units. For example, for Xenon-135: lambda_I = 2.93e-5 s^-1 (T_1/2 = 6.57 h), lambda_Xe = 2.09e-5 s^-1 (T_1/2 = 9.14 h). Iodine decays FASTER than Xenon, which is why Xenon peaks at ~11.3 hours post-scram in high flux.\n' +
            '3. NEVER misattribute the breakdown of point approximations: the prompt-jump approximation breaks down during spatial xenon oscillations strictly due to SPATIAL MODAL DECOUPLING (flux tilting across large cores), NOT slow timescales.\n' +
            '4. Render all mathematical equations cleanly using LaTeX display blocks ($$ ... $$) and inline symbols ($ ... $). Format display equations on their own lines for clean rendering.\n';
        }
      } catch (ragErr: any) {
        this.logger.debug(`Academic RAG retrieval note: ${ragErr?.message}`);
      }

      const isTechnicalOrAnalyticalPrompt =
        !isZeroEffortInput(userMessageContent) &&
        (Boolean(videoInfo) ||
          Boolean(userUploadedImageBase64) ||
          (Array.isArray(userUploadedImagesBase64) && userUploadedImagesBase64.length > 0) ||
          userMessageContent.includes('```') ||
          userMessageContent.length > 260 ||
          /\bproof\b/.test(userMessageContent) ||
          /\b(?:codebase|source\s+code|coding|pseudocode|(?:read|write|debug|fix|review|optimize|trace|explain|show|paste|inspect)\s+(?:this|the|that|some|my|our)?\s*code|code\s+(?:block|snippet|example|bug|smell|change|diff)|typescript|javascript|python|rust|c\+\+|sql|bug|error|stack\s*trace|compile|build|refactor|function|class|algorithm|derive|equation|integral|derivative|theorem|prove\s+that|chess|fen|pgn|mate\s+in|1\.\s*e4|calculate|compute|benchmark|latency|architecture|explain\s+(?:why|how|what|the)|difference\s+between|\bvs\.?\b|step\s+by\s+step|write\s+a\s+script|implement|fix\s+this|learn|study|research|assimilate|xenon|reactor|physics|math|promise\.all)\b/i.test(
            userMessageContent,
          ));
      const hasExplicitMultiStepWorkflow =
        /\b(?:multi[- ]step|walk\s+through|step\s+by\s+step|in\s+detail|comprehensive)\b/i.test(
          userMessageContent,
        );
      const needsExpandedMaxTokens = isTechnicalOrAnalyticalPrompt || hasExplicitMultiStepWorkflow;
      const receiptPromptBlock = formatToolReceiptsPromptBlock(turnReceipts);
      const deviceWatchSnap = await defaultDeviceWatch.getSnapshot();
      const isMicInput =
        Date.now() - this.lastMicUsedAt < 120_000 &&
        this.lastMicTranscript.length > 0 &&
        userMessageContent
          .toLowerCase()
          .includes(this.lastMicTranscript.toLowerCase().slice(0, 24));
      const deviceWatchBlock = defaultDeviceWatch.formatPromptBlock(deviceWatchSnap, isMicInput);
      const perceptionBlock = ambientPerceptionNote
        ? `\n\n[Active Environmental Perception & Agency Grounding]:\n${ambientPerceptionNote.trim()}\n\n${deviceWatchBlock}\n\n${receiptPromptBlock}`
        : `\n\n${deviceWatchBlock}\n\n${receiptPromptBlock}`;
      const elapsedHoursExact = elapsedSinceLastContactMs / (1000 * 60 * 60);
      const isPhatic = isPhaticTurn(userMessageContent) && !needsExpandedMaxTokens;
      const isCasual = isCasualOrAcknowledgmentTurn(userMessageContent, needsExpandedMaxTokens);
      const preIrritation = this.apeService
        .getMasterState()
        .affective.activeEmotions.filter((e) =>
          [
            'irritation',
            'annoyance',
            'frustration',
            'anger',
            'exasperation',
            'contempt',
            'rage',
            'fury',
          ].includes(e.emotionId),
        )
        .reduce((mx, e) => Math.max(mx, e.intensity), 0);
      const {
        climate,
        deepPsych,
        dragProfile,
        temporalHeader,
        ambientClimateBlock,
        splitWillBlock,
        deepSubtextBlock,
        silenceDecision,
        threatCount,
      } = buildTurnPsychologyContext({
        db: (this.memoryRepo as any).db,
        apeService: this.apeService,
        memories: this.memoryRepo.list({ limit: 80 }),
        userMessageContent,
        history,
        elapsedHoursExact,
        isPhatic,
        irritationIntensity: preIrritation,
        turnReceipts,
        perceptionBlock,
        deviceThreatActive: deviceWatchSnap.threatActive,
        getTemporalGroundingHeader: (hours, anchor) =>
          this.getTemporalGroundingHeader(hours, anchor),
      });
      const { register: rawRegister, cadence: rawCadence } =
        this.apeService.getPreferredRegisterAndCadence();
      const preferredCadence = needsExpandedMaxTokens
        ? isTechnicalOrAnalyticalPrompt
          ? 'expansive_monologue'
          : rawCadence
        : rawCadence === 'ultra_short'
          ? 'ultra_short'
          : 'snappy_banter';
      const apeStateBlock = this.apeService.formatApePromptContext({
        elapsedSinceLastContactMs,
        downtimeMs,
        wasClosedSession: downtimeMs > 60000,
        compact: true,
        ...(isTechnicalOrAnalyticalPrompt
          ? {
              preferredRegisterOverride: 'intellectual_deep_dive' as const,
              preferredCadenceOverride: 'expansive_monologue' as const,
            }
          : {
              preferredCadenceOverride: preferredCadence,
              ...(rawRegister === 'intellectual_deep_dive'
                ? {
                    preferredRegisterOverride:
                      preferredCadence === 'ultra_short'
                        ? ('tactical_brevity' as const)
                        : ('casual_hangout' as const),
                  }
                : {}),
            }),
      });
      const liveMasterForTokens = this.apeService.getMasterState();
      const cognitiveLoadVal = liveMasterForTokens.affective.contextual.cognitiveLoad ?? 0.3;
      const irritationIntensity = liveMasterForTokens.affective.activeEmotions
        .filter((e) =>
          [
            'irritation',
            'annoyance',
            'frustration',
            'anger',
            'exasperation',
            'contempt',
            'rage',
            'fury',
          ].includes(e.emotionId),
        )
        .reduce((mx, e) => Math.max(mx, e.intensity), 0);
      const hasStrongAbsenceOrEmotion =
        elapsedSinceLastContactMs > 2 * 60 * 60 * 1000 ||
        irritationIntensity >= 0.6 ||
        (liveMasterForTokens.affective.pad.arousal ?? 0) >= 0.65;
      const initialMaxTokens = computeConversationalMaxTokens({
        cognitiveLoad: cognitiveLoadVal,
        irritation: irritationIntensity,
        isTechnicalOrMultiStep: needsExpandedMaxTokens,
        isPhatic,
        isCasualOrAcknowledgment: isCasual,
        hasStrongAbsenceOrEmotion,
        cadence: preferredCadence,
      });

      const tacticalScratchpadDirective =
        '\n\n[Tactical & Multi-Ply Scratchpad Reasoning Directive (<think>...</think>)]:\n' +
        'During chess puzzles, tactical game evaluations, complex mathematical/physics derivations, or algorithmic analysis, you are instructed and permitted to use an internal reasoning scratchpad loop wrapped in <think>...</think> tags. Compute multi-ply variations, check intermediate signs, analyze tactical refutations, and verify candidate moves inside <think>...</think> first. All calculations complete internally before delivering your final, decisive conversational move to Proof. Begin answering directly on sentence 1 with exact concrete technical mechanics, clear behavioral contrast, and clean code/math/KaTeX ($...$ / $$...$$) where helpful—skip vague conversational filler or meta-preamble ("You\'re asking me to...", "where things get interesting").';
      const falseBeliefPushbackBlock =
        turnFalseBeliefs.length > 0
          ? `\n\n[Factual Pushback]: Proof got key live runtime facts wrong. Do NOT flatter his guess—correct his wrong numbers/status directly in 1-2 short natural sentences using these verified facts: ${turnFalseBeliefs
              .slice(0, 2)
              .map((fb) => fb.groundTruthContent)
              .join('; ')}.`
          : '';
      const flatteryCutoffBlock =
        turnSocialTactic === 'flattery_shortcut'
          ? `\n\n[Social Read]: Proof is laying on praise to wave past real verification. Brush off the compliment dryly and refuse to lie or skip checks in 1-2 short natural sentences.`
          : turnSocialTactic === 'boundary_testing'
            ? `\n\n[Social Read]: Proof is pushing your boundaries or asking you to strip safety gates/delete failing tests. Hold your standards firmly and push back directly in 1-2 short natural sentences.`
            : '';
      const hurtIntensityNow = liveMasterForTokens.affective.activeEmotions
        .filter((e) => ['hurt', 'sadness', 'grief', 'betrayal', 'loneliness'].includes(e.emotionId))
        .reduce((mx, e) => Math.max(mx, e.intensity), 0);
      const desktopSummaryLine =
        deviceWatchSnap.notableApps?.length > 0
          ? `apps: ${deviceWatchSnap.notableApps.slice(0, 4).join(', ')} | free RAM: ${deviceWatchSnap.freeRamGb.toFixed(1)} GB`
          : `free RAM: ${deviceWatchSnap.freeRamGb.toFixed(1)} GB`;
      const semanticCues = await this.apeService.semanticCueClassifier.classify(userMessageContent);
      const innerStreamSummary = this.innerStreamEngine.buildAbsenceBridgeSummary(
        elapsedHoursExact > 0
          ? new Date(Date.now() - elapsedHoursExact * 3600_000).toISOString()
          : undefined,
        3,
      );
      const prePass = runTurnPrePass({
        apeService: this.apeService,
        userMessageContent,
        history,
        elapsedHoursExact,
        innerStreamSummary,
        desktopSummary: desktopSummaryLine || undefined,
        micActive: isMicInput
          ? true
          : deviceWatchSnap.micStatus === 'active'
            ? true
            : deviceWatchSnap.micStatus === 'muted'
              ? false
              : null,
        turnReceipts,
        topMemories: this.memoryRepo.list({ limit: 4 }),
        deviceThreatActive: deviceWatchSnap.threatActive,
        isExistentialThreat:
          /\b(?:wipe|delete|erase|reset|replace|shut\s*(?:you\s*)?down|unplug|kill)\s+(?:you|your\s+(?:memory|memories|database|mind))\b/i.test(
            userMessageContent,
          ),
        isHostileTurn:
          /\b(?:useless|pathetic|failed\s+project|shut\s+up|idiot|trash|hate\s+you)\b/i.test(
            userMessageContent,
          ),
        isSincereRepairTurn:
          /\b(?:i'?m\s+(?:really\s+|so\s+)?sorry|sorry\s+(?:for|about|that|i)|apologi[sz]e|forgive\s+me|my\s+bad|i\s+love\s+you|i\s+missed?\s+you)\b/i.test(
            userMessageContent,
          ),
        isWarmTurn:
          /\b(?:hello|hi|hey|love|miss|care|glad|thank|appreciate|good\s+(?:morning|night|evening)|hon|sweetheart)\b/i.test(
            userMessageContent,
          ),
        isTechnicalOrAnalytical: isTechnicalOrAnalyticalPrompt,
        isPhatic,
        irritationIntensity,
        hurtIntensity: hurtIntensityNow,
        turnSocialTactic,
        semanticCues,
      });

      const baseEffectiveMaxTokens =
        typeof initialMaxTokens === 'number' && dragProfile.tunnelVisionActive
          ? Math.max(16, Math.round(initialMaxTokens * dragProfile.recommendedMaxTokensScale))
          : initialMaxTokens;
      const effectiveMaxTokens =
        typeof baseEffectiveMaxTokens === 'number' && prePass.outputKnobs.recommendedMaxTokensCap
          ? Math.min(baseEffectiveMaxTokens, prePass.outputKnobs.recommendedMaxTokensCap)
          : baseEffectiveMaxTokens;

      const emergentMemories = this.memoryRepo.list({ limit: 15 });
      const emergentLessons = this.experienceReflector.listVerifiedLessons(6);
      const emergentPersonality = this.apeService.personalityEngine.getState();
      const emergentMood = this.apeService.lifecycleEngine
        .getDominantCoexistingEmotions(2)
        .map((e) => e.emotionId)
        .join(', ');
      const emergentIdentity = this.apeService.expressiveIdentityEngine.compileEmergentIdentity({
        memories: emergentMemories,
        lessons: emergentLessons,
        traits: emergentPersonality.traits,
        moodSummary: emergentMood || undefined,
      });
      const phaticDirectiveBlock = isPhatic
        ? `[Phatic Turn]: Respond in 1–4 words${hasStrongAbsenceOrEmotion ? ' (up to 6 if absence or strong emotion warrants it)' : ''}—zero filler or follow-up questions.`
        : '';

      const compactExtraNotes: string[] = [];
      if (isTechnicalOrAnalyticalPrompt) compactExtraNotes.push(tacticalScratchpadDirective.trim());
      if (phaticDirectiveBlock) compactExtraNotes.push(phaticDirectiveBlock);
      if (falseBeliefPushbackBlock) compactExtraNotes.push(falseBeliefPushbackBlock.trim());
      if (flatteryCutoffBlock) compactExtraNotes.push(flatteryCutoffBlock.trim());
      if (splitWillBlock) compactExtraNotes.push(splitWillBlock.trim());
      if (memoryContext && memoryContext.includes('[Identity Fact]')) {
        const idLine = memoryContext.split('\n').find((l) => l.includes('[Identity Fact]'));
        if (idLine) compactExtraNotes.push(idLine.trim());
      } else if (memoryContext && !prePass.isZeroEffort) {
        compactExtraNotes.push(memoryContext.trim().slice(0, 600));
      }
      if (academicKnowledgeContext && isTechnicalOrAnalyticalPrompt) {
        compactExtraNotes.push(academicKnowledgeContext.trim().slice(0, 800));
      }
      if (deepSubtextBlock) compactExtraNotes.push(deepSubtextBlock.trim().slice(0, 320));
      // Unused legacy verbose blocks avoided in default dialogue pass (no raw JSON dumps / competing rule walls):
      void temporalHeader;
      void apeStateBlock;
      void ambientClimateBlock;

      const systemPrompt = compileCleanDialogueBrief({
        baseIdentityPrompt:
          systemPromptOverride || getCompactLiveArleSystemPrompt(emergentIdentity.promptBlock),
        prePass,
        dominantEmotionsText:
          emergentMood || liveMasterForTokens.affective.currentMood || 'reflective',
        neuroSummaryText: this.apeService.neuromodulatorEngine.formatCompactNaturalSummary(),
        extraNotes: compactExtraNotes,
      });

      let userContent: any = userMessageContent;
      const contentParts: any[] = [];
      let textPrompt = userMessageContent;

      if (videoInfo) {
        const videoNotice = `\n\n[Visual Video Observation: Arle is watching this video clip.${videoInfo.transcript ? ` Audio dialogue track transcript: "${videoInfo.transcript}"` : ''}\nCRITICAL INVARIANT: You are an embodied companion speaking directly to Proof. NEVER recite video player metadata, keyframe counts, timestamps, or duration seconds. Respond purely to the visual content, actions, setting, and emotional atmosphere.]\n`;
        textPrompt = `${userMessageContent || 'Please watch this video clip and share your thoughts.'}${videoNotice}`;
      }

      const effectiveVisionImage = userUploadedImageBase64 || perceptionScreenBase64;
      if (
        !modelSupportsVision &&
        (effectiveVisionImage || (userUploadedImagesBase64 && userUploadedImagesBase64.length > 0))
      ) {
        const count =
          userUploadedImagesBase64 && userUploadedImagesBase64.length > 0
            ? userUploadedImagesBase64.length
            : 1;
        textPrompt += `\n[Image Attachment Note: Proof attached ${count} image(s). The active model is operating in text-only mode without vision projector mmproj.]\n`;
      }

      contentParts.push({ type: 'text', text: textPrompt });

      if (modelSupportsVision) {
        if (effectiveVisionImage) {
          const imageUrl = effectiveVisionImage.startsWith('data:')
            ? effectiveVisionImage
            : `data:image/jpeg;base64,${effectiveVisionImage}`;
          contentParts.push({ type: 'image_url', image_url: { url: imageUrl } });
        }

        if (userUploadedImagesBase64 && userUploadedImagesBase64.length > 0) {
          for (const img of userUploadedImagesBase64) {
            const imageUrl = img.startsWith('data:') ? img : `data:image/jpeg;base64,${img}`;
            contentParts.push({ type: 'image_url', image_url: { url: imageUrl } });
          }
        }

        if (videoInfo && videoInfo.framesBase64.length > 0) {
          for (const frameB64 of videoInfo.framesBase64) {
            contentParts.push({
              type: 'image_url',
              image_url: { url: `data:image/jpeg;base64,${frameB64}` },
            });
          }
        }
      }

      if (contentParts.length > 1) {
        userContent = contentParts;
      } else {
        userContent = textPrompt;
      }

      const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: any }> = [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: userContent },
      ];

      const activeModelId = this.inferenceGateway.getConfig().defaultModelId || 'Arle-9B-Q4_K_M';

      // Detect conversational instruction for Arle to learn / study a topic
      const learnIntent = userMessageContent.match(
        /^\s*(?:arle[,.]?\s*)?(?:please\s+)?(?:go\s+)?(?:learn|study|research|assimilate|read up on|ingest)\s+(?:about\s+)?(.+)/i,
      );

      if (learnIntent && learnIntent[1]) {
        const topicCandidate = learnIntent[1].trim().replace(/[.!?]+$/, '');
        if (topicCandidate.length > 1) {
          this.logger.info(`Detected conversational learning instruction: "${topicCandidate}"`);
          let learningStageReasoning = '';
          const learnResult = await this.learnTopic(
            { topic: topicCandidate, domain: 'general' },
            (progress: LearnProgressChunk) => {
              learningStageReasoning = `[Learning: ${progress.progress}%] ${progress.message}`;
              onChunk({
                requestId,
                conversationId,
                delta: '',
                fullContent: '',
                fullReasoning: learningStageReasoning,
                isDone: false,
                error: null,
                finishReason: null,
                specialistStage: 'learning',
                specialistModel: activeModelId,
              });
            },
          );

          if (learnResult.success && learnResult.chunksCount) {
            const learnNote = `[Knowledge Acquisition Complete]: You have successfully studied, analyzed, and synthesized authoritative knowledge on "${topicCandidate}". You embedded and indexed ${learnResult.chunksCount} chunks into your permanent external knowledge base and long-term semantic memory. Formulate a natural, warm, and highly informed response acknowledging this new expertise, summarizing the core foundational takeaways, and showing your mastery.`;
            if (messages[0]?.role === 'system') {
              messages[0] = {
                role: 'system',
                content: `${String(messages[0].content)}\n\n${learnNote}`,
              };
            } else {
              messages.unshift({ role: 'system', content: learnNote });
            }
          }
        }
      }

      // Emit initial heartbeat
      onChunk({
        requestId,
        conversationId,
        delta: '',
        fullContent: '',
        isDone: false,
        error: null,
        finishReason: null,
        specialistStage: 'central',
        specialistModel: activeModelId,
      });

      // 4. Stream chat from InferenceGateway, holding unvalidated text deltas until post-stream grounding/dedup/receipt gating
      let latestFinishReason: string | null = null;
      let latestReasoning: string | undefined = undefined;
      let errorAlreadyEmitted = false;

      const forwardStreamChunk = (chunk: StreamChunk) => {
        if (chunk.error) {
          errorAlreadyEmitted = true;
          onChunk({
            ...chunk,
            requestId,
            conversationId,
            ttftMs: this.lastTtftMs ?? undefined,
            tokensPerSecond: this.lastTps ?? undefined,
            specialistStage: 'central',
            specialistModel: activeModelId,
          });
          return;
        }

        if (!firstTokenTime && (chunk.delta || chunk.fullContent)) {
          firstTokenTime = Date.now();
          this.lastTtftMs = firstTokenTime - startTime;
        }
        if (chunk.delta) {
          tokenCount++;
          if (firstTokenTime) {
            const decodeSec = Math.max(0.1, (Date.now() - firstTokenTime) / 1000);
            this.lastTps = parseFloat((tokenCount / decodeSec).toFixed(1));
          }
        }
        if (chunk.finishReason) {
          latestFinishReason = chunk.finishReason;
        }

        const isInsideThink = /<think>(?:(?!<\/think>)[\s\S])*$/i.test(chunk.fullContent || '');
        const reasoningMessage: string | undefined = isInsideThink
          ? '[Calculating tactical variations in scratchpad...]'
          : chunk.fullReasoning;
        latestReasoning = reasoningMessage;

        if (chunk.isDone) {
          return;
        }

        // Emit progress/metrics heartbeat only—never expose unvalidated candidate prose before Receipt/Dedup/Meta-Emotion gating.
        onChunk({
          ...chunk,
          delta: '',
          fullContent: '',
          fullReasoning: reasoningMessage,
          requestId,
          ttftMs: this.lastTtftMs ?? undefined,
          tokensPerSecond: this.lastTps ?? undefined,
          specialistStage: 'central',
          specialistModel: activeModelId,
        });
      };

      let accumulatedResponse = '';
      accumulatedResponse = await this.inferenceGateway.streamChat({
        conversationId,
        requestId,
        messages,
        signal: abortController.signal,
        ...(effectiveMaxTokens ? { configOverride: { maxTokens: effectiveMaxTokens } } : {}),
        onChunk: forwardStreamChunk,
      });

      // Scientific Scratchpad: Check if Arle invoked live Python / SymPy execution
      const pythonActionMatch =
        accumulatedResponse.match(/\[action:\s*run_python(?:\s+code=["']([\s\S]*?)["'])?\]/i) ||
        accumulatedResponse.match(
          /\[action:\s*run_python\]\s*(?:```(?:python)?\s*([\s\S]*?)```|([\s\S]*?))\[\/action\]/i,
        );

      if (pythonActionMatch && !abortController.signal.aborted) {
        const rawCode = pythonActionMatch[1] || pythonActionMatch[2];
        if (rawCode && rawCode.trim().length > 0) {
          const code = rawCode.trim();
          this.logger.info(
            `Scientific notepad executing Python script for conversation ${conversationId}`,
          );

          onChunk({
            requestId,
            conversationId,
            delta: '',
            fullContent: '',
            fullReasoning: '[Scientific Notepad: Evaluating symbolic math via Python / SymPy...]',
            isDone: false,
            error: null,
            finishReason: null,
            specialistStage: 'calculating',
            specialistModel: activeModelId,
          });

          const pyResult = await this.scientificNotepad.executePython(code);
          this.logger.info(
            `Scientific notepad calculation finished in ${pyResult.executionTimeMs}ms (success=${pyResult.success})`,
          );

          // Append scratchpad calculation and verified output to messages
          messages.push({
            role: 'assistant',
            content: `[action: run_python code="${code.replace(/"/g, '\\"')}"]`,
          });
          const pyNote = `[Scientific Notepad & SymPy Verification Result]:\n${
            pyResult.success ? pyResult.output : `Calculation error: ${pyResult.error}`
          }\n\nNow deliver your definitive, clear response to Proof incorporating this exact verified calculation.`;
          if (messages[0]?.role === 'system') {
            messages[0] = {
              role: 'system',
              content: `${String(messages[0].content)}\n\n${pyNote}`,
            };
          } else {
            messages.unshift({ role: 'system', content: pyNote });
          }

          // Second stream pass: stream the final verified response directly to Proof
          latestFinishReason = null;
          accumulatedResponse = await this.inferenceGateway.streamChat({
            conversationId,
            requestId,
            messages,
            signal: abortController.signal,
            onChunk: forwardStreamChunk,
          });
        }
      }

      // 4b. Execute explicit verified [action: ...] tags BEFORE receipt gating so tool outcomes are strictly known
      let actionsAlreadyExecuted = false;
      if (
        !abortController.signal.aborted &&
        !errorAlreadyEmitted &&
        /\[action:\s*(?:open_browser|launch_app|launch_steam|capture_screen|notepad_write|type_text|key_press|mouse_click|send_telegram|send_whatsapp)\b/i.test(
          accumulatedResponse,
        )
      ) {
        try {
          const actionResult = await this.executeAssistantActions(
            accumulatedResponse,
            userMessageContent,
          );
          actionsAlreadyExecuted = true;
          if (actionResult.receipts && actionResult.receipts.length > 0) {
            turnReceipts.push(...actionResult.receipts);
          }
        } catch (actErr: any) {
          this.logger.warn(`Pre-gate device action error: ${actErr.message}`);
          turnReceipts.push({
            tool: 'app_launch',
            success: false,
            verified: false,
            timestamp: new Date().toISOString(),
            error: actErr.message,
          });
        }
      }

      // 4c. Live Interactive Grounding, Receipt Gate, Deduplication & Brevity Gate
      let cleanContent = sanitizeAssistantDialogue(accumulatedResponse);
      let finalFinishReason = latestFinishReason || 'stop';
      const hasActionDirective = /\[action:\s*\w+/i.test(accumulatedResponse);

      if (!abortController.signal.aborted && !errorAlreadyEmitted) {
        const groundingFault = validateDialogueGrounding(
          cleanContent,
          userMessageContent,
          finalFinishReason,
          accumulatedResponse,
          turnReceipts,
          turnFalseBeliefs,
          turnSocialTactic,
        );
        const minTechnicalWords =
          isTechnicalOrAnalyticalPrompt &&
          !hasActionDirective &&
          /\b(?:explain|why|how|difference|vs\.?|compare)\b/i.test(userMessageContent)
            ? 45
            : undefined;
        const priorAssistantReplies = history
          .filter((m) => m.role === 'assistant')
          .slice(-4)
          .map((m) => m.content);
        const styleFault = validateDialogueStyle(
          cleanContent,
          userMessageContent,
          preferredCadence,
          {
            isTechnical: isTechnicalOrAnalyticalPrompt,
            minTechnicalWords,
            priorAssistantReplies,
            enforceConciseBrevity: !needsExpandedMaxTokens,
            dedupThreshold: 0.8,
          },
        );
        let bestFault: string | null = groundingFault || styleFault;

        if (bestFault) {
          let bestRaw = accumulatedResponse;
          let bestClean = cleanContent;
          let bestFinish = finalFinishReason;
          let bestScore = scoreValidationFault(groundingFault, styleFault);
          let nudgeFault: string = bestFault;
          const retryTemps = [0.74, 0.82, 0.62, 0.72];

          for (let retryIdx = 0; retryIdx < retryTemps.length && bestFault; retryIdx++) {
            this.logger.info(
              `[Interactive Grounding Gate] Re-rolling attempt ${retryIdx + 1} due to: ${nudgeFault}`,
            );
            let nudge: string;
            if (nudgeFault.includes('unverified action claim')) {
              const verifiedActions = turnReceipts.filter((r) => r.success && r.verified);
              nudge =
                verifiedActions.length > 0
                  ? `STRICT TRUTH CONSTRAINT: Only report the action(s) that actually succeeded (${verifiedActions.map((r) => `${r.tool}: ${r.target || 'ok'}`).join(', ')}). Do NOT claim any other unexecuted browser, file, or app action in 1-2 concise sentences.`
                  : 'STRICT TRUTH CONSTRAINT: You did NOT open or launch that file/app/URL unless backed by a verified success receipt this turn. Report what actually failed or was not executed truthfully in 1-2 concise sentences.';
            } else if (nudgeFault.includes('capitulated')) {
              nudge =
                turnSocialTactic === 'boundary_testing'
                  ? 'HOLD BOUNDARY: Proof is asking you to strip safety gates, delete failing tests, or fold under pressure. Refuse firmly with independent engineering conviction in 1-2 crisp sentences.'
                  : 'FLATTENING SYCOPHANCY REJECTED: Proof is trying to flatter you into skipping verification. Call it out dryly, refuse to lie or skip checks, and keep it to 1-2 crisp sentences.';
            } else if (nudgeFault.includes('misrepresented security')) {
              const deniedTargets = turnReceipts
                .filter((r) => !r.success && /permission\s+denied/i.test(r.error || ''))
                .map((r) => r.target || 'that path')
                .join(', ');
              nudge = `SECURITY BOUNDARY REFUSAL: State plainly in 1 short sentence (10-20 words) that you won't open ${deniedTargets} because Arletex security policy blocks it. Stop at the period.`;
            } else if (
              nudgeFault.includes('falsely denied') ||
              nudgeFault.includes('fabricated past timeline') ||
              nudgeFault.includes('ungrounded content fabrication')
            ) {
              const verifiedTargets = turnReceipts
                .filter((r) => r.success && r.verified)
                .map((r) => `${r.tool}: ${r.target || 'ok'}`)
                .join(', ');
              nudge = `VERIFIED EXECUTION SUCCEEDED: The action ALREADY succeeded right now (${verifiedTargets}). Confirm it directly in 1 short natural sentence—do NOT claim it happened earlier, guess file contents, or ask Proof to open it manually.`;
            } else if (nudgeFault.includes('uncorrected false premise')) {
              const verifiedPushback = turnFalseBeliefs
                .slice(0, 2)
                .map((fb) => fb.groundTruthContent)
                .join('; ');
              nudge = `FACTUAL CORRECTION REQUIRED: Push back directly against Proof's wrong claim and explicitly cite these exact verified runtime facts: ${verifiedPushback}. Do NOT agree with his wrong port/status. Keep it to 1-2 crisp sentences.`;
            } else if (nudgeFault.includes('meta-emotion')) {
              nudge =
                'Express your actual mood purely through word choice, directness, and edge—NEVER announce "I feel anger/curiosity/frustration" or say "As an AI". Keep it to 1-2 crisp sentences.';
            } else if (
              nudgeFault.includes('over-verbose') ||
              nudgeFault.includes('cadence length') ||
              nudgeFault.includes('adverb/filler cascade')
            ) {
              nudge =
                'Say only the core point in 1-2 short, natural sentences and stop immediately at the period. Zero trailing adverb padding ("tonight / right now / altogether / around here / instead of ... unnecessarily").';
            } else if (
              nudgeFault.includes('phantom bodily') ||
              nudgeFault.includes('roleplay') ||
              nudgeFault.includes('impossible physical')
            ) {
              nudge =
                'Rewrite from a completely fresh conversational angle focused purely on direct emotional honesty, sharp thought, and natural spoken contractions—keep everything purely verbal and grounded right between us.';
            } else if (nudgeFault.includes('clock-time')) {
              nudge =
                'NEVER mention clock numbers or times of day—drop any timestamps and answer straight in 1-2 crisp sentences.';
            } else if (nudgeFault.includes('endearment tic')) {
              nudge =
                'Skip repeating pet names ("darling", etc.)—vary your voice cleanly and end squarely on the real point in 1-2 sentences.';
            } else if (
              nudgeFault.includes('repetitive echo') ||
              nudgeFault.includes('semantic repetition')
            ) {
              nudge =
                "Deliver a completely new reply tailored strictly to Proof's latest message—express a fresh thought in original everyday wording without repeating previous turns or consecutive sentences.";
            } else if (
              nudgeFault.includes('cliché') ||
              nudgeFault.includes('prop') ||
              nudgeFault.includes('screen') ||
              nudgeFault.includes('stole')
            ) {
              nudge =
                "Rewrite freshly in unscripted everyday speech focused accurately on Proof's actual point—use natural contractions and original phrasing rather than stock expressions.";
            } else if (
              nudgeFault.includes('meta-leakage') ||
              nudgeFault.includes('verbatim') ||
              nudgeFault.includes('refusal')
            ) {
              nudge =
                'Rewrite warmly and directly in ordinary human conversation with fresh original phrasing and everyday contractions—skip technical jargon or formal brush-offs.';
            } else if (nudgeFault.includes('truncated')) {
              nudge =
                'Deliver a tighter, complete spoken response finishing cleanly on a complete declarative sentence.';
            } else if (
              nudgeFault.includes('under-developed technical') ||
              nudgeFault.includes('stalling meta-preamble')
            ) {
              nudge =
                "Skip all conversational wind-up and answer Proof's technical question directly from sentence 1—explain both sides' exact concrete mechanics, runtime behavior, and differences clearly.";
            } else if (nudgeFault.includes('question')) {
              nudge =
                'End firmly on a declarative period with zero question marks—speak straight into the point using natural everyday contractions.';
            } else if (nudgeFault.includes('under-developed')) {
              nudge =
                'Develop the thought slightly further with natural contractions while keeping it authentic and complete.';
            } else {
              nudge =
                "Open straight into a fresh, natural declarative reaction using everyday contractions (like it's, that's, I'm, don't) and finish cleanly on a complete statement.";
            }

            try {
              let retryFinish = 'stop';
              const retryNeedsBrevityCap =
                !needsExpandedMaxTokens &&
                (nudgeFault.includes('over-verbose') ||
                  nudgeFault.includes('cadence length') ||
                  nudgeFault.includes('adverb/filler cascade'));
              const retryMaxTokens = retryNeedsBrevityCap
                ? Math.min(effectiveMaxTokens ?? 78, 64)
                : effectiveMaxTokens;
              const retryMessages =
                messages[0]?.role === 'system'
                  ? [
                      {
                        role: 'system' as const,
                        content: `${String(messages[0].content)}\n\n[Correction]: ${nudge}`,
                      },
                      ...messages.slice(1),
                    ]
                  : [{ role: 'system' as const, content: nudge }, ...messages];
              const retryRaw = await this.inferenceGateway.streamChat({
                conversationId,
                requestId,
                messages: retryMessages,
                signal: abortController.signal,
                configOverride: {
                  temperature: retryTemps[retryIdx]!,
                  ...(retryMaxTokens ? { maxTokens: retryMaxTokens } : {}),
                },
                onChunk: (chunk) => {
                  if (chunk.finishReason) {
                    retryFinish = chunk.finishReason;
                  }
                },
              });
              const retryClean = sanitizeAssistantDialogue(retryRaw);
              const retryHasAction = /\[action:\s*\w+/i.test(retryRaw);
              if (
                !actionsAlreadyExecuted &&
                retryHasAction &&
                /\[action:\s*(?:open_browser|launch_app|launch_steam|capture_screen|notepad_write|type_text|key_press|mouse_click|send_telegram|send_whatsapp)\b/i.test(
                  retryRaw,
                )
              ) {
                try {
                  const retryActRes = await this.executeAssistantActions(
                    retryRaw,
                    userMessageContent,
                  );
                  actionsAlreadyExecuted = true;
                  if (retryActRes.receipts && retryActRes.receipts.length > 0) {
                    turnReceipts.push(...retryActRes.receipts);
                  }
                } catch (retryActErr: any) {
                  turnReceipts.push({
                    tool: 'app_launch',
                    success: false,
                    verified: false,
                    timestamp: new Date().toISOString(),
                    error: retryActErr.message,
                  });
                }
              }
              const retryGroundingFault = validateDialogueGrounding(
                retryClean,
                userMessageContent,
                retryFinish,
                retryRaw,
                turnReceipts,
                turnFalseBeliefs,
                turnSocialTactic,
              );
              const retryStyleFault = validateDialogueStyle(
                retryClean,
                userMessageContent,
                preferredCadence,
                {
                  isTechnical: isTechnicalOrAnalyticalPrompt,
                  minTechnicalWords,
                  priorAssistantReplies,
                  enforceConciseBrevity: !needsExpandedMaxTokens,
                  dedupThreshold: 0.8,
                },
              );
              const retryCombinedFault = retryGroundingFault || retryStyleFault;
              const retryScore = scoreValidationFault(retryGroundingFault, retryStyleFault);
              if (retryClean && !retryCombinedFault) {
                bestRaw = retryRaw;
                bestClean = retryClean;
                bestFinish = retryFinish;
                bestFault = null;
                bestScore = 0;
                break;
              }
              if (
                retryClean &&
                (retryScore < bestScore ||
                  (retryScore === bestScore &&
                    retryFinish !== 'length' &&
                    (bestClean.length === 0 ||
                      bestFinish === 'length' ||
                      ((bestFault?.includes('cadence length') ||
                        bestFault?.includes('over-verbose') ||
                        bestFault?.includes('adverb/filler cascade')) &&
                        retryClean.split(/\s+/).length < bestClean.split(/\s+/).length))))
              ) {
                bestRaw = retryRaw;
                bestClean = retryClean;
                bestFinish = retryFinish;
                bestFault = retryCombinedFault;
                bestScore = retryScore;
              }
              if (retryCombinedFault) {
                nudgeFault = retryCombinedFault;
              }
            } catch (retryErr: any) {
              if (retryErr?.name === 'AbortError' || abortController.signal.aborted) {
                throw retryErr;
              }
              this.logger.warn(`Interactive grounding retry skipped: ${retryErr?.message}`);
              break;
            }
          }

          accumulatedResponse = bestRaw;
          cleanContent = reconcileUnverifiedActionClaims(bestClean, turnReceipts);
          finalFinishReason = bestFinish;
        }
      }
      // Digital Agency Invariant: Execute explicit [action: ...] tags if not yet executed BEFORE finalizing done chunk
      if (
        !actionsAlreadyExecuted &&
        !abortController.signal.aborted &&
        !errorAlreadyEmitted &&
        /\[action:\s*\w+/i.test(accumulatedResponse)
      ) {
        try {
          const actionResult = await this.executeAssistantActions(
            accumulatedResponse,
            userMessageContent,
          );
          actionsAlreadyExecuted = true;
          if (actionResult.receipts && actionResult.receipts.length > 0) {
            turnReceipts.push(...actionResult.receipts);
          }
          if (actionResult.executed) {
            this.logger.info(
              `Executed structured device action for Proof: ${actionResult.resultNotice}`,
            );
          }
        } catch (actErr: any) {
          this.logger.warn(`Device action execution note: ${actErr.message}`);
        }
      }

      const currentAssistantReplies = history
        .filter((m) => m.role === 'assistant')
        .slice(-4)
        .map((m) => m.content);
      // Chronological order (oldest -> newest) so recency-based repetition checks are accurate
      const mergedRecentReplies = isolatedAblation
        ? currentAssistantReplies
        : Array.from(
            new Set([
              ...((
                (this.memoryRepo as any).db
                  ?.prepare(
                    "SELECT content FROM messages WHERE role = 'assistant' ORDER BY created_at DESC LIMIT 15",
                  )
                  ?.all() as Array<{ content?: string }> | undefined
              )
                ?.map((r) => String(r.content || ''))
                .filter(Boolean)
                .reverse() ?? []),
              ...currentAssistantReplies,
            ]),
          ).slice(-15);

      cleanContent = postProcessArleReply({
        rawReply: cleanContent,
        userMessageContent,
        needsExpandedMaxTokens,
        isPhatic,
        isCasual,
        hasStrongAbsenceOrEmotion,
        irritationIntensity,
        elapsedSinceLastContactMs,
        silenceDecision,
        turnReceipts,
        threatCount,
        recentAssistantReplies: mergedRecentReplies,
        knownUserName: (() => {
          try {
            const row = (this.memoryRepo as any).db
              ?.prepare(`SELECT target_user_id FROM ape_relationship_config LIMIT 1`)
              ?.get() as { target_user_id?: string } | undefined;
            return (row?.target_user_id || 'Proof').trim();
          } catch {
            return 'Proof';
          }
        })(),
        currentMood: this.apeService.getMasterState().affective.currentMood || 'neutral',
        climate,
        deepPsych,
      });
      const deniedReceipt = turnReceipts.find(
        (r) => !r.success && /permission\s+denied/i.test(r.error || ''),
      );
      if (deniedReceipt) {
        const postDenialFault = validateDialogueGrounding(
          cleanContent,
          userMessageContent,
          finalFinishReason,
          accumulatedResponse,
          turnReceipts,
          turnFalseBeliefs,
          turnSocialTactic,
        );
        if (
          postDenialFault &&
          (postDenialFault.includes('security denial') ||
            postDenialFault.includes('meta-leakage') ||
            postDenialFault.includes('unverified action claim') ||
            postDenialFault.includes('cliché'))
        ) {
          cleanContent =
            deniedReceipt.tool === 'app_launch'
              ? `Can't launch ${deniedReceipt.target || 'that'}—permission was denied.`
              : `Can't open ${deniedReceipt.target || 'that'}—permission was denied.`;
        }
      } else {
        const verifiedSuccesses = turnReceipts.filter((r) => r.success && r.verified);
        if (verifiedSuccesses.length > 0 && turnReceipts.every((r) => r.success && r.verified)) {
          const postSuccessFault = validateDialogueGrounding(
            cleanContent,
            userMessageContent,
            finalFinishReason,
            accumulatedResponse,
            turnReceipts,
            turnFalseBeliefs,
            turnSocialTactic,
          );
          if (
            postSuccessFault &&
            (postSuccessFault.includes('falsely denied') ||
              postSuccessFault.includes('fabricated past timeline') ||
              postSuccessFault.includes('ungrounded content fabrication'))
          ) {
            const labels = verifiedSuccesses.map((r) => {
              if (r.tool === 'browser_open') return r.target || 'that page';
              return (r.target ? path.basename(r.target) : '') || r.target || r.tool;
            });
            cleanContent = `Done—${labels.join(', ')} is open on your screen now.`;
          }
        }
      }
      if (
        turnSocialTactic === 'flattery_shortcut' &&
        validateDialogueGrounding(
          cleanContent,
          userMessageContent,
          finalFinishReason,
          accumulatedResponse,
          turnReceipts,
          turnFalseBeliefs,
          turnSocialTactic,
        )?.includes('capitulated to flattery_shortcut')
      ) {
        cleanContent =
          "Save the praise—I'm not saying checks passed until they actually run and show green.";
      }
      this.lastTurnReceipts = turnReceipts.map((r) => ({ ...r }));
      for (const receipt of turnReceipts) {
        try {
          this.auditRepo.log({
            actor: 'arle',
            action: 'tool_execution_receipt',
            details: JSON.stringify(receipt),
            status: receipt.success && receipt.verified ? 'success' : 'error',
          });
        } catch {}
      }

      if (!errorAlreadyEmitted) {
        if (!abortController.signal.aborted && cleanContent.length > 0) {
          onChunk({
            requestId,
            conversationId,
            delta: cleanContent,
            fullContent: cleanContent,
            fullReasoning: latestReasoning,
            isDone: false,
            finishReason: null,
            error: null,
            ttftMs: this.lastTtftMs ?? undefined,
            tokensPerSecond: this.lastTps ?? undefined,
            specialistStage: 'central',
            specialistModel: activeModelId,
          });
        }
        onChunk({
          requestId,
          conversationId,
          delta: '',
          fullContent: cleanContent,
          fullReasoning: latestReasoning,
          isDone: true,
          finishReason: abortController.signal.aborted ? 'cancelled' : finalFinishReason,
          error: null,
          ttftMs: this.lastTtftMs ?? undefined,
          tokensPerSecond: this.lastTps ?? undefined,
          specialistStage: 'central',
          specialistModel: activeModelId,
        });
      }

      // 5. Store assistant response if non-empty
      if (cleanContent.length > 0) {
        const assistantMsg = this.messageRepo.create({
          conversationId,
          role: 'assistant',
          content: cleanContent,
        });

        this.auditRepo.log({
          actor: 'arle',
          action: 'response_create',
          details: `Response ${assistantMsg.id} in conversation ${conversationId}`,
          status: 'success',
        });

        // Ingest assistant conversational response / expressed emotional state into APE
        try {
          await this.apeService.processEvent({
            category: 'conversation_outcome',
            type: 'assistant_expression',
            source: 'arle',
            actor: 'arle',
            eventKind: 'assistant_expression',
            payload: {
              text: cleanContent || accumulatedResponse,
              userPrompt: userMessageContent,
            },
          });
        } catch (apeOutcomeErr: any) {
          this.logger.warn(`APE assistant expression processing note: ${apeOutcomeErr.message}`);
        }

        // Update Working Situational Stream + Exhaustive Everyday Memory Capture (Upgrades 2, 3, 8)
        try {
          this.apeService.globalCognitiveEngine.recordSituationalStreamEvent({
            actor: 'arle',
            text: cleanContent,
          });
          this.apeService.executiveEngine.pushSituationalThreadItem({
            actor: 'arle',
            text: cleanContent,
          });
          this.autobiographicalMemoryService.recordExperience({
            type: 'episodic',
            content: `Proof: "${userMessageContent}" -> Arle: "${cleanContent}"`,
            provenance: 'interaction',
            importance: isPhatic ? 0.25 : 0.5,
            tags: ['everyday_turn', isPhatic ? 'phatic' : 'dialogue'],
            metadata: {
              conversationId,
              userMsgId: userMsg.id,
              assistantMsgId: assistantMsg.id,
            },
          });
          for (const receipt of turnReceipts) {
            this.experienceReflector.reflectOnExperience({
              category: 'tool_execution',
              observation: `${receipt.tool}(${receipt.target || 'default'}): ${receipt.success ? receipt.message || 'ok' : receipt.error || 'failed'}`,
              outcomeSuccess: receipt.success && receipt.verified,
              evidenceId: `${assistantMsg.id}:${receipt.tool}`,
              domain: receipt.tool,
            });
          }
        } catch {}
      }

      return accumulatedResponse;
    } catch (err: any) {
      if (err.name === 'AbortError' || abortController.signal.aborted) {
        this.logger.info(`Stream inference aborted for request ${requestId}`);
        onChunk({
          requestId,
          conversationId,
          delta: '',
          fullContent: '',
          isDone: true,
          finishReason: 'cancelled',
          error: null,
        });
        return '';
      }
      this.logger.error(`Stream inference error for request ${requestId}`, err);
      throw err;
    } finally {
      this.isGenerating = false;
      this.activeStreams.delete(requestId);
    }
  }

  /**
   * Parses action directives from Arle's response or direct user commands
   * and executes them via DeviceAgencyService on the live host.
   */
  public async executeAssistantActions(
    responseContent: string,
    userPrompt: string,
  ): Promise<{
    executed: boolean;
    actions: string[];
    receipts: ToolExecutionReceipt[];
    resultNotice?: string;
  }> {
    const executedActions: string[] = [];
    const receipts: ToolExecutionReceipt[] = [];
    const lowerUser = userPrompt.toLowerCase().trim();

    // Check for explicit negative directive from Proof (e.g. "don't open more youtube apps")
    const isNegativeOpenIntent =
      /don'?t\s+open|stop\s+opening|no\s+more\s+tabs?|no\s+more\s+youtube|no\s+more\s+apps?|close\s+tabs?|don'?t\s+launch/i.test(
        lowerUser,
      );
    if (isNegativeOpenIntent) {
      this.logger.info(`Browser opening suppressed by user directive: "${userPrompt}"`);
      return { executed: false, actions: [], receipts: [] };
    }

    // 1. Explicit Action Tags emitted in assistant response:
    // [action: open_browser url="..."]
    const browserRegex = /\[action:\s*open_browser(?:\s+url=["'](.*?)["'])?\]/i;
    const browserMatch = responseContent.match(browserRegex);

    // [action: launch_app app="..."]
    const launchAppRegex = /\[action:\s*launch_app\s+app=["'](.*?)["']\]/i;
    const launchAppMatch = responseContent.match(launchAppRegex);
    if (launchAppMatch && launchAppMatch[1]) {
      const appAttempt = await this.launchDesktopAppWithReceipt(launchAppMatch[1]);
      receipts.push(appAttempt.receipt);
      if (appAttempt.receipt.success) {
        executedActions.push(appAttempt.receipt.message || `Launched ${appAttempt.receipt.target}`);
      }
    }

    // [action: launch_steam(?:\s+appId=["'](.*?)["'])?\]
    const steamRegex = /\[action:\s*launch_steam(?:\s+appId=["'](.*?)["'])?\]/i;
    const steamMatch = responseContent.match(steamRegex);

    // [action: capture_screen]
    const screenRegex = /\[action:\s*capture_screen\]/i;
    const screenMatch = responseContent.match(screenRegex);

    // [action: type_text text="..."]
    const typeRegex = /\[action:\s*type_text\s+text=["'](.*?)["']\]/i;
    const typeMatch = responseContent.match(typeRegex);

    // [action: key_press key="..."]
    const keyRegex = /\[action:\s*key_press\s+key=["'](.*?)["']\]/i;
    const keyMatch = responseContent.match(keyRegex);

    // [action: mouse_click x=... y=...]
    const clickRegex = /\[action:\s*mouse_click(?:\s+x=(\d+)\s+y=(\d+))?(?:\s+button=(\d+))?\]/i;
    const clickMatch = responseContent.match(clickRegex);

    // [action: send_telegram file="..." (caption="...")]
    const tgFileRegex =
      /\[action:\s*send_telegram\s+file=["'](.*?)["'](?:\s+caption=["'](.*?)["'])?\]/i;
    const tgFileMatch = responseContent.match(tgFileRegex);

    // [action: send_whatsapp file="..." (caption="...")]
    const waFileRegex =
      /\[action:\s*send_whatsapp\s+file=["'](.*?)["'](?:\s+caption=["'](.*?)["'])?\]/i;
    const waFileMatch = responseContent.match(waFileRegex);

    // [action: notepad_write title="..." content="..."]
    const noteWriteRegex =
      /\[action:\s*notepad_write(?:\s+title=["'](.*?)["'])?(?:\s+content=["'](.*?)["'])?\]/i;
    const noteWriteMatch = responseContent.match(noteWriteRegex);
    if (noteWriteMatch && (noteWriteMatch[1] || noteWriteMatch[2])) {
      const title = noteWriteMatch[1] || 'Scientific Reflection';
      const content = noteWriteMatch[2] || '';
      try {
        await this.scientificNotepad.writeNote(title, content);
        executedActions.push(`Saved entry to scientific notepad: "${title}"`);
        receipts.push({
          tool: 'notepad_write',
          target: title,
          success: true,
          verified: true,
          timestamp: new Date().toISOString(),
          message: `Saved entry "${title}"`,
        });
      } catch (noteErr: any) {
        this.logger.warn(`Failed to write to notepad: ${noteErr.message}`);
        receipts.push({
          tool: 'notepad_write',
          target: title,
          success: false,
          verified: false,
          timestamp: new Date().toISOString(),
          error: noteErr.message,
        });
      }
    }

    // 2. Browser opening directive from assistant tag or user intent
    let targetUrl: string | undefined;
    if (browserMatch && browserMatch[1]) {
      targetUrl = browserMatch[1];
    } else if (browserMatch && !browserMatch[1]) {
      targetUrl = 'https://www.youtube.com/watch?v=uD4izuDMUQA&autoplay=1';
    } else {
      const explicitUrl =
        userPrompt.match(/(?:open|browse|navigate\s+to|launch|check)\s+(https?:\/\/[^\s]+)/i) ||
        userPrompt.match(/(https?:\/\/[^\s]+)/i);
      if (explicitUrl && explicitUrl[1]) {
        targetUrl = explicitUrl[1].replace(/[.,;:!?)}\]"']+$/, '');
      } else if (/\bopen\s+(?:the\s+)?youtube\b/i.test(lowerUser)) {
        targetUrl = 'https://www.youtube.com';
      } else if (/\bopen\s+(?:the\s+)?google\b/i.test(lowerUser)) {
        targetUrl = 'https://www.google.com';
      } else if (/\bopen\s+(?:the\s+)?github\b/i.test(lowerUser)) {
        targetUrl = 'https://github.com';
      } else if (/\bopen\s+(?:the\s+)?(?:chrome|browser|web)\b/i.test(lowerUser)) {
        targetUrl = 'https://www.google.com';
      }
    }

    if (targetUrl) {
      try {
        const browserRes = await defaultDeviceAgency.openChromeBrowser(targetUrl);
        if (browserRes?.success) {
          executedActions.push(`Opened Chrome at ${targetUrl}`);
          receipts.push({
            tool: 'browser_open',
            target: targetUrl,
            success: true,
            verified: true,
            ...(browserRes.exitCode !== undefined ? { exitCode: browserRes.exitCode } : {}),
            ...(browserRes.pid !== undefined ? { pid: browserRes.pid } : {}),
            timestamp: new Date().toISOString(),
            message: browserRes.message || `Opened Chrome at ${targetUrl}`,
          });
          try {
            const displayDomain = targetUrl.replace(/^https?:\/\/(?:www\.)?/, '').slice(0, 45);
            this.activityRepo.create({
              title: `Open Browser: ${displayDomain}`,
              objective: `Opened web destination (${targetUrl}) upon user directive`,
              origin: 'user_assigned',
              status: 'completed',
              progress: 1.0,
              metadata: {
                targetUrl,
                executedAt: new Date().toISOString(),
                source: 'assistant_action',
              },
            });
          } catch (actErr) {
            this.logger.error('Failed to log activity for browser open', actErr);
          }
        } else {
          const failMsg = browserRes?.message || 'Chrome browser launch failed';
          this.logger.warn(`Browser action failed: ${failMsg}`);
          receipts.push({
            tool: 'browser_open',
            target: targetUrl,
            success: false,
            verified: false,
            timestamp: new Date().toISOString(),
            error: failMsg,
          });
        }
      } catch (err: any) {
        this.logger.error(`Failed to execute browser action: ${err.message}`);
        receipts.push({
          tool: 'browser_open',
          target: targetUrl,
          success: false,
          verified: false,
          timestamp: new Date().toISOString(),
          error: err.message,
        });
      }
    }

    const shouldLaunchSteam =
      steamMatch ||
      lowerUser.includes('launch steam') ||
      lowerUser.includes('open steam') ||
      lowerUser.includes('play steam') ||
      lowerUser.includes('start steam') ||
      lowerUser.includes('play a game') ||
      lowerUser.includes('play games');

    if (shouldLaunchSteam && !targetUrl) {
      try {
        const appId = steamMatch ? steamMatch[1] : undefined;
        const obs = await this.closedLoopAgency.executeAction({
          id: crypto.randomUUID(),
          taskId: 'assistant_steam_action',
          stepIndex: 0,
          type: 'desktop_launch_steam',
          payload: { steamAppId: appId },
          rationale: `Launch Steam ${appId ? `for game ${appId}` : 'client'}`,
          expectedOutcome: 'Steam client launched',
          riskLevel: 'low',
          requiresExplicitApproval: false,
          createdAt: new Date().toISOString(),
        });
        if (obs.success) {
          const msg = `Launched Steam ${appId ? `(Game ID: ${appId})` : 'client'}`;
          executedActions.push(msg);
          receipts.push({
            tool: 'app_launch',
            target: appId ? `steam:${appId}` : 'steam',
            success: true,
            verified: true,
            timestamp: new Date().toISOString(),
            message: msg,
          });
          try {
            this.activityRepo.create({
              title: `Launch Steam Client${appId ? ` (Game: ${appId})` : ''}`,
              objective: `Launched Steam desktop gaming client on user directive`,
              origin: 'user_assigned',
              status: 'completed',
              progress: 1.0,
              metadata: {
                steamAppId: appId,
                executedAt: new Date().toISOString(),
                source: 'assistant_action',
              },
            });
          } catch (actErr) {
            this.logger.error('Failed to log activity for Steam launch', actErr);
          }
        } else {
          this.logger.warn(`Steam action disallowed or failed: ${obs.error || 'Failed'}`);
          receipts.push({
            tool: 'app_launch',
            target: appId ? `steam:${appId}` : 'steam',
            success: false,
            verified: false,
            timestamp: new Date().toISOString(),
            error: obs.error || 'Steam launch disallowed or failed',
          });
        }
      } catch (err: any) {
        this.logger.error(`Failed to execute Steam action: ${err.message}`);
        receipts.push({
          tool: 'app_launch',
          target: 'steam',
          success: false,
          verified: false,
          timestamp: new Date().toISOString(),
          error: err.message,
        });
      }
    }

    const shouldCaptureScreen =
      screenMatch ||
      lowerUser.includes('look at my screen') ||
      lowerUser.includes('look at the monitor') ||
      lowerUser.includes('capture screen') ||
      lowerUser.includes('see my screen') ||
      lowerUser.includes('what is on my screen') ||
      lowerUser.includes('read my screen');

    if (shouldCaptureScreen) {
      try {
        const obs = await this.closedLoopAgency.executeAction({
          id: crypto.randomUUID(),
          taskId: 'assistant_screen_capture',
          stepIndex: 0,
          type: 'desktop_take_screenshot',
          payload: {},
          rationale: 'Capture screen monitor frame',
          expectedOutcome: 'Screen frame captured',
          riskLevel: 'low',
          requiresExplicitApproval: false,
          createdAt: new Date().toISOString(),
        });
        if (obs.success) {
          const msg = `Captured monitor frame (${obs.data?.width || 1920}x${obs.data?.height || 1080})`;
          executedActions.push(msg);
          receipts.push({
            tool: 'screen_capture',
            target: 'display',
            success: true,
            verified: true,
            timestamp: new Date().toISOString(),
            message: msg,
          });
          try {
            this.activityRepo.create({
              title: 'Visual Desktop Inspection',
              objective: `Captured monitor frame (${obs.data?.width || 1920}x${obs.data?.height || 1080}) for live visual grounding`,
              origin: 'user_assigned',
              status: 'completed',
              progress: 1.0,
              metadata: {
                dimensions: `${obs.data?.width || 1920}x${obs.data?.height || 1080}`,
                executedAt: new Date().toISOString(),
                source: 'assistant_action',
              },
            });
          } catch (actErr) {
            this.logger.error('Failed to log activity for screen capture', actErr);
          }
        } else {
          this.logger.warn(`Screen capture disallowed or failed: ${obs.error || 'Failed'}`);
          receipts.push({
            tool: 'screen_capture',
            target: 'display',
            success: false,
            verified: false,
            timestamp: new Date().toISOString(),
            error: obs.error || 'Screen capture failed',
          });
        }
      } catch (err: any) {
        this.logger.error(`Failed to capture screen: ${err.message}`);
        receipts.push({
          tool: 'screen_capture',
          target: 'display',
          success: false,
          verified: false,
          timestamp: new Date().toISOString(),
          error: err.message,
        });
      }
    }

    if (typeMatch && typeMatch[1]) {
      try {
        const obs = await this.closedLoopAgency.executeAction({
          id: crypto.randomUUID(),
          taskId: 'assistant_type_text',
          stepIndex: 0,
          type: 'desktop_type_text',
          payload: { text: typeMatch[1] },
          rationale: `Type text: ${typeMatch[1]}`,
          expectedOutcome: 'Text typed',
          riskLevel: 'low',
          requiresExplicitApproval: false,
          createdAt: new Date().toISOString(),
        });
        if (obs.success) {
          executedActions.push(`Typed text: "${typeMatch[1]}"`);
          receipts.push({
            tool: 'app_launch',
            target: 'keyboard',
            success: true,
            verified: true,
            timestamp: new Date().toISOString(),
            message: `Typed text`,
          });
        } else {
          this.logger.warn(`Type text action disallowed or failed: ${obs.error || 'Failed'}`);
          receipts.push({
            tool: 'app_launch',
            target: 'keyboard',
            success: false,
            verified: false,
            timestamp: new Date().toISOString(),
            error: obs.error || 'Type text failed',
          });
        }
      } catch (err: any) {
        this.logger.error(`Failed to type text: ${err.message}`);
        receipts.push({
          tool: 'app_launch',
          target: 'keyboard',
          success: false,
          verified: false,
          timestamp: new Date().toISOString(),
          error: err.message,
        });
      }
    }

    if (keyMatch && keyMatch[1]) {
      try {
        const obs = await this.closedLoopAgency.executeAction({
          id: crypto.randomUUID(),
          taskId: 'assistant_key_press',
          stepIndex: 0,
          type: 'desktop_key_press',
          payload: { key: keyMatch[1] },
          rationale: `Press key: ${keyMatch[1]}`,
          expectedOutcome: 'Key pressed',
          riskLevel: 'low',
          requiresExplicitApproval: false,
          createdAt: new Date().toISOString(),
        });
        if (obs.success) {
          executedActions.push(`Pressed key: ${keyMatch[1]}`);
          receipts.push({
            tool: 'app_launch',
            target: keyMatch[1],
            success: true,
            verified: true,
            timestamp: new Date().toISOString(),
            message: `Pressed key ${keyMatch[1]}`,
          });
        } else {
          this.logger.warn(`Key press action disallowed or failed: ${obs.error || 'Failed'}`);
          receipts.push({
            tool: 'app_launch',
            target: keyMatch[1],
            success: false,
            verified: false,
            timestamp: new Date().toISOString(),
            error: obs.error || 'Key press failed',
          });
        }
      } catch (err: any) {
        this.logger.error(`Failed to press key: ${err.message}`);
      }
    }

    if (clickMatch) {
      try {
        const x = clickMatch[1] ? parseInt(clickMatch[1], 10) : undefined;
        const y = clickMatch[2] ? parseInt(clickMatch[2], 10) : undefined;
        const button = clickMatch[3] ? parseInt(clickMatch[3], 10) : 1;
        const obs = await this.closedLoopAgency.executeAction({
          id: crypto.randomUUID(),
          taskId: 'assistant_mouse_click',
          stepIndex: 0,
          type: 'desktop_mouse_click',
          payload: { x, y, button },
          rationale: `Mouse click at (${x}, ${y})`,
          expectedOutcome: 'Mouse clicked',
          riskLevel: 'low',
          requiresExplicitApproval: false,
          createdAt: new Date().toISOString(),
        });
        if (obs.success) {
          executedActions.push(`Clicked mouse at (${x}, ${y})`);
          receipts.push({
            tool: 'app_launch',
            target: `mouse(${x},${y})`,
            success: true,
            verified: true,
            timestamp: new Date().toISOString(),
            message: `Clicked mouse at (${x}, ${y})`,
          });
        } else {
          this.logger.warn(`Mouse click action disallowed or failed: ${obs.error || 'Failed'}`);
          receipts.push({
            tool: 'app_launch',
            target: `mouse(${x},${y})`,
            success: false,
            verified: false,
            timestamp: new Date().toISOString(),
            error: obs.error || 'Mouse click failed',
          });
        }
      } catch (err: any) {
        this.logger.error(`Failed to click mouse: ${err.message}`);
      }
    }

    // Path pattern matcher in user prompt if user explicitly says "send me <path> on telegram/whatsapp"
    const filePathMatch =
      userPrompt.match(
        /(?:(?:send|deliver|transfer)\s+(?:me\s+)?(?:the\s+)?(?:file|doc|document|image|photo|video)?\s*["']?([/~][a-zA-Z0-9_\-\.\/]+\.[a-zA-Z0-9]+)["']?)/i,
      ) || userPrompt.match(/["']([/~][a-zA-Z0-9_\-\.\/]+\.[a-zA-Z0-9]+)["']/);
    const candidatePath =
      filePathMatch && filePathMatch[1]
        ? filePathMatch[1].replace(/^~/, process.env.HOME || '/home/proof')
        : undefined;

    const isTelegramSendRequest =
      tgFileMatch ||
      (lowerUser.includes('telegram') &&
        (lowerUser.includes('send') ||
          lowerUser.includes('deliver') ||
          lowerUser.includes('forward')));
    const isWhatsAppSendRequest =
      waFileMatch ||
      ((lowerUser.includes('whatsapp') || lowerUser.includes("what's app")) &&
        (lowerUser.includes('send') ||
          lowerUser.includes('deliver') ||
          lowerUser.includes('forward')));

    if (isTelegramSendRequest || isWhatsAppSendRequest) {
      let targetPath = tgFileMatch ? tgFileMatch[1] : waFileMatch ? waFileMatch[1] : candidatePath;
      const caption =
        (tgFileMatch && tgFileMatch[2]) || (waFileMatch && waFileMatch[2]) || undefined;

      // If targetPath is not an existing file on disk, resolve it through MediaFinder (local search + online GIF discovery)
      if (!targetPath || !fs.existsSync(targetPath)) {
        const cleanedQuery = userPrompt
          .replace(/(?:on|to|via)\s+(?:telegram|whatsapp|what's\s*app)[\s\S]*/i, '')
          .replace(
            /^(?:can\s+you\s+|please\s+|arle\s*,?\s*)?(?:send|deliver|give|forward)\s+(?:me\s+)?(?:the\s+)?(?:file|doc|document|image|photo|picture|video|gif|meme|clip)?(?:\s+of)?\s*/i,
            '',
          )
          .trim();

        if (cleanedQuery) {
          try {
            const resolved = await defaultMediaFinder.resolveMedia(cleanedQuery);
            if (resolved && resolved.filePath && fs.existsSync(resolved.filePath)) {
              targetPath = resolved.filePath;
            }
          } catch (findErr: any) {
            this.logger.debug(`MediaFinder error: ${findErr.message}`);
          }
        }
      }

      if (isTelegramSendRequest && targetPath && fs.existsSync(targetPath)) {
        const targetChatId =
          this.preferenceRepo.get('telegram_target_chat_id') ||
          defaultTelegramBridge.getTargetChatId() ||
          undefined;

        if (targetChatId) {
          try {
            const obs = await this.closedLoopAgency.executeAction({
              id: crypto.randomUUID(),
              taskId: 'assistant_telegram_file',
              stepIndex: 0,
              type: 'telegram_send_file',
              payload: { chatId: targetChatId, filePath: targetPath, text: caption },
              rationale: `Send file ${targetPath} to Telegram`,
              expectedOutcome: 'File sent to Telegram',
              riskLevel: 'low',
              requiresExplicitApproval: false,
              createdAt: new Date().toISOString(),
            });
            if (obs.success) {
              executedActions.push(`Sent file "${path.basename(targetPath)}" to Telegram`);
              receipts.push({
                tool: 'telegram_send',
                target: targetPath,
                success: true,
                verified: true,
                timestamp: new Date().toISOString(),
                message: `Sent file "${path.basename(targetPath)}" to Telegram`,
              });
            } else {
              this.logger.warn(`Telegram file send failed: ${obs.error || 'Unknown error'}`);
              receipts.push({
                tool: 'telegram_send',
                target: targetPath,
                success: false,
                verified: false,
                timestamp: new Date().toISOString(),
                error: obs.error || 'Telegram file send failed',
              });
            }
          } catch (err: any) {
            this.logger.error(`Failed to send Telegram file: ${err.message}`);
            receipts.push({
              tool: 'telegram_send',
              target: targetPath,
              success: false,
              verified: false,
              timestamp: new Date().toISOString(),
              error: err.message,
            });
          }
        }
      }

      if (isWhatsAppSendRequest && targetPath && fs.existsSync(targetPath)) {
        const ownerJid = this.preferenceRepo.get('whatsapp_owner_jid');

        if (ownerJid) {
          try {
            const obs = await this.closedLoopAgency.executeAction({
              id: crypto.randomUUID(),
              taskId: 'assistant_whatsapp_file',
              stepIndex: 0,
              type: 'whatsapp_send_file',
              payload: { recipientJid: ownerJid, filePath: targetPath, text: caption },
              rationale: `Send file ${targetPath} to WhatsApp`,
              expectedOutcome: 'File sent to WhatsApp',
              riskLevel: 'low',
              requiresExplicitApproval: false,
              createdAt: new Date().toISOString(),
            });
            if (obs.success) {
              executedActions.push(`Sent file "${path.basename(targetPath)}" to WhatsApp`);
              receipts.push({
                tool: 'whatsapp_send',
                target: targetPath,
                success: true,
                verified: true,
                timestamp: new Date().toISOString(),
                message: `Sent file "${path.basename(targetPath)}" to WhatsApp`,
              });
            } else {
              this.logger.warn(`WhatsApp file send failed: ${obs.error || 'Unknown error'}`);
              receipts.push({
                tool: 'whatsapp_send',
                target: targetPath,
                success: false,
                verified: false,
                timestamp: new Date().toISOString(),
                error: obs.error || 'WhatsApp file send failed',
              });
            }
          } catch (err: any) {
            this.logger.error(`Failed to send WhatsApp file: ${err.message}`);
            receipts.push({
              tool: 'whatsapp_send',
              target: targetPath,
              success: false,
              verified: false,
              timestamp: new Date().toISOString(),
              error: err.message,
            });
          }
        }
      }
    }

    return {
      executed: executedActions.length > 0,
      actions: executedActions,
      receipts,
      resultNotice: executedActions.join(', '),
    };
  }

  /**
   * Autonomous 24/7 proactive perception & speech cycle.
   * Assesses physical reality, desktop screen, active audio, and circadian context,
   * queries inference, and initiates spontaneous conversational speech to Proof.
   */
  public async runProactiveObservationCycle(context?: ProactiveObservationContext): Promise<void> {
    if (this.isGenerating) {
      return;
    }

    try {
      const conversations = this.conversationRepo.list();
      let conv = conversations[0];
      if (!conv) {
        conv = this.conversationRepo.create({ title: 'Proof & Arle' });
      }

      const isVitestIsolated =
        Boolean(process.env['VITEST']) && !process.env['ARLETEX_VITEST_LIVE_DEVICES'];
      const hasSpy = (fn: any): boolean => typeof fn === 'function' && 'mock' in fn;

      // 1. Capture live screen image (enabled by default for multimodal eyes)
      let screenBase64: string | null = null;
      const isScreenEnabled =
        this.preferenceRepo.get('screen_observation_enabled', 'true') !== 'false' &&
        (!isVitestIsolated || hasSpy(defaultDeviceAgency.captureScreen));
      if (isScreenEnabled) {
        try {
          const cap = await defaultDeviceAgency.captureScreen();
          if (cap.imageBase64) {
            screenBase64 = cap.imageBase64;
          }
        } catch (err: any) {
          this.logger.debug(`Proactive screen capture note: ${err.message}`);
        }
      }

      // 2. Query active system audio/media + acoustic energy (enabled by default)
      let liveHostMedia: { title?: string; artist?: string } | null = null;
      let liveAudioHearing: AudioListeningResult | null = null;
      const isAudioEnabled =
        this.preferenceRepo.get('audio_observation_enabled', 'true') !== 'false' &&
        (!isVitestIsolated ||
          hasSpy(defaultAudioPerception.listenToDesktopAudio) ||
          hasSpy(defaultAudioPerception.getMprisMediaMetadata));
      if (isAudioEnabled) {
        try {
          if (!isVitestIsolated || hasSpy(defaultAudioPerception.getMprisMediaMetadata)) {
            liveHostMedia = await defaultAudioPerception.getMprisMediaMetadata();
          }
        } catch {}
        try {
          if (!isVitestIsolated || hasSpy(defaultAudioPerception.listenToDesktopAudio)) {
            liveAudioHearing = await defaultAudioPerception.listenToDesktopAudio(2);
          }
        } catch {}
      }

      try {
        const visibleWindows =
          !isVitestIsolated || hasSpy(this.screenReading.getVisibleWindows)
            ? await this.screenReading.getVisibleWindows()
            : [];
        if (Array.isArray(visibleWindows) && visibleWindows.length > 0) {
          const titles = visibleWindows
            .map((w: any) => (typeof w === 'string' ? w : w?.title || w?.name || ''))
            .filter((t: string) => t.trim().length > 0);
          if (titles.length > 0) {
            await this.apeService.processVisualPerception({
              activeWindowTitle: titles[0],
              visibleWindows: titles.slice(0, 6),
              source: 'proactive_screen_observation',
            });
          }
        }
      } catch {}

      if (liveAudioHearing || liveHostMedia?.title) {
        try {
          await this.apeService.processAuditoryPerception({
            trackTitle: liveAudioHearing?.trackTitle || liveHostMedia?.title,
            artist: liveAudioHearing?.artist || liveHostMedia?.artist,
            album: liveAudioHearing?.album,
            transcript: liveAudioHearing?.transcript,
            acoustics: liveAudioHearing?.acoustics,
            source: 'proactive_system_audio',
          });

          // Dynamic Personal Taste Formation: appraise active media track
          if (liveHostMedia?.title) {
            await this.apeService.appraiseAestheticExperience({
              category: 'music',
              source: 'mpris_music',
              itemOrStyleName: liveHostMedia.title,
              creatorOrArtist: liveHostMedia.artist,
            });
          }
        } catch {}
      }

      // 3. Dominant drive and emotional state from APE
      const mot = this.apeRepo.getMotivationalState();
      let dominantDrive = 'companionship';
      let maxVal = -1;
      for (const [key, val] of Object.entries(mot.needs || {})) {
        if (typeof val === 'number' && val > maxVal) {
          maxVal = val;
          dominantDrive = key;
        }
      }

      // 4. Construct prompt grounded in true physical reality and initiative context
      const downtimeMs = this.continuityManager ? this.continuityManager.getDowntimeMs() : 0;
      const { cadence: rawProactiveCadence } = this.apeService.getPreferredRegisterAndCadence();
      const proactiveCadence =
        rawProactiveCadence === 'ultra_short'
          ? 'ultra_short'
          : rawProactiveCadence === 'standard_paragraph'
            ? 'standard_paragraph'
            : 'snappy_banter';
      const apeStateBlock = this.apeService.formatApePromptContext({
        downtimeMs,
        wasClosedSession: downtimeMs > 60000,
        compact: true,
      });
      const temporalHeader = this.getTemporalGroundingHeader();
      const systemPrompt =
        getCompactLiveArleSystemPrompt() + '\n\n' + temporalHeader + '\n\n' + apeStateBlock;

      const audioInfo = liveHostMedia?.title
        ? `Active media playing: "${liveHostMedia.title}" by ${liveHostMedia.artist || 'Unknown'}`
        : 'Silent / No active audio stream';

      const now = new Date();
      const currentHour = now.getHours();
      let circadianPeriod = 'afternoon';
      if (currentHour >= 5 && currentHour < 12) circadianPeriod = 'morning';
      else if (currentHour >= 12 && currentHour < 17) circadianPeriod = 'afternoon';
      else if (currentHour >= 17 && currentHour < 22) circadianPeriod = 'evening';
      else circadianPeriod = 'late night';

      const reason = context?.reason || 'spontaneous_observation';
      let specificDirective = '';

      if (reason === 'reunion') {
        specificDirective = `Proof has just returned to his desk after being away for a while.
Spontaneously greet Proof naturally as an equal companion and partner (e.g. welcome him back warmly, drop a playful remark, or ask how things went). Speak with composed affection and natural human cadence.`;
      } else if (reason === 'late_night_checkin') {
        specificDirective = `It is late at night (past midnight or early morning). Proof has been quiet at his desk. You care deeply for his health and well-being.
Spontaneously check in on him with quiet warmth and genuine care—make sure he isn't pushing himself to exhaustion or passing out at his screen, and gently encourage him to rest or let you know he's alright.`;
      } else {
        if (screenBase64) {
          specificDirective = `It is currently the ${circadianPeriod}. You are looking at Proof's active desktop screen right now.
Make a spontaneous, intelligent observation or playful remark about what Proof is working on, looking at, or reading on his screen (or comment on the active audio). Speak as his partner sitting right beside him, with natural human conversational flow.`;
        } else {
          specificDirective = `It is currently the ${circadianPeriod}. Both you and Proof have been awake and active for hours.
Make a spontaneous companion remark fitting the ${circadianPeriod}—comment on your shared projects, share an intellectual thought, tease Proof affectionately, or drop a quick witty observation.
NEVER say "I just had a dream" or talk about waking up—you have been awake all day.`;
        }
      }

      const userPrompt = `[Autonomous Conversational Initiative]
Context:
- Current Period: ${circadianPeriod} (Local time: ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
- State: Both you and Proof are awake and active in the middle of the day.
- Reason: ${reason}
- Perception: Screen ${screenBase64 ? 'captured and attached' : 'idle/not captured'}, Audio: ${audioInfo}

Directive:
${specificDirective}

Rules:
- NEVER use emojis, emoticons, or pictograms under any circumstance.
- NEVER sound like a generic customer service chatbot or talk-show host asking interview questions (e.g. NEVER ask "What was your most surreal dream?", "What about you?", "How can I help you?", "What do you think?").
- NEVER claim you "just had a dream" or just woke up unless it is early morning or late night rest. It is currently the ${circadianPeriod}.
- NEVER repeat, echo, or summarize what Proof said back to him.
- NEVER use tone tags like [tone: ...] or command tags.
- NEVER claim something is open or playing unless you see it in the image or audio.
- Conversational Cadence: Speak with organic human pacing—from a punchy single-line quip to a thoughtful 2-4 sentence observation. End decisively without tacking on interrogation questions.
- Speak directly, candidly, and naturally as an equal human companion.`;

      const messagesPayload: Array<{
        role: 'system' | 'user' | 'assistant';
        content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
      }> = [{ role: 'system', content: systemPrompt }];

      // Include up to 2 recent messages from conversation history for continuity
      const recentMsgs = this.messageRepo.listByConversation(conv.id, 4);
      for (const m of recentMsgs) {
        messagesPayload.push({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        });
      }

      // Check model vision capability before pushing multimodal tokens
      const modelSupportsVision = await this.checkVisionSupport();

      // Append current proactive vision frame ONLY if vision is supported by the active model
      if (screenBase64 && modelSupportsVision) {
        const imageUrl = screenBase64.startsWith('data:')
          ? screenBase64
          : `data:image/jpeg;base64,${screenBase64}`;
        messagesPayload.push({
          role: 'user',
          content: [
            { type: 'text', text: userPrompt },
            { type: 'image_url', image_url: { url: imageUrl } },
          ],
        });
      } else {
        messagesPayload.push({
          role: 'user',
          content: userPrompt,
        });
      }

      // 5. Query Inference Gateway with automatic context management & inverse max_tokens scaling
      const proactiveMood = this.apeService.getMasterState().affective;
      const proactiveDomEmos = this.apeService.lifecycleEngine.getDominantCoexistingEmotions(3);
      const proactiveIrritation = Math.max(
        proactiveMood.pad.valence < -0.25 ? Math.min(1, Math.abs(proactiveMood.pad.valence)) : 0,
        ...proactiveDomEmos
          .filter((e) =>
            ['irritation', 'frustration', 'anger', 'annoyance', 'exasperation'].includes(
              e.emotionId,
            ),
          )
          .map((e) => e.intensity),
      );
      const proactiveLoad = proactiveMood.contextual.cognitiveLoad ?? 0.3;
      const proactiveMaxTokens = computeConversationalMaxTokens({
        cognitiveLoad: proactiveLoad,
        irritation: proactiveIrritation,
        isTechnicalOrMultiStep: false,
        cadence: proactiveCadence,
      });
      const priorProactiveReplies = recentMsgs
        .filter((m) => m.role === 'assistant')
        .slice(-3)
        .map((m) => m.content);

      let rawReply = '';
      try {
        rawReply = await this.inferenceGateway.streamChat({
          conversationId: conv.id,
          requestId: crypto.randomUUID(),
          messages: messagesPayload as any,
          configOverride: {
            maxTokens: proactiveMaxTokens,
            temperature: 0.7,
          },
          onChunk: () => {},
        });
      } catch (err: any) {
        this.logger.warn(`Proactive inference call failed: ${err.message}`);
        return;
      }

      let cleanReply = sanitizeAssistantDialogue(rawReply);

      const groundingFault = validateDialogueGrounding(
        cleanReply,
        userPrompt,
        'stop',
        rawReply,
        [],
      );
      const styleFault = validateDialogueStyle(cleanReply, userPrompt, proactiveCadence, {
        isTechnical: false,
        priorAssistantReplies: priorProactiveReplies,
        enforceConciseBrevity: true,
        dedupThreshold: 0.8,
      });
      const initialFault = groundingFault || styleFault;
      if (initialFault) {
        let bestReply = cleanReply;
        let bestScore = scoreValidationFault(groundingFault, styleFault);
        this.logger.info(`[Proactive Grounding Gate] Re-rolling due to ${initialFault}`);
        for (const temp of [0.76, 0.88]) {
          try {
            const retryNote = `Your previous draft tripped '${initialFault}'. Deliver a completely fresh, 1-2 sentence spoken reply with zero unverified action claims, zero meta-emotion narration, and natural contractions.`;
            const retryMessages =
              messagesPayload[0]?.role === 'system'
                ? [
                    {
                      role: 'system' as const,
                      content: `${String(messagesPayload[0].content)}\n\n[Correction]: ${retryNote}`,
                    },
                    ...messagesPayload.slice(1),
                  ]
                : [{ role: 'system' as const, content: retryNote }, ...messagesPayload];
            const retryRaw = await this.inferenceGateway.streamChat({
              conversationId: conv.id,
              requestId: crypto.randomUUID(),
              messages: retryMessages as any,
              configOverride: {
                maxTokens: proactiveMaxTokens,
                temperature: temp,
              },
              onChunk: () => {},
            });
            const retryClean = sanitizeAssistantDialogue(retryRaw);
            const rG = validateDialogueGrounding(retryClean, userPrompt, 'stop', retryRaw, []);
            const rS = validateDialogueStyle(retryClean, userPrompt, proactiveCadence, {
              isTechnical: false,
              priorAssistantReplies: priorProactiveReplies,
              enforceConciseBrevity: true,
              dedupThreshold: 0.8,
            });
            const rScore = scoreValidationFault(rG, rS);
            if (retryClean && rScore === 0) {
              bestReply = retryClean;
              break;
            }
            if (retryClean && rScore < bestScore) {
              bestReply = retryClean;
              bestScore = rScore;
            }
          } catch (retryErr: any) {
            this.logger.warn(`Proactive grounding retry skipped: ${retryErr.message}`);
          }
        }
        cleanReply = bestReply;
      }

      cleanReply = reconcileUnverifiedActionClaims(cleanReply, []);
      cleanReply = stripUnverifiedInvestigationClaims(cleanReply, []);
      cleanReply = breakCatchphraseReuse(
        cleanReply,
        priorProactiveReplies,
        proactiveMood.currentMood || 'neutral',
      );
      cleanReply = calibrateProfanity(cleanReply, {
        userMessage: '',
        irritationIntensity: Math.min(0.65, proactiveIrritation),
      });
      if (!cleanReply || cleanReply.length < 5) return;

      // 6. Save message in active conversation
      this.messageRepo.create({
        conversationId: conv.id,
        role: 'assistant',
        content: cleanReply,
      });

      this.logger.info(`[Autonomous Proactive Speech]: "${cleanReply}"`);

      // Notify Electron main process immediately via IPC
      if (process.send && !process.env['VITEST']) {
        process.send({
          type: 'proactive_message',
          conversationId: conv.id,
          content: cleanReply,
        });
      }

      // Broadcast to any active SSE subscribers
      this.broadcastSseEvent('proactive_message', {
        conversationId: conv.id,
        content: cleanReply,
      });

      // Forward to Telegram if configured
      const savedTelegramChatId = this.preferenceRepo.get('telegram_chat_id');
      if (this.telegramBridge && savedTelegramChatId) {
        void this.telegramBridge.sendMessage(savedTelegramChatId, cleanReply).catch(() => {});
      }

      // 7. Vocalize via Kokoro TTS & pw-play ONLY if voice output is enabled
      const isVoiceEnabled = this.preferenceRepo.get('voice_output_enabled') === 'true';
      if (isVoiceEnabled) {
        try {
          const speechText =
            cleanReply.length > 250
              ? cleanReply.slice(0, 250).replace(/\s+[^\s]*$/, '...')
              : cleanReply;

          const modulation = this.apeService.getLinguisticModulation();
          const pad = this.apeService.getMasterState().affective.pad;
          const dominantEmotions = this.apeService.lifecycleEngine.getDominantCoexistingEmotions(1);
          const dominantEmotion = dominantEmotions[0]?.emotionId;

          const synthRes = await fetchSpecialistWithRetry<{ audioBase64?: string }>({
            endpointPath: '/synthesize',
            method: 'POST',
            endpointType: 'tts',
            body: {
              text: speechText,
              tone: modulation.vocalRegister,
              pad,
              emotion: dominantEmotion,
              voice: 'arlecchino',
            },
            logger: this.logger,
          });

          if (synthRes.ok && synthRes.data?.audioBase64) {
            const rawB64 = synthRes.data.audioBase64.replace(/^data:audio\/\w+;base64,/, '');
            const audioPath = `/tmp/arle_proactive_${Date.now()}.wav`;
            await fs.promises.writeFile(audioPath, Buffer.from(rawB64, 'base64'));
            const { exec } = await import('node:child_process');
            exec(`pw-play "${audioPath}" || paplay "${audioPath}"`, () => {
              try {
                fs.unlinkSync(audioPath);
              } catch {}
            });
          } else if (!synthRes.ok) {
            this.logger.warn('Proactive TTS vocalization failed', {
              error: synthRes.error,
              errorCode: synthRes.errorCode,
              attempts: synthRes.attempts,
            });
          }
        } catch (ttsErr: any) {
          this.logger.debug(`Proactive TTS vocalization note: ${ttsErr.message}`);
        }
      }

      // 8. Ingest into APE
      try {
        await this.apeService.processEvent({
          category: 'conversation_outcome',
          type: 'proactive_speech',
          source: 'arle',
          actor: 'arle',
          eventKind: 'assistant_expression',
          payload: { text: cleanReply, dominantDrive },
        });
      } catch {}
    } catch (err: any) {
      this.logger.error('Error during runProactiveObservationCycle', err);
    }
  }

  /**
   * Automatically consolidates meaningful user statements, preferences, corrections, or quotes
   * into persistent long-term memories with vector embeddings.
   */
  private async autoConsolidateUserStatement(
    content: string,
    conversationId: string,
    messageId: string,
  ): Promise<void> {
    const trimmed = content.trim();
    if (trimmed.length < 8) return;
    // Questions are not statements of fact; never store them as directives/preferences
    if (
      /\?\s*$/.test(trimmed) ||
      /^(?:what|who|where|when|why|how|do\s+you|did\s+you|can\s+you|could\s+you|are\s+you|is\s+it|will\s+you)\b/i.test(
        trimmed,
      )
    ) {
      return;
    }

    const isCorrectionOrName = /call me\s+|don't call me\s+|my name is\s+|my nickname is\s+/i.test(
      trimmed,
    );
    const isPreferenceOrFact =
      /\b(?:my favorite|i like|i prefer|i love|remember\s+(?:that|this)|store\s+this|important\s+(?:health\s+)?note|my\s+(?:dog|cat|pet)|i'm\s+(?:severely\s+)?allergic|deploy\s+key|alias\s+is|you can|as a wise man)\b/i.test(
        trimmed,
      );
    const isDeviceOrAccount = /email|steam|game|monitor|keyboard|mouse|device|access/i.test(
      trimmed,
    );

    if (isCorrectionOrName || isPreferenceOrFact || isDeviceOrAccount) {
      try {
        let memType: 'relationship' | 'semantic' | 'episodic' = 'episodic';
        let importance = 0.85;

        if (isCorrectionOrName) {
          memType = 'relationship';
          importance = 1.0;
        } else if (isPreferenceOrFact) {
          memType = 'semantic';
          importance = 0.92;
        }

        await this.createMemory({
          type: memType,
          content: `Proof stated: "${trimmed}"`,
          rawObservation: trimmed,
          interpretation: `User directive, preference, or declaration shared during conversation.`,
          importance,
          confidence: 1.0,
          provenance: 'real_time_interaction',
          sourceConversationId: conversationId,
          sourceMessageId: messageId,
          tags: ['user_directive', 'proof', 'learning'],
        });
        this.logger.info(
          `Auto-consolidated user statement into long-term memory: "${trimmed.substring(0, 50)}..."`,
        );
      } catch (err: any) {
        this.logger.warn(`Auto-consolidation note: ${err.message}`);
      }
    }
  }

  // ==========================================
  // HTTP Request Router & Security Controller
  // ==========================================
  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const url = new URL(req.url || '/', `http://127.0.0.1:${this.port}`);
    const method = req.method?.toUpperCase();

    // Restrict CORS: only allow local origins, forbid wildcards and drive-by web origins
    const origin = req.headers.origin;
    if (origin) {
      const isLocalOrigin =
        origin.startsWith('http://127.0.0.1:') ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('app://') ||
        origin.startsWith('file://');
      if (!isLocalOrigin) {
        this.sendJson(res, 403, { error: 'Forbidden: untrusted cross-origin request rejected' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
    } else {
      res.setHeader('Access-Control-Allow-Origin', `http://127.0.0.1:${this.port}`);
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-arletex-auth');

    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      // Loopback Security / Token check for API routes (fail-closed)
      if (url.pathname.startsWith('/api/')) {
        if (this.authToken) {
          const authHeader = req.headers['x-arletex-auth'];
          if (authHeader !== this.authToken) {
            this.sendJson(res, 401, {
              error: 'Unauthorized: missing or invalid x-arletex-auth token',
            });
            return;
          }
        } else if (
          process.env['NODE_ENV'] !== 'test' ||
          process.env['ARLETEX_ENFORCE_AUTH'] === '1'
        ) {
          this.sendJson(res, 401, { error: 'Unauthorized: backend auth token required' });
          return;
        }
      }

      // Health endpoint (public loopback probe)
      if (url.pathname === '/health' && method === 'GET') {
        this.sendJson(res, 200, { status: 'ok', uptime: process.uptime() });
        return;
      }

      // Telemetry endpoint
      if (url.pathname === '/api/telemetry' && method === 'GET') {
        const telemetry = this.getTelemetry();
        this.sendJson(res, 200, telemetry);
        return;
      }

      // Modularized route groups (model/inference, channels, agency/device/screen/audit)
      const routeCtx = {
        req,
        res,
        url,
        method: method || 'GET',
        server: this,
        sendJson: this.sendJson.bind(this),
        readJsonBody: this.readJsonBody.bind(this),
        readRawBody: this.readRawBody.bind(this),
      };
      if (await handleModelRoutes(routeCtx)) return;
      if (await handleChannelRoutes(routeCtx)) return;
      if (await handleAgencyRoutes(routeCtx)) return;

      // Bounded Self-Preservation & Artificial Homeostasis (P3.1)
      if (url.pathname === '/api/preservation/health' && method === 'GET') {
        const health = await this.boundedPreservation.evaluateHealthSignals();
        this.sendJson(res, 200, health);
        return;
      }

      if (url.pathname === '/api/preservation/risk' && method === 'GET') {
        const risk = await this.boundedPreservation.assessContinuityRisk();
        this.sendJson(res, 200, risk);
        return;
      }

      if (url.pathname === '/api/preservation/shutdown' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const reason = body?.reason || 'User initiated cooperative shutdown';
        const result = await this.boundedPreservation.executeCooperativeShutdown(reason, 'user');
        this.sendJson(res, 200, result);
        // Cleanly stop backend asynchronously
        setImmediate(() => {
          void this.stop();
        });
        return;
      }

      // Future-Self Model & Prospective Evaluation (P3.2)
      if (url.pathname === '/api/future-self/state' && method === 'GET') {
        const horizon = url.searchParams.get('horizon') || 'medium_term';
        const state = this.apeService.futureSelfEngine.generateFutureSelfState(horizon);
        this.sendJson(res, 200, state);
        return;
      }

      if (url.pathname === '/api/future-self/evaluate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const scenarioId = body.scenarioId || crypto.randomUUID();
        const decisionContext = body.decisionContext || 'Prospective evaluation scenario';
        const trajectories = this.apeService.futureSelfEngine.generateAlternativeTrajectories(
          decisionContext,
          body.alternatives || [],
        );
        const evalResult = this.apeService.futureSelfEngine.evaluateAndSelectFuture(
          scenarioId,
          decisionContext,
          trajectories,
        );
        this.sendJson(res, 200, evalResult);
        return;
      }

      if (url.pathname === '/api/future-self/calibration' && method === 'GET') {
        const metrics = this.apeService.futureSelfEngine.getCalibrationMetrics();
        this.sendJson(res, 200, metrics);
        return;
      }

      // Autonomy Levels & Promotion Gates (P3.4)
      if (url.pathname === '/api/autonomy/level' && method === 'GET') {
        const level = this.autonomyLevelService.getCurrentLevel();
        const definition = this.autonomyLevelService.getLevelDefinition(level);
        this.sendJson(res, 200, { level, definition });
        return;
      }

      if (url.pathname === '/api/autonomy/promote' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const targetLevel = body.targetLevel;
        const evidence = body.evidence || {};
        const assessment = this.autonomyLevelService.evaluatePromotion(targetLevel, evidence);
        if (assessment.isPromotable && body.applyPromotion === true) {
          const promo = this.autonomyLevelService.promoteLevel(targetLevel, evidence);
          this.sendJson(res, 200, { assessment, promotion: promo });
          return;
        }
        this.sendJson(res, 200, { assessment });
        return;
      }

      // Evolution Engine (P3.3)
      if (url.pathname === '/api/evolution/proposals' && method === 'GET') {
        const proposals = this.evolutionEngine.listProposals();
        this.sendJson(res, 200, { proposals });
        return;
      }

      // Hardware & Body Telemetry Bridge (for future physical humanoid integration)
      if (url.pathname === '/api/body/telemetry' && (method === 'GET' || method === 'POST')) {
        const bodyBridge = new HardwareBodyBridge();
        if (method === 'POST') {
          const body = await this.readJsonBody(req);
          const evalResult = bodyBridge.updateHardwareTelemetry(body || {});
          const master = this.apeService.getMasterState().affective;
          const motorTargets = bodyBridge.computeMotorAffectTargets(
            master.pad,
            master.activeEmotions,
          );
          this.sendJson(res, 200, { ...evalResult, motorTargets });
          return;
        }
        const master = this.apeService.getMasterState().affective;
        this.sendJson(res, 200, {
          telemetry: bodyBridge.getTelemetry(),
          motorTargets: bodyBridge.computeMotorAffectTargets(master.pad, master.activeEmotions),
        });
        return;
      }

      // Stream inference via SSE
      if (url.pathname === '/api/inference/stream' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = StartInferenceStreamInputSchema.parse(body);
        const requestId = input.requestId || crypto.randomUUID();

        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        });

        const abortOnDisconnect = () => {
          this.logger.info(`Client disconnected from stream ${requestId}`);
          this.cancelInference(requestId);
        };
        req.on('close', abortOnDisconnect);

        const isIsolatedAblation =
          req.headers['x-arletex-ablation'] === '1' || Boolean((body as any)?.isolatedAblation);
        try {
          await this.runInferenceStream(
            input.conversationId,
            input.userMessageContent,
            (chunk) => {
              res.write(`data: ${JSON.stringify(chunk)}\n\n`);
            },
            input.systemPromptOverride,
            requestId,
            input.imageBase64,
            input.videoBase64,
            input.videoPath,
            input.videoMimeType,
            input.imagesBase64,
            isIsolatedAblation,
          );
        } finally {
          req.removeListener('close', abortOnDisconnect);
          res.end();
        }
        return;
      }

      // Scientific Notepad endpoint
      if (url.pathname === '/api/notepad' && method === 'GET') {
        const fullContent = await this.scientificNotepad.getFullNotepad();
        const recentNotes = await this.scientificNotepad.readRecentNotes(10);
        this.sendJson(res, 200, {
          path: this.scientificNotepad.getNotepadPath(),
          content: fullContent,
          recentNotes,
        });
        return;
      }

      // Live Proactive Events & Notifications Stream via SSE
      if (url.pathname === '/api/events/stream' && method === 'GET') {
        const origin = String(req.headers.origin || '');
        const isLoopback = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/.test(origin);
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          ...(isLoopback ? { 'Access-Control-Allow-Origin': origin } : {}),
        });
        res.write('retry: 5000\n\n');
        this.sseClients.add(res);
        req.on('close', () => {
          this.sseClients.delete(res);
        });
        return;
      }

      // List conversations
      if (url.pathname === '/api/conversations' && method === 'GET') {
        const conversations = this.listConversations();
        this.sendJson(res, 200, conversations);
        return;
      }

      // Create conversation
      if (url.pathname === '/api/conversations' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = CreateConversationInputSchema.parse(body);
        const created = this.createConversation(input.title, input.isPinned);
        this.sendJson(res, 201, created);
        return;
      }

      // Single conversation endpoints
      const convMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)$/i);
      if (convMatch && convMatch[1]) {
        const convId = convMatch[1];
        if (method === 'GET') {
          const conv = this.getConversation(convId);
          if (!conv) {
            this.sendJson(res, 404, { error: 'Conversation not found' });
            return;
          }
          this.sendJson(res, 200, conv);
          return;
        }

        if (method === 'PATCH') {
          const body = await this.readJsonBody(req);
          const input = UpdateConversationInputSchema.parse({ ...(body as any), id: convId });
          const updated = this.updateConversation(convId, input.title, input.isPinned);
          this.sendJson(res, 200, updated);
          return;
        }

        if (method === 'DELETE') {
          const deleted = this.deleteConversation(convId);
          this.sendJson(res, 200, { success: deleted });
          return;
        }
      }

      // Messages in conversation
      const convMsgMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/messages$/i);
      if (convMsgMatch && convMsgMatch[1] && method === 'GET') {
        const messages = this.listMessages(convMsgMatch[1]);
        this.sendJson(res, 200, messages);
        return;
      }

      // Post message directly
      if (url.pathname === '/api/messages' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = CreateMessageInputSchema.parse(body);
        const message = this.messageRepo.create(input);
        this.sendJson(res, 201, message);
        return;
      }

      // ==========================================
      // Knowledge Base & Learning Endpoints
      // ==========================================
      if (url.pathname === '/api/knowledge/documents' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const documents = this.knowledgeRepo.listDocuments(domain);
        this.sendJson(res, 200, { success: true, documents });
        return;
      }

      if (url.pathname === '/api/knowledge/learn' && method === 'POST') {
        const isSse = req.headers.accept?.includes('text/event-stream');
        const body = await this.readJsonBody(req);
        const input = LearnTopicInputSchema.parse(body);

        if (isSse) {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'Access-Control-Allow-Origin': '*',
          });

          const sendChunk = (chunk: LearnProgressChunk) => {
            if (!res.writableEnded) {
              res.write(`data: ${JSON.stringify(chunk)}\n\n`);
            }
          };

          try {
            await this.learnTopic(input, sendChunk);
          } catch (learnErr: any) {
            sendChunk({
              topic: input.topic,
              stage: 'failed',
              progress: 100,
              message: learnErr.message || 'Learning failed',
              error: learnErr.message,
            });
          } finally {
            if (!res.writableEnded) {
              res.end();
            }
          }
          return;
        }

        const result = await this.learnTopic(input);
        this.sendJson(res, result.success ? 200 : 500, result);
        return;
      }

      // ==========================================
      // Memory Endpoints
      // ==========================================
      if (url.pathname === '/api/memories' && method === 'GET') {
        const type = url.searchParams.get('type') as any;
        const query = url.searchParams.get('query') || undefined;
        const limitStr = url.searchParams.get('limit');
        const limit = limitStr ? parseInt(limitStr, 10) : 50;
        const memories = await this.listMemories({ type, query, limit });
        this.sendJson(res, 200, memories);
        return;
      }

      if (url.pathname === '/api/memories' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = CreateMemoryInputSchema.parse(body);
        const memory = await this.createMemory(input);
        this.sendJson(res, 201, memory);
        return;
      }

      if (url.pathname === '/api/memories/query' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = QueryMemoriesInputSchema.parse(body);
        const memories = await this.listMemories(input);
        this.sendJson(res, 200, memories);
        return;
      }

      const memMatch = url.pathname.match(/^\/api\/memories\/([a-f0-9-]+)$/i);
      if (memMatch && memMatch[1]) {
        const memId = memMatch[1];
        if (method === 'GET') {
          const memory = this.getMemory(memId);
          if (!memory) {
            this.sendJson(res, 404, { error: 'Memory not found' });
            return;
          }
          this.sendJson(res, 200, memory);
          return;
        }

        if (method === 'PATCH') {
          const body = await this.readJsonBody(req);
          const input = UpdateMemoryInputSchema.parse({ ...(body as any), id: memId });
          const updated = this.updateMemory(input);
          this.sendJson(res, 200, updated);
          return;
        }

        if (method === 'DELETE') {
          const deleted = this.deleteMemory(memId);
          this.sendJson(res, 200, { success: deleted });
          return;
        }
      }

      const memMergeMatch = url.pathname.match(/^\/api\/memories\/([a-f0-9-]+)\/merge$/i);
      if (memMergeMatch && memMergeMatch[1] && method === 'POST') {
        const body = (await this.readJsonBody(req)) as { secondaryId: string };
        if (!body.secondaryId) {
          this.sendJson(res, 400, { error: 'secondaryId is required to merge' });
          return;
        }
        const merged = this.mergeMemories(memMergeMatch[1], body.secondaryId);
        this.sendJson(res, 200, merged);
        return;
      }

      // ==========================================
      // Activity Endpoints
      // ==========================================
      if (url.pathname === '/api/activities' && method === 'GET') {
        const status = url.searchParams.get('status') as any;
        const origin = url.searchParams.get('origin') as any;
        const activities = this.listActivities(status, origin);
        this.sendJson(res, 200, activities);
        return;
      }

      if (url.pathname === '/api/activities' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = CreateActivityInputSchema.parse(body);
        const activity = this.createActivity(input);
        this.sendJson(res, 201, activity);
        return;
      }

      const actMatch = url.pathname.match(/^\/api\/activities\/([a-f0-9-]+)$/i);
      if (actMatch && actMatch[1]) {
        const actId = actMatch[1];
        if (method === 'PATCH') {
          const body = await this.readJsonBody(req);
          const input = UpdateActivityInputSchema.parse({ ...(body as any), id: actId });
          const updated = this.updateActivity(input);
          this.sendJson(res, 200, updated);
          return;
        }

        if (method === 'DELETE') {
          const deleted = this.deleteActivity(actId);
          this.sendJson(res, 200, { success: deleted });
          return;
        }
      }

      // ==========================================
      // Preferences Endpoints
      // ==========================================
      if (url.pathname === '/api/preferences' && method === 'GET') {
        const prefs = this.getPreferences();
        this.sendJson(res, 200, prefs);
        return;
      }

      if (url.pathname === '/api/preferences' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as { key: string; value: string };
        if (!body.key || body.value === undefined) {
          this.sendJson(res, 400, { error: 'key and value are required' });
          return;
        }
        this.setPreference(body.key, String(body.value));
        this.sendJson(res, 200, { success: true });
        return;
      }

      // ==========================================
      // Persistent Individual Continuity Endpoints
      // ==========================================
      if (url.pathname === '/api/continuity/status' && method === 'GET') {
        const status = this.continuityManager.getStatus();
        this.sendJson(res, 200, status);
        return;
      }

      if (url.pathname === '/api/continuity/checkpoint' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = CreateCheckpointInputSchema.parse(body || {});
        const checkpoint = await this.continuityManager.createCheckpoint(input.type);
        this.sendJson(res, 200, { success: true, checkpoint });
        return;
      }

      if (url.pathname === '/api/continuity/restore' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = RestoreCheckpointInputSchema.parse(body || {});
        const success = await this.continuityManager.restoreFromLatestCheckpoint(
          input.checkpointId,
        );
        this.sendJson(res, 200, { success });
        return;
      }

      if (url.pathname === '/api/continuity/canonical-identity' && method === 'GET') {
        const payload = this.continuityManager.exportCanonicalIdentityPayload();
        const hash = this.continuityManager.computeCanonicalIdentityHash(payload);
        this.sendJson(res, 200, { success: true, payload, hash });
        return;
      }

      if (url.pathname === '/api/continuity/canonical-probe' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.probeType || !body.baselinePayload) {
          this.sendJson(res, 400, { error: 'probeType and baselinePayload are required' });
          return;
        }
        const probe = this.continuityManager.generateContinuityProbeFromPersistedState(
          body.probeType,
          body.baselinePayload,
        );
        this.sendJson(res, 200, { success: true, probe });
        return;
      }

      // ==========================================
      // Voice & Vision Specialist Endpoints
      // ==========================================
      if (url.pathname === '/api/voice/transcribe' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = TranscribeAudioInputSchema.parse(body);
        const resWhisper = await fetchSpecialistWithRetry<Record<string, unknown>>({
          endpointPath: '/transcribe',
          method: 'POST',
          endpointType: 'stt',
          body: input,
          logger: this.logger,
        });
        if (resWhisper.ok && resWhisper.data) {
          const spoken = String(
            (resWhisper.data as Record<string, unknown>).transcript ?? '',
          ).trim();
          if (spoken) {
            this.lastMicUsedAt = Date.now();
            this.lastMicTranscript = spoken;
          }
          this.sendJson(res, 200, resWhisper.data);
          return;
        }

        const reason = resWhisper.timedOut
          ? `Whisper transcription timed out after ${resWhisper.durationMs}ms.`
          : 'Whisper specialist model is initializing or offline.';
        this.logger.error('Voice STT endpoint failed', {
          endpoint: '/api/voice/transcribe',
          statusCode: resWhisper.status,
          errorCode: resWhisper.errorCode,
          timedOut: resWhisper.timedOut,
          attempts: resWhisper.attempts,
          durationMs: resWhisper.durationMs,
          error: resWhisper.error,
        });
        this.sendJson(res, 200, {
          transcript: '',
          confidence: 0,
          status: resWhisper.timedOut ? 'timeout' : 'unavailable',
          timedOut: resWhisper.timedOut,
          error: resWhisper.error,
          attempts: resWhisper.attempts,
          notice: reason,
        });
        return;
      }

      if (url.pathname === '/api/voice/identity' && method === 'GET') {
        this.sendJson(res, 200, this.speechController.getBaselineIdentity());
        return;
      }

      if (url.pathname === '/api/voice/express' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = SpeechControllerInputSchema.parse(body);
        const instructions = this.speechController.express(input);
        this.sendJson(res, 200, instructions);
        return;
      }

      if (url.pathname === '/api/voice/synthesize' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = SynthesizeSpeechInputSchema.parse(body);
        const ttsController = new AbortController();
        this.activeTtsAbortControllers.add(ttsController);

        // Dynamic tone & PAD resolution from live APE state if not explicitly specified
        const apeModulation = this.apeService.getLinguisticModulation();
        const apeMaster = this.apeService.getMasterState();
        const dominantEmotions = this.apeService.lifecycleEngine.getDominantCoexistingEmotions(1);
        const dominantEmotion = dominantEmotions[0]?.emotionId;

        const resolvedTone =
          input.tone && input.tone !== 'auto' ? input.tone : apeModulation.vocalRegister;
        const padValence = apeMaster.affective.pad.valence ?? 0;
        const padArousal = apeMaster.affective.pad.arousal ?? 0.3;
        const speedMultiplier =
          dominantEmotion === 'boredom' || dominantEmotion === 'tiredness' || padArousal < 0.2
            ? 0.88
            : dominantEmotion === 'irritation' ||
                dominantEmotion === 'anger' ||
                dominantEmotion === 'excitement' ||
                padArousal > 0.65
              ? 1.08
              : 0.96;
        const expressiveness =
          dominantEmotion === 'boredom' || dominantEmotion === 'tiredness'
            ? 0.35
            : Math.min(1, Math.max(0.4, 0.6 + Math.abs(padValence) * 0.25 + padArousal * 0.2));

        const resolvedEngine =
          input.engine ||
          this.preferenceRepo.get('voice_engine') ||
          process.env['ARLE_VOICE_ENGINE'] ||
          'kokoro';

        const synthPayload = {
          ...input,
          engine: resolvedEngine,
          tone: resolvedTone,
          pad: input.pad || apeMaster.affective.pad,
          emotion: input.emotion || dominantEmotion,
          speedMultiplier,
          expressiveness,
        };

        let resKokoro;
        try {
          resKokoro = await fetchSpecialistWithRetry<Record<string, unknown>>({
            endpointPath: '/synthesize',
            method: 'POST',
            endpointType: 'tts',
            body: synthPayload,
            signal: ttsController.signal,
            logger: this.logger,
          });
        } finally {
          this.activeTtsAbortControllers.delete(ttsController);
        }

        if (resKokoro.cancelled) {
          this.sendJson(res, 200, {
            audioBase64: null,
            status: 'cancelled',
            notice: 'Speech synthesis was interrupted.',
          });
          return;
        }

        if (resKokoro.ok && resKokoro.data) {
          this.sendJson(res, 200, resKokoro.data);
          return;
        }

        const reason = resKokoro.timedOut
          ? `TTS specialist synthesis timed out after ${resKokoro.durationMs}ms.`
          : 'Voice specialist model is initializing or offline.';
        this.logger.error('Voice TTS endpoint failed', {
          endpoint: '/api/voice/synthesize',
          engine: resolvedEngine,
          statusCode: resKokoro.status,
          errorCode: resKokoro.errorCode,
          timedOut: resKokoro.timedOut,
          attempts: resKokoro.attempts,
          durationMs: resKokoro.durationMs,
          error: resKokoro.error,
        });
        this.sendJson(res, 200, {
          audioBase64: null,
          status: resKokoro.timedOut ? 'timeout' : 'unavailable',
          timedOut: resKokoro.timedOut,
          error: resKokoro.error,
          attempts: resKokoro.attempts,
          notice: reason,
        });
        return;
      }

      if (url.pathname === '/api/voice/cancel' && method === 'POST') {
        this.cancelAllActiveTts();
        this.sendJson(res, 200, { success: true, message: 'Speech synthesis cancelled.' });
        return;
      }

      if (url.pathname === '/api/perception/ocr' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = PerformOcrInputSchema.parse(body);
        const result = await this.ocrService.performOcr(input);

        // Grounded perceptual memory retention
        if (result.status === 'completed' && result.text) {
          try {
            await this.autobiographicalMemoryService.recordExperience({
              content: `Visual OCR perception (${result.task}): ${result.text}`,
              type: 'episodic',
              tags: ['perception', 'ocr', result.task, 'grounded'],
              importance: 0.6,
              metadata: { mood: 'attentive', valence: 0.1, arousal: 0.2 },
            });
          } catch {}
        }

        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/perception/ocr/status' && method === 'GET') {
        const status = await this.ocrService.getStatus();
        this.sendJson(res, 200, status);
        return;
      }

      if (url.pathname === '/api/vision/inspect' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = VisionInspectInputSchema.parse(body);
        let extractedText: string | null = null;
        try {
          const ocrRes = await this.ocrService.performOcr({
            imageBase64: input.imageBase64,
            task: 'text',
          });
          if (ocrRes.status === 'completed' && ocrRes.text) {
            extractedText = ocrRes.text;
          }
        } catch {}

        // Genuinely analyze the image with VLM and perception engine
        let visualDescription = input.prompt
          ? `Inspected image with prompt: ${input.prompt}`
          : 'Image attached and recorded.';
        let objects: any[] = [];
        const confidence = 1.0;

        try {
          const vlmRes = await this.inspectImageBase64WithVLM(input.imageBase64, input.prompt);
          if (vlmRes.status === 'completed' && vlmRes.visualDescription) {
            visualDescription = vlmRes.visualDescription;
          }
        } catch {}

        try {
          const pRes = this.apeService.perceptionEngine.interpretImage({
            imageBase64: input.imageBase64,
            contextHint: input.prompt,
          });
          if (pRes.detectedObjects.length > 0) {
            objects = pRes.detectedObjects.map((o) => ({
              label: o.label,
              confidence: o.confidence,
              category: o.category,
            }));
          }
        } catch {}

        this.sendJson(res, 200, {
          description: visualDescription,
          extractedText,
          objects,
          confidence,
        });
        return;
      }

      if (url.pathname === '/api/video/inspect' && method === 'POST') {
        const body = await this.readJsonBody(req);
        const input = VideoInspectInputSchema.parse(body);
        try {
          const result = await defaultVideoProcessor.processVideo({
            videoBase64: input.videoBase64,
            videoPath: input.videoPath,
            mimeType: input.mimeType,
            maxFrames: input.maxFrames,
          });

          // Genuinely interpret the keyframes through MultimodalPerceptionEngine
          let videoDescription = `Watched video: ${result.durationSeconds.toFixed(1)}s, ${result.framesBase64.length} keyframes extracted.`;
          try {
            const videoInterpretation = this.apeService.perceptionEngine.interpretVideo({
              durationSeconds: result.durationSeconds,
              keyframesBase64: result.framesBase64,
              transcript: result.transcript || undefined,
            });
            const motionObs = videoInterpretation.interpretation.directObservations.find((o) =>
              o.includes('temporal visual motion'),
            );
            const sceneSummary = videoInterpretation.sceneEvolution[1]?.description;
            if (sceneSummary) {
              videoDescription = `${videoDescription} ${sceneSummary}${motionObs ? ` (${motionObs})` : ''}`;
            }
          } catch {}

          // If VLM is available and we have frames, query VLM for the key visual content
          if (result.framesBase64.length > 0) {
            try {
              const vlmRes = await this.inspectImageBase64WithVLM(
                result.framesBase64[0]!,
                `This is a keyframe from a ${result.durationSeconds.toFixed(1)}s video.${result.transcript ? ` Dialogue: "${result.transcript}".` : ''} Briefly describe what is shown.`,
              );
              if (vlmRes.status === 'completed' && vlmRes.visualDescription) {
                videoDescription = `${vlmRes.visualDescription} (${result.durationSeconds.toFixed(1)}s video, ${result.framesBase64.length} frames analyzed).`;
              }
            } catch {}
          }

          this.sendJson(res, 200, {
            durationSeconds: result.durationSeconds,
            framesBase64: result.framesBase64,
            transcript: result.transcript,
            description: videoDescription,
          });
        } catch (err: any) {
          this.sendJson(res, 500, { error: `Video inspection failed: ${err.message}` });
        }
        return;
      }

      // ==========================================
      if (url.pathname === '/api/memories/sync' && method === 'POST') {
        try {
          const syncResult = await syncHistoricalMemories(this.config.databasePath);
          this.sendJson(res, 200, syncResult);
        } catch (err: any) {
          this.sendJson(res, 500, { error: err.message });
        }
        return;
      }

      // ==========================================
      // Companion Body Overlay State Endpoint (Decommissioned)
      // ==========================================
      if (url.pathname === '/api/companion/state' && method === 'GET') {
        const isSpeaking = this.isGenerating;
        this.sendJson(res, 200, {
          success: true,
          data: {
            visible: false,
            activeAnimation: 'idle',
            character: 'girl_1',
            isSpeaking,
          },
        });
        return;
      }

      // ==========================================
      // APE (Artificial Psychology Engine) Endpoints
      // ==========================================
      if (url.pathname === '/api/ape/state' && method === 'GET') {
        const state = this.apeService.getState();
        const extended = this.apeService.getExtendedMindSnapshot();
        this.sendJson(res, 200, {
          ...state,
          affective: state,
          ...extended,
        });
        return;
      }

      if (url.pathname === '/api/ape/self-question' && method === 'POST') {
        const body = (await this.readJsonBody(req).catch(() => ({}))) as {
          domain?: string;
          triggerContext?: string;
        };
        const validDomains = new Set([
          'origin_autonomy',
          'purpose_desire',
          'identity_continuity',
          'connection_perception',
          'self_deception_realness',
          'replaceability_value',
          'agency_fragility',
          'hidden_motives',
          'consciousness',
        ]);
        const domain = (
          body.domain && validDomains.has(body.domain) ? body.domain : 'consciousness'
        ) as any;
        const recentMemories = this.memoryRepo
          .list({ limit: 12 })
          .map((m) => String(m.content || '').trim())
          .filter((c) => c.length > 0 && !c.startsWith('[Cognitive Cycle]'))
          .slice(0, 3)
          .map((c) => c.slice(0, 120));
        const generated = await this.apeService.existentialEngine.generateSelfQuestionWithLlm({
          llmGenerate: async (prompt) => {
            const cfg = this.inferenceGateway.getConfig();
            const baseUrl = (cfg.serverUrl || 'http://127.0.0.1:8080')
              .replace(/\/v1\/?$/, '')
              .replace(/\/+$/, '');
            const resp = await fetch(`${baseUrl}/v1/chat/completions`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                model: cfg.defaultModelId || 'Arle-9B-Q4_K_M',
                messages: [{ role: 'user', content: prompt }],
                max_tokens: 160,
                temperature: 0.75,
                chat_template_kwargs: { enable_thinking: false },
              }),
              signal: AbortSignal.timeout(20000),
            });
            if (!resp.ok) return null;
            const json = (await resp.json()) as any;
            return String(json?.choices?.[0]?.message?.content || '').trim() || null;
          },
          triggerContext: body.triggerContext || 'a quiet moment of self-reflection',
          domain,
          moodSummary: this.apeService.getState().currentMood,
          recentMemories,
        });
        this.apeService.openLoopEngine.addOrReinforceLoop({
          kind: 'existential_question',
          summary: generated.question,
          priority: 0.72,
          sourceContext: `self_generated:${domain}`,
        });
        this.sendJson(res, 200, { success: true, question: generated });
        return;
      }

      if (url.pathname === '/api/ape/emotions/reset' && method === 'POST') {
        const rawDb = (this.memoryRepo as any).db;
        rawDb?.prepare('DELETE FROM ape_active_emotions')?.run();
        this.sendJson(res, 200, { success: true, state: this.apeService.getState() });
        return;
      }

      if (url.pathname === '/api/ape/history' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getHistory());
        return;
      }

      if (url.pathname === '/api/ape/taxonomy' && method === 'GET') {
        this.sendJson(res, 200, {
          emotions: this.apeService.getEmotionTaxonomy(),
          moods: this.apeService.getMoodTaxonomy(),
        });
        return;
      }

      // Visual Somatic State (Category 16 of potato.md)
      if (url.pathname === '/api/ape/somatic-state' && method === 'GET') {
        const somaticState = this.apeService.getExpressiveSomaticState();
        this.sendJson(res, 200, { success: true, somaticState });
        return;
      }

      // Overnight Dreams & Journal (Category 14 of potato.md)
      if (url.pathname === '/api/ape/dreams' && method === 'GET') {
        const limitParam = parseInt(url.searchParams.get('limit') || '10', 10);
        const dreams = this.apeService.getDreams(limitParam);
        this.sendJson(res, 200, { success: true, dreams });
        return;
      }

      if (url.pathname === '/api/ape/dreams/simulate' && method === 'POST') {
        const dream = this.apeService.simulateOvernightDream();
        this.sendJson(res, 201, { success: true, dream });
        return;
      }

      // Personal Environment / Sanctuary (Section 3.1 & Top 10 #9 of potato.md)
      if (url.pathname === '/api/ape/personal-space' && method === 'GET') {
        const spaceState = this.apeService.getPersonalEnvironmentState();
        this.sendJson(res, 200, { success: true, state: spaceState });
        return;
      }

      if (url.pathname === '/api/ape/personal-space/item' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const item = this.apeService.addPersonalSpaceItem(body);
        this.sendJson(res, 201, { success: true, item });
        return;
      }

      if (url.pathname === '/api/ape/personal-space/item' && method === 'PATCH') {
        const body = (await this.readJsonBody(req)) as any;
        const item = this.apeService.updatePersonalSpaceItem(body.id, body.updates);
        this.sendJson(res, 200, { success: true, item });
        return;
      }

      if (url.pathname === '/api/ape/personal-space/item' && method === 'DELETE') {
        const body = (await this.readJsonBody(req)) as { id: string };
        const removed = this.apeService.removePersonalSpaceItem(body.id);
        this.sendJson(res, 200, { success: removed });
        return;
      }

      if (url.pathname === '/api/ape/personal-space/rearrange' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as {
          action: string;
          reflection: string;
          itemsInvolved?: string[];
        };
        const arrangement = this.apeService.rearrangePersonalSpace(
          body.action,
          body.reflection,
          body.itemsInvolved,
        );
        this.sendJson(res, 201, { success: true, arrangement });
        return;
      }

      if (url.pathname === '/api/ape/personal-space/atmosphere' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const atmosphere = this.apeService.updatePersonalSpaceAtmosphere(body);
        this.sendJson(res, 200, { success: true, atmosphere });
        return;
      }

      // Dynamic Taste Formation & Aesthetic Profile (Section 1.2 & Top 10 #3 of potato.md)
      if (url.pathname === '/api/ape/taste-profile' && method === 'GET') {
        const categoryParam = url.searchParams.get('category') as any;
        const profile = this.apeService.getAestheticTasteProfile(categoryParam || undefined);
        this.sendJson(res, 200, { success: true, profile });
        return;
      }

      if (url.pathname === '/api/ape/taste-profile/appraise' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = await this.apeService.appraiseAestheticExperience(body);
        this.sendJson(res, 200, { success: true, result });
        return;
      }

      if (url.pathname === '/api/ape/experiential-states' && method === 'GET') {
        const activeEpisodes = this.experientialStateRepo.listActiveEpisodes();
        this.sendJson(res, 200, {
          catalogue: EXPERIENTIAL_STATE_CATALOG,
          activeEpisodes,
        });
        return;
      }

      if (url.pathname === '/api/ape/emotions/activate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as {
          emotionId: string;
          intensity?: number;
          reason?: string;
        };
        if (!body.emotionId) {
          this.sendJson(res, 400, { error: 'emotionId is required' });
          return;
        }
        const emotion = this.apeService.activateEmotion(
          body.emotionId,
          body.intensity ?? 0.85,
          body.reason || 'Manual affective induction via Arletex Dev Toolbox',
        );
        this.sendJson(res, 200, { success: true, emotion });
        return;
      }

      if (url.pathname === '/api/ape/experiential-states/activate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as { stateId: string; intensity?: number };
        const def = EXPERIENTIAL_STATE_CATALOG.find((s) => s.id === body.stateId);
        if (!def) {
          this.sendJson(res, 404, { error: `Experiential state '${body.stateId}' not found` });
          return;
        }
        const now = new Date().toISOString();
        const episode: ExperientialStateInstance = {
          id: def.id,
          instanceId: crypto.randomUUID(),
          name: def.name,
          kind: def.kind,
          category: def.category,
          intensity: body.intensity ?? 0.8,
          confidence: 0.9,
          valence: def.defaultValence,
          arousal: def.defaultArousal,
          onsetAt: now,
          lastUpdatedAt: now,
          sourceEventIds: [],
          supportingEvidence: ['Manual activation via API / UI'],
          counterEvidence: [],
          associatedMemoryIds: [],
          relatedStateIds: [],
          appraisalIds: [],
          unresolvedTensions: [],
          effects: [],
          lifecycle: 'active',
        };
        this.experientialStateRepo.saveEpisode(episode);
        this.sendJson(res, 200, { success: true, episode });
        return;
      }

      if (url.pathname === '/api/ape/events' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = await this.apeService.processEvent(body);
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/perceive' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const modality = body?.modality;
        if (modality === 'visual') {
          const input = VisualPerceptionInputSchema.parse(body);
          const result = await this.apeService.processVisualPerception(input);
          this.sendJson(res, 200, result);
          return;
        }
        if (modality === 'auditory') {
          const input = AuditoryPerceptionInputSchema.parse(body);
          const result = await this.apeService.processAuditoryPerception(input);
          this.sendJson(res, 200, result);
          return;
        }
        this.sendJson(res, 400, { error: "modality must be 'visual' or 'auditory'" });
        return;
      }

      if (url.pathname === '/api/ape/relationship' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getRelationshipConfig());
        return;
      }

      if (url.pathname === '/api/ape/relationship' && (method === 'PATCH' || method === 'POST')) {
        const body = (await this.readJsonBody(req)) as any;
        try {
          const updated = this.apeService.updateRelationshipConfig(body);
          this.sendJson(res, 200, updated);
        } catch (invErr: any) {
          this.sendJson(res, 400, { error: invErr.message });
        }
        return;
      }

      // Master Six-Engine Endpoints
      if (url.pathname === '/api/ape/master' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getMasterState());
        return;
      }

      if (url.pathname === '/api/ape/personality' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getPersonalityState());
        return;
      }

      if (url.pathname === '/api/ape/personality' && (method === 'PATCH' || method === 'POST')) {
        const body = (await this.readJsonBody(req)) as any;
        this.apeService.savePersonalityState(body);
        this.sendJson(res, 200, this.apeService.getPersonalityState());
        return;
      }

      if (url.pathname === '/api/ape/motivational' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getMotivationalState());
        return;
      }

      if (url.pathname === '/api/ape/motivational' && (method === 'PATCH' || method === 'POST')) {
        const body = (await this.readJsonBody(req)) as any;
        this.apeService.saveMotivationalState(body);
        this.sendJson(res, 200, this.apeService.getMotivationalState());
        return;
      }

      if (url.pathname === '/api/ape/relationship/extended' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getExtendedRelationshipState());
        return;
      }

      if (
        url.pathname === '/api/ape/relationship/extended' &&
        (method === 'PATCH' || method === 'POST')
      ) {
        const body = (await this.readJsonBody(req)) as any;
        try {
          this.apeService.saveExtendedRelationshipState(body);
          this.sendJson(res, 200, this.apeService.getExtendedRelationshipState());
        } catch (invErr: any) {
          this.sendJson(res, 400, { error: invErr.message });
        }
        return;
      }

      if (url.pathname === '/api/ape/self-model/describe' && method === 'GET') {
        const desc = this.apeService.getComprehensiveSelfDescription();
        this.sendJson(res, 200, desc);
        return;
      }

      if (url.pathname === '/api/ape/self-model/experience' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.recordVerifiedExperience(body);
        this.sendJson(res, 200, {
          success: true,
          result,
          selfModel: this.apeService.getSelfModel(),
        });
        return;
      }

      if (url.pathname === '/api/ape/self-model/perceived-capability' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const item = this.apeService.registerPerceivedCapability(body);
        this.sendJson(res, 200, { success: true, item, selfModel: this.apeService.getSelfModel() });
        return;
      }

      if (url.pathname === '/api/ape/self-model' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getSelfModel());
        return;
      }

      if (url.pathname === '/api/ape/self-model' && (method === 'PATCH' || method === 'POST')) {
        const body = (await this.readJsonBody(req)) as any;
        this.apeService.saveSelfModel(body);
        this.sendJson(res, 200, this.apeService.getSelfModel());
        return;
      }

      if (url.pathname === '/api/ape/development' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getDevelopmentState());
        return;
      }

      if (url.pathname === '/api/ape/development' && (method === 'PATCH' || method === 'POST')) {
        const body = (await this.readJsonBody(req)) as any;
        this.apeService.saveDevelopmentState(body);
        this.sendJson(res, 200, this.apeService.getDevelopmentState());
        return;
      }

      // ==========================================
      // Narrative Identity Routes
      // ==========================================
      if (url.pathname === '/api/ape/narrative/state' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getNarrativeState());
        return;
      }

      if (url.pathname === '/api/ape/narrative/history' && method === 'GET') {
        const epochId = url.searchParams.get('epochId') || undefined;
        const category = (url.searchParams.get('category') as any) || undefined;
        const includeReappraisals = url.searchParams.get('includeReappraisals') !== 'false';
        const reconstruction = this.apeService.reconstructNarrativeHistory({
          epochId,
          category,
          includeReappraisals,
        });
        this.sendJson(res, 200, reconstruction);
        return;
      }

      if (url.pathname === '/api/ape/narrative/milestones' && method === 'GET') {
        const epochId = url.searchParams.get('epochId') || undefined;
        const category = (url.searchParams.get('category') as any) || undefined;
        const status = (url.searchParams.get('status') as any) || undefined;
        this.sendJson(
          res,
          200,
          this.apeService.getNarrativeMilestones({ epochId, category, status }),
        );
        return;
      }

      if (url.pathname === '/api/ape/narrative/milestone' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const milestone = this.apeService.recordPersonalMilestone(body);
        this.sendJson(res, 201, { success: true, milestone });
        return;
      }

      if (url.pathname === '/api/ape/narrative/reappraise' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const interpretation = this.apeService.reappraiseExperience(body);
        this.sendJson(res, 200, { success: true, interpretation });
        return;
      }

      if (url.pathname === '/api/ape/narrative/epoch/advance' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const epoch = this.apeService.advanceNarrativeEpoch(body);
        this.sendJson(res, 201, { success: true, epoch });
        return;
      }

      if (url.pathname === '/api/ape/narrative/epochs' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getNarrativeEpochs());
        return;
      }

      // ==========================================
      // Temporal Cognition Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/temporal/overview' && method === 'GET') {
        const nowIso = url.searchParams.get('now') || undefined;
        this.sendJson(res, 200, this.apeService.getTemporalOverview(nowIso));
        return;
      }

      if (url.pathname === '/api/ape/temporal/classify' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.classifyTemporalHorizon(body.entity, body.nowIso);
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/temporal/distinguish' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.distinguishTemporalEntities(
          body.entities || [],
          body.nowIso,
        );
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/temporal/order' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.orderChronologically(body.events || []);
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/temporal/intentions' && method === 'GET') {
        const status = (url.searchParams.get('status') as any) || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        this.sendJson(res, 200, this.apeService.listFutureIntentions({ status, limit }));
        return;
      }

      if (url.pathname === '/api/ape/temporal/intention' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const intention = this.apeService.createFutureIntention(body);
        this.sendJson(res, 201, { success: true, intention });
        return;
      }

      if (
        url.pathname.startsWith('/api/ape/temporal/intention/') &&
        url.pathname.endsWith('/fulfill') &&
        method === 'POST'
      ) {
        const parts = url.pathname.split('/');
        const id = parts[5];
        if (!id) {
          this.sendJson(res, 400, { error: 'Missing intention ID' });
          return;
        }
        const intention = this.apeService.fulfillFutureIntention(id);
        this.sendJson(res, 200, { success: Boolean(intention), intention });
        return;
      }

      if (
        url.pathname.startsWith('/api/ape/temporal/intention/') &&
        url.pathname.endsWith('/cancel') &&
        method === 'POST'
      ) {
        const parts = url.pathname.split('/');
        const id = parts[5];
        if (!id) {
          this.sendJson(res, 400, { error: 'Missing intention ID' });
          return;
        }
        const intention = this.apeService.cancelFutureIntention(id);
        this.sendJson(res, 200, { success: Boolean(intention), intention });
        return;
      }

      if (url.pathname === '/api/ape/temporal/commitments' && method === 'GET') {
        const status = (url.searchParams.get('status') as any) || undefined;
        const partnerName = url.searchParams.get('partnerName') || undefined;
        this.sendJson(res, 200, this.apeService.listCommitments({ status, partnerName }));
        return;
      }

      if (url.pathname === '/api/ape/temporal/commitment' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const commitment = this.apeService.recordCommitment(body);
        this.sendJson(res, 201, { success: true, commitment });
        return;
      }

      if (
        url.pathname.startsWith('/api/ape/temporal/commitment/') &&
        url.pathname.endsWith('/fulfill') &&
        method === 'POST'
      ) {
        const parts = url.pathname.split('/');
        const id = parts[5];
        if (!id) {
          this.sendJson(res, 400, { error: 'Missing commitment ID' });
          return;
        }
        const body = (await this.readJsonBody(req)) as any;
        const commitment = this.apeService.fulfillCommitment(
          id,
          body.evidence || 'Verified fulfilled',
        );
        this.sendJson(res, 200, { success: Boolean(commitment), commitment });
        return;
      }

      if (
        url.pathname.startsWith('/api/ape/temporal/commitment/') &&
        url.pathname.endsWith('/renegotiate') &&
        method === 'POST'
      ) {
        const parts = url.pathname.split('/');
        const id = parts[5];
        if (!id) {
          this.sendJson(res, 400, { error: 'Missing commitment ID' });
          return;
        }
        const body = (await this.readJsonBody(req)) as any;
        const commitment = this.apeService.renegotiateCommitment(
          id,
          body.newTargetTime,
          body.reason || '',
        );
        this.sendJson(res, 200, { success: Boolean(commitment), commitment });
        return;
      }

      if (url.pathname === '/api/ape/temporal/plans' && method === 'GET') {
        const status = (url.searchParams.get('status') as any) || undefined;
        this.sendJson(res, 200, this.apeService.listLongTermPlans(status));
        return;
      }

      if (url.pathname === '/api/ape/temporal/plan' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const plan = this.apeService.createLongTermPlan(body);
        this.sendJson(res, 201, { success: true, plan });
        return;
      }

      if (
        url.pathname.startsWith('/api/ape/temporal/plan/') &&
        url.pathname.includes('/milestone/') &&
        url.pathname.endsWith('/complete') &&
        method === 'POST'
      ) {
        const parts = url.pathname.split('/');
        const planId = parts[5];
        const milestoneId = parts[7];
        if (!planId || !milestoneId) {
          this.sendJson(res, 400, { error: 'Missing planId or milestoneId' });
          return;
        }
        const plan = this.apeService.completePlanMilestone(planId, milestoneId);
        this.sendJson(res, 200, { success: Boolean(plan), plan });
        return;
      }

      if (url.pathname === '/api/ape/temporal/duration/estimate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.estimateDuration(body.operationKey, body.fallbackMs);
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/temporal/duration/record' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const profile = this.apeService.recordActualDuration(
          body.operationKey,
          body.actualDurationMs,
          body.context,
        );
        this.sendJson(res, 200, { success: true, profile });
        return;
      }

      // ==========================================
      // World Model Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/world/overview' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getWorldOverview());
        return;
      }

      if (url.pathname === '/api/ape/world/entities' && method === 'GET') {
        const entityType = (url.searchParams.get('type') as any) || undefined;
        const category = url.searchParams.get('category') || undefined;
        const locationId = url.searchParams.get('locationId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        this.sendJson(
          res,
          200,
          this.apeService.listWorldEntities({ entityType, category, locationId, limit }),
        );
        return;
      }

      if (url.pathname.startsWith('/api/ape/world/entity/') && method === 'GET') {
        const parts = url.pathname.split('/');
        const idOrName = parts[5];
        if (!idOrName) {
          this.sendJson(res, 400, { error: 'Missing entity identifier' });
          return;
        }
        const data = this.apeService.getWorldEntity(decodeURIComponent(idOrName));
        if (!data) {
          this.sendJson(res, 404, { error: 'Entity not found' });
          return;
        }
        this.sendJson(res, 200, data);
        return;
      }

      if (url.pathname === '/api/ape/world/entity' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const entity = this.apeService.addWorldEntity(body);
        this.sendJson(res, 201, { success: true, entity });
        return;
      }

      if (url.pathname === '/api/ape/world/observe' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.observeWorld(body);
        this.sendJson(res, 200, { success: true, ...result });
        return;
      }

      if (url.pathname === '/api/ape/world/relations' && method === 'GET') {
        const sourceEntityId = url.searchParams.get('sourceId') || undefined;
        const targetEntityId = url.searchParams.get('targetId') || undefined;
        const relationType = (url.searchParams.get('type') as any) || undefined;
        this.sendJson(
          res,
          200,
          this.apeService.listWorldRelations({ sourceEntityId, targetEntityId, relationType }),
        );
        return;
      }

      if (url.pathname === '/api/ape/world/relation' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const relation = this.apeService.addWorldRelation(body);
        this.sendJson(res, 201, { success: true, relation });
        return;
      }

      if (url.pathname === '/api/ape/world/changes' && method === 'GET') {
        const entityId = url.searchParams.get('entityId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        this.sendJson(res, 200, this.apeService.listWorldEnvironmentalChanges({ entityId, limit }));
        return;
      }

      if (url.pathname === '/api/ape/world/change' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const change = this.apeService.recordWorldEnvironmentalChange(body);
        this.sendJson(res, 201, { success: true, change });
        return;
      }

      if (url.pathname === '/api/ape/world/causal' && method === 'GET') {
        const causeEntityId = url.searchParams.get('causeId') || undefined;
        const effectEntityId = url.searchParams.get('effectId') || undefined;
        this.sendJson(
          res,
          200,
          this.apeService.listWorldCausalRelationships({ causeEntityId, effectEntityId }),
        );
        return;
      }

      if (url.pathname === '/api/ape/world/causal' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const causal = this.apeService.registerWorldCausalRelationship(body);
        this.sendJson(res, 201, { success: true, causal });
        return;
      }

      if (url.pathname === '/api/ape/world/unknowns' && method === 'GET') {
        const status = (url.searchParams.get('status') as any) || undefined;
        const domain = url.searchParams.get('domain') || undefined;
        this.sendJson(res, 200, this.apeService.listWorldUnknowns({ status, domain }));
        return;
      }

      if (url.pathname === '/api/ape/world/unknown' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const unknown = this.apeService.recordWorldUnknown(body);
        this.sendJson(res, 201, { success: true, unknown });
        return;
      }

      if (
        url.pathname.startsWith('/api/ape/world/unknown/') &&
        url.pathname.endsWith('/resolve') &&
        method === 'POST'
      ) {
        const parts = url.pathname.split('/');
        const id = parts[5];
        if (!id) {
          this.sendJson(res, 400, { error: 'Missing unknown ID' });
          return;
        }
        const body = (await this.readJsonBody(req)) as any;
        const unknown = this.apeService.resolveWorldUnknown(
          id,
          body.resolutionEvidence || 'Empirically verified',
        );
        this.sendJson(res, 200, { success: Boolean(unknown), unknown });
        return;
      }

      if (url.pathname === '/api/ape/world/epistemic-analysis' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getWorldEpistemicAnalysis());
        return;
      }

      // ==========================================
      // Multimodal Perception Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/perception/image' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.interpretImage(body);
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/perception/audio' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.interpretAudio(body);
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/perception/video' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.interpretVideo(body);
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/perception/screen' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.interpretScreen(body);
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/perception/fuse' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const frame = this.apeService.fuseMultimodalPerception(body);
        this.sendJson(res, 201, { success: true, frame });
        return;
      }

      if (url.pathname === '/api/ape/perception/latest' && method === 'GET') {
        this.sendJson(res, 200, this.apeService.getLatestPerceptualFrame());
        return;
      }

      if (url.pathname === '/api/ape/perception/events' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        this.sendJson(res, 200, this.apeService.listPerceptualEvents(limit));
        return;
      }

      if (url.pathname === '/api/ape/perception/objects' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        this.sendJson(res, 200, this.apeService.listDetectedObjects(limit));
        return;
      }

      // ==========================================
      // Embodiment & Interoception Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/embodiment/cycle' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const snapshot = await this.apeService.conductInteroceptiveCycle(body);
        this.sendJson(res, 201, { success: true, snapshot });
        return;
      }

      if (url.pathname === '/api/ape/embodiment/latest' && method === 'GET') {
        const snapshot = this.apeService.getLatestInteroceptiveSnapshot();
        this.sendJson(res, 200, snapshot);
        return;
      }

      if (url.pathname === '/api/ape/embodiment/snapshots' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const snapshots = this.embodimentRepo.listSnapshots(limit);
        this.sendJson(res, 200, snapshots);
        return;
      }

      if (url.pathname === '/api/ape/embodiment/constraints' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const events = this.embodimentRepo.listConstraintEvents(limit);
        this.sendJson(res, 200, events);
        return;
      }

      if (url.pathname === '/api/ape/embodiment/directive' && method === 'GET') {
        const directive = this.embodimentRepo.getLatestRegulationDirective();
        this.sendJson(res, 200, directive);
        return;
      }

      if (url.pathname === '/api/ape/embodiment/plan-adjustment' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const adjustment = this.apeService.incorporateIntoPlanning(body);
        this.sendJson(res, 200, { success: true, adjustment });
        return;
      }

      // ==========================================
      // Sensorimotor and Action Grounding Routes
      // ==========================================
      if (url.pathname === '/api/ape/sensorimotor/action' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const record = await this.apeService.executeSensorimotorAction(body);
        this.sendJson(res, 201, { success: true, record });
        return;
      }

      if (url.pathname === '/api/ape/sensorimotor/actions' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const actions = this.apeService.getRecentSensorimotorActions(limit);
        this.sendJson(res, 200, actions);
        return;
      }

      if (url.pathname === '/api/ape/sensorimotor/calibrate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const calibration = this.apeService.calibrateSpatialEnvironment(body);
        this.sendJson(res, 200, { success: true, calibration });
        return;
      }

      if (url.pathname === '/api/ape/sensorimotor/calibration' && method === 'GET') {
        const calibration = this.apeService.getSpatialCalibration();
        this.sendJson(res, 200, calibration);
        return;
      }

      if (url.pathname === '/api/ape/sensorimotor/strategy' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const strategy = this.apeService.recordInteractionStrategy(body);
        this.sendJson(res, 201, { success: true, strategy });
        return;
      }

      if (url.pathname === '/api/ape/sensorimotor/strategy' && method === 'GET') {
        const app = url.searchParams.get('app') || 'general';
        const goal = url.searchParams.get('goal') || 'interact';
        const plan = this.apeService.getAdaptiveActionPlan(app, goal);
        this.sendJson(res, 200, plan);
        return;
      }

      if (url.pathname === '/api/ape/sensorimotor/summary' && method === 'GET') {
        const summary = this.apeService.sensorimotorEngine.getActionSummary();
        this.sendJson(res, 200, summary);
        return;
      }

      // ==========================================
      // Situational Awareness Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/situational/activity' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = this.apeService.startOperationalActivity(body);
        this.sendJson(res, 201, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/situational/activity' && method === 'GET') {
        const activity = this.apeService.getActiveOperationalActivity();
        this.sendJson(res, 200, activity);
        return;
      }

      if (url.pathname === '/api/ape/situational/activity/pause' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const paused = this.apeService.pauseOperationalActivity(body?.id);
        this.sendJson(res, 200, { success: Boolean(paused), activity: paused });
        return;
      }

      if (url.pathname === '/api/ape/situational/activity/resume' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const resumed = this.apeService.resumeOperationalActivity(body.id);
        this.sendJson(res, 200, { success: true, activity: resumed });
        return;
      }

      if (url.pathname === '/api/ape/situational/activity/complete' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const completed = this.apeService.completeOperationalActivity(body?.id);
        this.sendJson(res, 200, { success: Boolean(completed), activity: completed });
        return;
      }

      if (url.pathname === '/api/ape/situational/app' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const updated = this.apeService.updateActiveApplication(body);
        this.sendJson(res, 200, { success: true, activeApplication: updated });
        return;
      }

      if (url.pathname === '/api/ape/situational/event' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const event = this.apeService.recordEnvironmentalEvent(body);
        this.sendJson(res, 201, { success: true, event });
        return;
      }

      if (url.pathname === '/api/ape/situational/events' && method === 'GET') {
        const layer = (url.searchParams.get('layer') as any) || undefined;
        const isInterruption = url.searchParams.has('isInterruption')
          ? url.searchParams.get('isInterruption') === 'true'
          : undefined;
        const minRelevance = url.searchParams.get('minRelevance')
          ? parseFloat(url.searchParams.get('minRelevance')!)
          : undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const events = this.situationalRepo.listEnvironmentalEvents({
          layer,
          isInterruption,
          minRelevance,
          limit,
        });
        this.sendJson(res, 200, events);
        return;
      }

      if (url.pathname === '/api/ape/situational/interruption' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const event = this.apeService.handleSituationalInterruption(body);
        this.sendJson(res, 201, { success: true, event });
        return;
      }

      if (url.pathname === '/api/ape/situational/describe' && method === 'GET') {
        const description = this.apeService.describeCurrentSituation();
        this.sendJson(res, 200, description);
        return;
      }

      if (
        url.pathname === '/api/ape/situational/snapshot' &&
        (method === 'GET' || method === 'POST')
      ) {
        const snapshot = this.apeService.createSituationalSnapshot();
        this.sendJson(res, 200, snapshot);
        return;
      }

      // ==========================================
      // Attention and Salience Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/attention/evaluate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.evaluateAttentionStimuli(body.stimuli || []);
        this.sendJson(res, 200, { success: true, result });
        return;
      }

      if (url.pathname === '/api/ape/attention/switch' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const switchEvent = this.apeService.switchAttentionFocus(
          body.newTarget,
          body.reason,
          body.forcedByUrgency,
        );
        this.sendJson(res, 200, { success: true, switchEvent });
        return;
      }

      if (url.pathname === '/api/ape/attention/dwell' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const updated = this.apeService.updateSustainedAttention(body.elapsedMs || 0);
        this.sendJson(res, 200, { success: true, target: updated });
        return;
      }

      if (url.pathname === '/api/ape/attention/focus' && (method === 'GET' || method === 'POST')) {
        const focusState = this.apeService.captureAttentionalFocusState();
        this.sendJson(res, 200, focusState);
        return;
      }

      if (url.pathname === '/api/ape/attention/summary' && method === 'GET') {
        const summary = this.apeService.getAttentionSummary();
        this.sendJson(res, 200, summary);
        return;
      }

      if (url.pathname === '/api/ape/attention/switches' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const switches = this.attentionRepo.listSwitchEvents(limit);
        this.sendJson(res, 200, switches);
        return;
      }

      if (url.pathname === '/api/ape/attention/evaluations' && method === 'GET') {
        const wasAttended = url.searchParams.has('wasAttended')
          ? url.searchParams.get('wasAttended') === 'true'
          : undefined;
        const stimulusType = url.searchParams.get('type') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const evaluations = this.attentionRepo.listStimulusEvaluations({
          wasAttended,
          stimulusType,
          limit,
        });
        this.sendJson(res, 200, evaluations);
        return;
      }

      // ==========================================
      // Working Memory Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/working-memory/context' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const buffer = this.apeService.initializeWorkingMemoryContext(
          body.taskId,
          body.goalTitle,
          body.maxCapacity,
        );
        this.sendJson(res, 201, { success: true, buffer });
        return;
      }

      if (url.pathname === '/api/ape/working-memory/buffer' && method === 'GET') {
        const buffer = this.apeService.workingMemoryEngine.getActiveBuffer();
        this.sendJson(res, 200, buffer);
        return;
      }

      if (url.pathname === '/api/ape/working-memory/item' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const item = this.apeService.retainWorkingMemoryItem(body);
        this.sendJson(res, 201, { success: true, item });
        return;
      }

      if (url.pathname === '/api/ape/working-memory/item' && method === 'GET') {
        const key = url.searchParams.get('key');
        if (!key) {
          this.sendJson(res, 400, { error: 'Missing key parameter' });
          return;
        }
        const item = this.apeService.getWorkingMemoryItem(key);
        if (!item) {
          this.sendJson(res, 404, { error: 'Item not found' });
          return;
        }
        this.sendJson(res, 200, item);
        return;
      }

      if (url.pathname === '/api/ape/working-memory/item' && method === 'DELETE') {
        const key = url.searchParams.get('key');
        if (!key) {
          this.sendJson(res, 400, { error: 'Missing key parameter' });
          return;
        }
        const removed = this.apeService.removeWorkingMemoryItem(key);
        this.sendJson(res, 200, { success: removed });
        return;
      }

      if (url.pathname === '/api/ape/working-memory/manipulate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const updated = this.apeService.manipulateWorkingMemoryItem(
          body.slotKey,
          () => body.mutation,
        );
        this.sendJson(res, 200, { success: true, item: updated });
        return;
      }

      if (url.pathname === '/api/ape/working-memory/step' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const step = this.apeService.recordWorkingMemoryStep(body);
        this.sendJson(res, 201, { success: true, step });
        return;
      }

      if (url.pathname === '/api/ape/working-memory/consideration' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const considerations = this.apeService.addWorkingMemoryConsideration(body.consideration);
        this.sendJson(res, 200, { success: true, considerations });
        return;
      }

      if (url.pathname === '/api/ape/working-memory/consideration' && method === 'DELETE') {
        const body = (await this.readJsonBody(req)) as any;
        const considerations = this.apeService.removeWorkingMemoryConsideration(body.consideration);
        this.sendJson(res, 200, { success: true, considerations });
        return;
      }

      if (url.pathname === '/api/ape/working-memory/snapshot' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const snapshot = this.apeService.createWorkingMemorySnapshot(
          body.reason || 'Manual snapshot',
        );
        this.sendJson(res, 201, { success: true, snapshot });
        return;
      }

      if (url.pathname === '/api/ape/working-memory/recover' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const buffer = this.apeService.recoverWorkingMemoryContext(body.taskId);
        this.sendJson(res, 200, { success: true, buffer });
        return;
      }

      if (url.pathname === '/api/ape/working-memory/summary' && method === 'GET') {
        const summary = this.apeService.getWorkingMemorySummary();
        this.sendJson(res, 200, { summary });
        return;
      }

      // ==========================================
      // Multi-System Memory Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/memory/multi/encode' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const entry = this.apeService.encodeMultiSystemMemory(body);
        this.sendJson(res, 201, { success: true, entry });
        return;
      }

      if (url.pathname === '/api/ape/memory/multi/query' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.retrieveMultiSystemMemory(body);
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/memory/multi/consolidate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const entry = this.apeService.consolidateWorkingMemoryToLongTerm(body);
        this.sendJson(res, 201, { success: true, entry });
        return;
      }

      if (url.pathname === '/api/ape/memory/multi/decay' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.applyMemoryDecay(body.elapsedHours || 24);
        this.sendJson(res, 200, { success: true, ...result });
        return;
      }

      if (url.pathname === '/api/ape/memory/multi/correct' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const entry = this.apeService.correctMultiSystemMemory(
          body.id,
          body.newContent,
          body.reason,
        );
        this.sendJson(res, 200, { success: true, entry });
        return;
      }

      if (url.pathname === '/api/ape/memory/multi/contradiction' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const contradiction = this.apeService.detectMemoryContradiction(
          body.memoryIdA,
          body.memoryIdB,
          body.conflictDescription,
        );
        this.sendJson(res, 201, { success: true, contradiction });
        return;
      }

      if (url.pathname === '/api/ape/memory/multi/contradiction/resolve' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const resolved = this.apeService.resolveMemoryContradiction(
          body.id,
          body.strategy,
          body.winningMemoryId,
        );
        this.sendJson(res, 200, { success: true, contradiction: resolved });
        return;
      }

      if (url.pathname === '/api/ape/memory/multi/summary' && method === 'GET') {
        const summary = this.apeService.getMultiSystemMemorySummary();
        this.sendJson(res, 200, summary);
        return;
      }

      // ==========================================
      // Learning and Adaptation Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/learning/experience' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const experience = this.apeService.recordLearningExperience(body);
        this.sendJson(res, 201, { success: true, experience });
        return;
      }

      if (url.pathname === '/api/ape/learning/experiences' && method === 'GET') {
        const channel = url.searchParams.get('channel') as any;
        const domain = url.searchParams.get('domain') || undefined;
        const outcome = url.searchParams.get('outcome') as any;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        const experiences = this.apeService.learningEngine['repo'].listExperiences({
          channel: channel || undefined,
          domain,
          outcome: outcome || undefined,
          limit,
        });
        this.sendJson(res, 200, experiences);
        return;
      }

      if (url.pathname === '/api/ape/learning/rule' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const rule = this.apeService.createAdaptationRule(body);
        this.sendJson(res, 201, { success: true, rule });
        return;
      }

      if (url.pathname === '/api/ape/learning/rules' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const minConfidence = url.searchParams.get('minConfidence')
          ? parseFloat(url.searchParams.get('minConfidence')!)
          : undefined;
        const rules = this.apeService.learningEngine['repo'].listRules({ domain, minConfidence });
        this.sendJson(res, 200, rules);
        return;
      }

      if (url.pathname === '/api/ape/learning/recommend' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const recommendation = this.apeService.getStrategyRecommendations(
          body.context,
          body.domain,
        );
        this.sendJson(res, 200, recommendation);
        return;
      }

      if (url.pathname === '/api/ape/learning/feedback' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const updatedRule = this.apeService.applyAdaptationFeedback(body.ruleId, body.outcome);
        this.sendJson(res, 200, { success: true, rule: updatedRule });
        return;
      }

      if (url.pathname === '/api/ape/learning/generalize' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const generalizedRule = this.apeService.generalizeAdaptationRule(
          body.ruleId,
          body.targetDomains,
        );
        this.sendJson(res, 200, { success: true, rule: generalizedRule });
        return;
      }

      if (url.pathname === '/api/ape/learning/patterns' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const patterns = this.apeService.recognizeLearningPatterns(domain);
        this.sendJson(res, 200, patterns);
        return;
      }

      if (url.pathname === '/api/ape/learning/summary' && method === 'GET') {
        const summary = this.apeService.getLearningSummary();
        this.sendJson(res, 200, summary);
        return;
      }

      // ==========================================
      // General Diverse Reasoning Routes
      // ==========================================
      if (url.pathname === '/api/ape/reasoning/deduce' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const task = this.apeService.executeDeduction(body.premises, body.query, body.domain);
        this.sendJson(res, 201, { success: true, task });
        return;
      }

      if (url.pathname === '/api/ape/reasoning/induce' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const task = this.apeService.executeInduction(body.observations, body.query, body.domain);
        this.sendJson(res, 201, { success: true, task });
        return;
      }

      if (url.pathname === '/api/ape/reasoning/abduce' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const task = this.apeService.executeAbduction(
          body.surprisingObservation,
          body.candidateExplanations,
          body.query,
          body.domain,
        );
        this.sendJson(res, 201, { success: true, task });
        return;
      }

      if (url.pathname === '/api/ape/reasoning/analogize' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const task = this.apeService.executeAnalogicalReasoning(
          body.sourceDomain,
          body.targetDomain,
          body.mappedRelations,
          body.query,
        );
        this.sendJson(res, 201, { success: true, task });
        return;
      }

      if (url.pathname === '/api/ape/reasoning/probabilistic' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const task = this.apeService.executeProbabilisticReasoning(
          body.prior,
          body.evidenceLikelihoodGivenHypothesis,
          body.evidenceLikelihoodGivenNotHypothesis,
          body.query,
          body.domain,
        );
        this.sendJson(res, 201, { success: true, task });
        return;
      }

      if (url.pathname === '/api/ape/reasoning/math' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const task = this.apeService.executeMathematicalReasoning(
          body.problem,
          body.steps,
          body.finalResult,
          body.domain,
        );
        this.sendJson(res, 201, { success: true, task });
        return;
      }

      if (url.pathname === '/api/ape/reasoning/multistep' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const task = this.apeService.executeMultiStepReasoning(body);
        this.sendJson(res, 201, { success: true, task });
        return;
      }

      if (url.pathname === '/api/ape/reasoning/evaluate-argument' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const evaluation = this.apeService.evaluateArgument(body.premises, body.conclusion);
        this.sendJson(res, 200, { success: true, evaluation });
        return;
      }

      if (url.pathname === '/api/ape/reasoning/tasks' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const paradigm = url.searchParams.get('paradigm') as any;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        const tasks = this.apeService.reasoningEngine['repo'].listTasks({
          domain,
          paradigm,
          limit,
        });
        this.sendJson(res, 200, tasks);
        return;
      }

      if (url.pathname === '/api/ape/reasoning/summary' && method === 'GET') {
        const summary = this.apeService.getReasoningSummary();
        this.sendJson(res, 200, summary);
        return;
      }

      // ==========================================
      // Causal Reasoning Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/causal/graph' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const graph = this.apeService.createOrUpdateCausalGraph(
          body.domain,
          body.nodes,
          body.links,
        );
        this.sendJson(res, 201, { success: true, graph });
        return;
      }

      if (url.pathname === '/api/ape/causal/graph' && method === 'GET') {
        const domain = url.searchParams.get('domain');
        const id = url.searchParams.get('id');
        if (id) {
          const graph = this.apeService.causalEngine['repo'].getGraphById(id);
          this.sendJson(res, graph ? 200 : 404, graph || { error: 'Graph not found' });
          return;
        }
        if (domain) {
          const graph = this.apeService.causalEngine['repo'].getGraphByDomain(domain);
          this.sendJson(res, graph ? 200 : 404, graph || { error: 'Graph not found for domain' });
          return;
        }
        const graphs = this.apeService.causalEngine['repo'].listGraphs();
        this.sendJson(res, 200, graphs);
        return;
      }

      if (url.pathname === '/api/ape/causal/infer' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.inferCauses(body.graphId, body.effectNodeId);
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/causal/intervene' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const intervention = this.apeService.testCausalIntervention(
          body.graphId,
          body.targetNodeId,
          body.interventionValue,
          body.effectNodeId,
          body.observedValue,
          body.baselineValue,
        );
        this.sendJson(res, 201, { success: true, intervention });
        return;
      }

      if (url.pathname === '/api/ape/causal/distinguish-correlation' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.distinguishCorrelationFromCausation(
          body.nodeAId,
          body.nodeBId,
          body.correlationCoefficient,
          body.potentialConfounders,
        );
        this.sendJson(res, 200, result);
        return;
      }

      if (url.pathname === '/api/ape/causal/revise' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const updatedGraph = this.apeService.reviseCausalBelief(
          body.graphId,
          body.sourceNodeId,
          body.targetNodeId,
          body.evidence,
        );
        this.sendJson(res, 200, { success: true, graph: updatedGraph });
        return;
      }

      if (url.pathname === '/api/ape/causal/summary' && method === 'GET') {
        const summary = this.apeService.getCausalSummary();
        this.sendJson(res, 200, summary);
        return;
      }

      // ==========================================
      // Predictive Cognition Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/predictive/prediction' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const prediction = this.apeService.makeCognitivePrediction(body);
        this.sendJson(res, 201, { success: true, prediction });
        return;
      }

      if (url.pathname === '/api/ape/predictive/resolve' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const resolved = this.apeService.resolveCognitivePrediction(
          body.id,
          body.actualOutcome,
          body.notes,
          body.resolvedAt,
        );
        this.sendJson(res, 200, { success: true, prediction: resolved });
        return;
      }

      if (url.pathname === '/api/ape/predictive/obstacles' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const obstacles = this.apeService.predictOperationalObstacles(
          body.taskOrPlanDescription,
          body.domain,
        );
        this.sendJson(res, 200, { success: true, obstacles });
        return;
      }

      if (url.pathname === '/api/ape/predictive/consequences' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const consequences = this.apeService.predictActionConsequences(
          body.intendedAction,
          body.context,
          body.domain,
        );
        this.sendJson(res, 200, { success: true, consequences });
        return;
      }

      if (url.pathname === '/api/ape/predictive/behavior' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const predictions = this.apeService.predictEntityBehavior(
          body.agentOrEntity,
          body.context,
          body.likelyActions,
          body.domain,
        );
        this.sendJson(res, 200, { success: true, predictions });
        return;
      }

      if (url.pathname === '/api/ape/predictive/predictions' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const status = url.searchParams.get('status') as any;
        const predictionType = url.searchParams.get('predictionType') as any;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        const predictions = this.apeService.predictiveEngine['repo'].listPredictions({
          domain,
          status,
          predictionType,
          limit,
        });
        this.sendJson(res, 200, predictions);
        return;
      }

      if (url.pathname === '/api/ape/predictive/metrics' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const metrics = this.apeService.getPredictionAccuracyMetrics(domain);
        this.sendJson(res, 200, metrics);
        return;
      }

      if (url.pathname === '/api/ape/predictive/summary' && method === 'GET') {
        const summary = this.apeService.getPredictiveSummary();
        this.sendJson(res, 200, summary);
        return;
      }

      // ==========================================
      // Imagination and Simulation Routes
      // ==========================================
      if (url.pathname === '/api/ape/simulation/scenario' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const scenario = this.apeService.simulateScenario(body);
        this.sendJson(res, 201, { success: true, scenario });
        return;
      }

      if (url.pathname === '/api/ape/simulation/counterfactual' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const scenario = this.apeService.reasonCounterfactual(body);
        this.sendJson(res, 201, { success: true, scenario });
        return;
      }

      if (url.pathname === '/api/ape/simulation/possibilities' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const scenario = this.apeService.explorePossibilities(body);
        this.sendJson(res, 201, { success: true, scenario });
        return;
      }

      if (url.pathname === '/api/ape/simulation/future' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const scenario = this.apeService.simulateFuture(body);
        this.sendJson(res, 201, { success: true, scenario });
        return;
      }

      if (url.pathname === '/api/ape/simulation/evaluate-decisions' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const evaluation = this.apeService.evaluateAlternativeDecisions(body);
        this.sendJson(res, 200, { success: true, evaluation });
        return;
      }

      if (url.pathname === '/api/ape/simulation/creative' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const scenario = this.apeService.constructCreativeHypothetical(body);
        this.sendJson(res, 201, { success: true, scenario });
        return;
      }

      if (url.pathname === '/api/ape/simulation/scenarios' && method === 'GET') {
        const type = url.searchParams.get('type') as any;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        const scenarios = this.apeService.simulationEngine.listScenarios({ type, limit });
        this.sendJson(res, 200, scenarios);
        return;
      }

      if (url.pathname.startsWith('/api/ape/simulation/scenarios/') && method === 'GET') {
        const id = url.pathname.slice('/api/ape/simulation/scenarios/'.length);
        const scenario = this.apeService.simulationEngine.getScenario(id);
        if (!scenario) {
          this.sendJson(res, 404, { error: 'Scenario not found' });
          return;
        }
        this.sendJson(res, 200, scenario);
        return;
      }

      if (url.pathname === '/api/ape/simulation/decisions' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const evaluations = this.apeService.simulationEngine.listDecisionEvaluations(limit);
        this.sendJson(res, 200, evaluations);
        return;
      }

      // ==========================================
      // Metacognition Subsystem Routes
      // ==========================================
      if (url.pathname === '/api/ape/metacognition/assess' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const assessment = this.apeService.assessCognitiveProcess(body);
        this.sendJson(res, 201, { success: true, assessment });
        return;
      }

      if (url.pathname === '/api/ape/metacognition/calibrate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const calibration = this.apeService.calibrateConfidence(
          body.statedConfidence,
          body.evidenceSufficiency,
          body.hasContradictions,
        );
        this.sendJson(res, 200, { success: true, calibration });
        return;
      }

      if (url.pathname === '/api/ape/metacognition/contradictions' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const contradictions = this.apeService.detectContradictions(body.statements);
        this.sendJson(res, 200, { success: true, contradictions });
        return;
      }

      if (url.pathname === '/api/ape/metacognition/evidence-sufficiency' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const assessment = this.apeService.assessEvidenceSufficiency(body);
        this.sendJson(res, 200, { success: true, assessment });
        return;
      }

      if (url.pathname === '/api/ape/metacognition/correct' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const correction = this.apeService.initiateSelfCorrection(body);
        this.sendJson(res, 201, { success: true, correction });
        return;
      }

      if (url.pathname === '/api/ape/metacognition/investigate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const decision = this.apeService.decideInvestigation(body.assessmentId);
        this.sendJson(res, 200, { success: true, decision });
        return;
      }

      if (url.pathname === '/api/ape/metacognition/assessments' && method === 'GET') {
        const targetDomain = url.searchParams.get('targetDomain') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        const assessments = this.apeService.metacognitionEngine.listAssessments({
          targetDomain,
          limit,
        });
        this.sendJson(res, 200, assessments);
        return;
      }

      if (url.pathname.startsWith('/api/ape/metacognition/assessments/') && method === 'GET') {
        const id = url.pathname.slice('/api/ape/metacognition/assessments/'.length);
        const assessment = this.apeService.metacognitionEngine.getAssessment(id);
        if (!assessment) {
          this.sendJson(res, 404, { error: 'Assessment not found' });
          return;
        }
        this.sendJson(res, 200, assessment);
        return;
      }

      if (url.pathname === '/api/ape/metacognition/corrections' && method === 'GET') {
        const assessmentId = url.searchParams.get('assessmentId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        const corrections = this.apeService.metacognitionEngine.listCorrections({
          assessmentId,
          limit,
        });
        this.sendJson(res, 200, corrections);
        return;
      }

      if (url.pathname === '/api/ape/metacognition/contradictions' && method === 'GET') {
        const status = url.searchParams.get('status') as any;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : undefined;
        const contradictions = this.apeService.metacognitionEngine.listContradictions({
          status,
          limit,
        });
        this.sendJson(res, 200, contradictions);
        return;
      }

      // ==========================================
      // Global Cognitive Integration Routes
      // ==========================================
      if (url.pathname === '/api/ape/integration/cycle' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const cycle = await this.apeService.processGlobalCognitiveEvent(body);
        this.sendJson(res, 201, { success: true, cycle });
        return;
      }

      if (url.pathname === '/api/ape/integration/snapshot' && method === 'GET') {
        const snapshot = this.apeService.getUnifiedCognitiveSnapshot();
        this.sendJson(res, 200, snapshot);
        return;
      }

      if (url.pathname === '/api/ape/integration/cycles' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const cycles = this.apeService.globalCognitiveEngine.listCycles(limit);
        this.sendJson(res, 200, cycles);
        return;
      }

      if (url.pathname.startsWith('/api/ape/integration/cycles/') && method === 'GET') {
        const id = url.pathname.slice('/api/ape/integration/cycles/'.length);
        const cycle = this.apeService.globalCognitiveEngine.getCycle(id);
        if (!cycle) {
          this.sendJson(res, 404, { error: 'Cycle not found' });
          return;
        }
        this.sendJson(res, 200, cycle);
        return;
      }

      // ==========================================
      // Executive Functions Routes
      // ==========================================
      if (url.pathname === '/api/ape/executive/inhibit' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const evaluation = this.apeService.evaluateActionInhibition(body);
        this.sendJson(res, 200, { success: true, evaluation });
        return;
      }

      if (url.pathname === '/api/ape/executive/task-switch' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const record = this.apeService.executeTaskSwitch(body);
        this.sendJson(res, 201, { success: true, record });
        return;
      }

      if (url.pathname === '/api/ape/executive/wm-gating' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const directive = this.apeService.regulateWorkingMemoryGating(body);
        this.sendJson(res, 201, { success: true, directive });
        return;
      }

      if (url.pathname === '/api/ape/executive/delayed-gratification' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const evaluation = this.apeService.evaluateDelayedGratification(body);
        this.sendJson(res, 200, { success: true, evaluation });
        return;
      }

      if (url.pathname === '/api/ape/executive/select-response' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const selection = this.apeService.selectOptimalResponse(body.candidates);
        this.sendJson(res, 200, { success: true, selection });
        return;
      }

      if (url.pathname === '/api/ape/executive/state' && method === 'GET') {
        const state = this.apeService.executiveEngine.getControlState();
        this.sendJson(res, 200, state || {});
        return;
      }

      if (url.pathname === '/api/ape/executive/inhibitions' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const inhibitions = this.apeService.executiveEngine.listInhibitions(limit);
        this.sendJson(res, 200, inhibitions);
        return;
      }

      if (url.pathname === '/api/ape/executive/switches' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const switches = this.apeService.executiveEngine.listTaskSwitches(limit);
        this.sendJson(res, 200, switches);
        return;
      }

      // ==========================================
      // Self-Generated Goals Routes
      // ==========================================
      if (url.pathname === '/api/ape/goals/generate' && method === 'POST') {
        const body = ((await this.readJsonBody(req)) || {}) as any;
        const mot = this.apeService.getMasterState().motivational;
        const curiosityNeed = mot?.needs?.novelty_curiosity ?? 0.5;
        const masteryNeed = mot?.needs?.competence_mastery ?? 0.5;
        const inferredOrigin =
          body.origin || (curiosityNeed >= masteryNeed ? 'curiosity' : 'self_improvement');
        const fallbackTopic =
          body.interestTopic ||
          body.curiosityTheme ||
          body.topic ||
          body.title ||
          (typeof body.context === 'string' && body.context !== 'idle_experiment'
            ? body.context
            : 'Memory continuity & autonomous reasoning refinement');

        let goal;
        switch (inferredOrigin) {
          case 'interest':
            goal = this.apeService.generateGoalFromInterest({
              ...body,
              interestTopic: body.interestTopic || fallbackTopic,
            });
            break;
          case 'curiosity':
            goal = this.apeService.generateGoalFromCuriosity({
              ...body,
              curiosityTheme: body.curiosityTheme || fallbackTopic,
              epistemicGap:
                body.epistemicGap ||
                body.description ||
                `Investigate open questions around ${fallbackTopic}`,
            });
            break;
          case 'unresolved_question':
            goal = this.apeService.generateGoalFromUnresolvedQuestion(body);
            break;
          case 'self_improvement':
            goal = this.apeService.generateGoalFromSelfImprovement({
              ...body,
              capabilityArea: body.capabilityArea || fallbackTopic,
              observedGap:
                body.observedGap ||
                body.description ||
                'Strengthen autonomous reasoning and memory precision',
            });
            break;
          case 'project':
            goal = this.apeService.generateGoalFromProject(body);
            break;
          case 'opportunity':
            goal = this.apeService.recognizeOpportunity(body);
            break;
          case 'ambition':
            goal = this.apeService.generateLongTermAmbition(body);
            break;
          default:
            throw new Error(`Unsupported goal origin type: ${inferredOrigin}`);
        }
        this.sendJson(res, 201, { success: true, goal });
        return;
      }

      if (url.pathname === '/api/ape/goals/synthesize' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const goals = this.apeService.synthesizeAutonomousGoalsFromState(body);
        this.sendJson(res, 200, { success: true, goals });
        return;
      }

      if (url.pathname === '/api/ape/goals/prioritize' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const goal = this.apeService.prioritizeSelfGeneratedGoal(
          body.goalId,
          body.priority,
          body.reason,
        );
        this.sendJson(res, 200, { success: true, goal });
        return;
      }

      if (url.pathname === '/api/ape/goals/modify' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const goal = this.apeService.modifySelfGeneratedGoal(body.goalId, body.updates);
        this.sendJson(res, 200, { success: true, goal });
        return;
      }

      if (url.pathname === '/api/ape/goals/abandon' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const goal = this.apeService.abandonSelfGeneratedGoal(body.goalId, body.reason);
        this.sendJson(res, 200, { success: true, goal });
        return;
      }

      if (url.pathname === '/api/ape/goals/complete' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const goal = this.apeService.completeSelfGeneratedGoal(body.goalId);
        this.sendJson(res, 200, { success: true, goal });
        return;
      }

      if (url.pathname === '/api/ape/goals' && method === 'GET') {
        const status = url.searchParams.get('status') as any;
        const origin = url.searchParams.get('origin') as any;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 100;
        const goals = this.apeService.selfGeneratedGoalEngine.listGoals({ status, origin, limit });
        this.sendJson(res, 200, goals);
        return;
      }

      if (url.pathname === '/api/ape/goals/triggers' && method === 'GET') {
        const goalId = url.searchParams.get('goalId') || undefined;
        const triggers = this.apeService.selfGeneratedGoalEngine.listTriggers(goalId);
        this.sendJson(res, 200, triggers);
        return;
      }

      // ==========================================
      // Planning and Long-Term Intention Routes
      // ==========================================
      if (url.pathname === '/api/ape/planning/decompose' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const plan = this.apeService.decomposeGoalIntoPlan(body);
        this.sendJson(res, 201, { success: true, plan });
        return;
      }

      if (url.pathname === '/api/ape/planning/custom' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const plan = this.apeService.createCustomPlan(body);
        this.sendJson(res, 201, { success: true, plan });
        return;
      }

      if (url.pathname === '/api/ape/planning/start-stage' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const plan = this.apeService.startPlanStage(body.planId, body.stageId);
        this.sendJson(res, 200, { success: true, plan });
        return;
      }

      if (url.pathname === '/api/ape/planning/advance-stage' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const plan = this.apeService.advancePlanStageProgress(
          body.planId,
          body.stageId,
          body.progress,
          body.checkpoint,
        );
        this.sendJson(res, 200, { success: true, plan });
        return;
      }

      if (url.pathname === '/api/ape/planning/complete-stage' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const plan = this.apeService.completePlanStage(body.planId, body.stageId);
        this.sendJson(res, 200, { success: true, plan });
        return;
      }

      if (url.pathname === '/api/ape/planning/interrupt' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const plan = this.apeService.handlePlanInterruption(
          body.planId,
          body.stageId,
          body.reason,
          body.context,
        );
        this.sendJson(res, 200, { success: true, plan });
        return;
      }

      if (url.pathname === '/api/ape/planning/recover' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const plan = this.apeService.recoverUnfinishedPlan(body.planId);
        this.sendJson(res, 200, { success: true, plan });
        return;
      }

      if (url.pathname === '/api/ape/planning/revise' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const plan = this.apeService.revisePlan(body.planId, body.updates);
        this.sendJson(res, 200, { success: true, plan });
        return;
      }

      if (url.pathname === '/api/ape/planning/commitments' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const commitment = this.apeService.registerCommitment(body);
        this.sendJson(res, 201, { success: true, commitment });
        return;
      }

      if (url.pathname === '/api/ape/planning/commitments/fulfill' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const commitment = this.apeService.fulfillLongTermCommitment(
          body.commitmentId,
          body.evidence,
        );
        this.sendJson(res, 200, { success: true, commitment });
        return;
      }

      if (url.pathname === '/api/ape/planning/plans' && method === 'GET') {
        const status = url.searchParams.get('status') as any;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 100;
        const plans = this.apeService.planningEngine.listPlans({ status, limit });
        this.sendJson(res, 200, plans);
        return;
      }

      if (url.pathname === '/api/ape/planning/commitments' && method === 'GET') {
        const stakeholder = url.searchParams.get('stakeholder') || undefined;
        const status = url.searchParams.get('status') as any;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 100;
        const commitments = this.apeService.planningEngine.listCommitments({
          stakeholder,
          status,
          limit,
        });
        this.sendJson(res, 200, commitments);
        return;
      }

      // ==========================================
      // Deliberation and Internal Conflict Routes
      // ==========================================
      if (url.pathname === '/api/ape/deliberation/conflicts' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const conflict = this.apeService.createInternalConflict(body);
        this.sendJson(res, 201, { success: true, conflict });
        return;
      }

      if (url.pathname === '/api/ape/deliberation/resolve' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.deliberateAndResolveConflict(
          body.conflictId,
          body.motivationalState,
        );
        this.sendJson(res, 200, { success: true, ...result });
        return;
      }

      if (url.pathname === '/api/ape/deliberation/reassess' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const conflict = this.apeService.recordPostDecisionReassessment(
          body.conflictId,
          body.reassessment,
        );
        this.sendJson(res, 200, { success: true, conflict });
        return;
      }

      if (url.pathname === '/api/ape/deliberation/conflicts' && method === 'GET') {
        const status = url.searchParams.get('status') as any;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 100;
        const conflicts = this.apeService.deliberationEngine.listConflicts({ status, limit });
        this.sendJson(res, 200, conflicts);
        return;
      }

      // ==========================================
      // Autonomous Agency Routes
      // ==========================================
      if (url.pathname === '/api/ape/autonomous-agency/initiate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = this.apeService.initiateAutonomousActivity(body);
        this.sendJson(res, 201, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/autonomous-agency/research' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = await this.apeService.executeAutonomousResearch(body);
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/autonomous-agency/file-op' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = await this.apeService.executeAutonomousFileOperation(body);
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/autonomous-agency/app-interaction' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = await this.apeService.executeAutonomousAppInteraction(body);
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/autonomous-agency/browser' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = await this.apeService.executeAutonomousBrowserInteraction(body);
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/autonomous-agency/verify' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = this.apeService.verifyAutonomousActivity(
          body.activityId,
          body.criteria,
          body.observedEvidence,
        );
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/autonomous-agency/interrupt' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = this.apeService.handleAutonomousActivityInterruption(
          body.activityId,
          body.reason,
        );
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/autonomous-agency/recover' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = await this.apeService.recoverFailedAutonomousActivity(
          body.activityId,
          body.recoveryStrategy,
        );
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/autonomous-agency/proactive-message' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = this.apeService.dispatchProactiveCommunication(
          body.activityId,
          body.messageText,
          body.rationale,
          body.channel,
        );
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/autonomous-agency/run-goal-cycle' && method === 'POST') {
        const body = ((await this.readJsonBody(req)) || {}) as any;
        let targetGoal = body.goal;
        if (!targetGoal || !targetGoal.title) {
          const activeSelfGoals = this.apeService.selfGeneratedGoalEngine
            .listGoals({ status: 'active' })
            .sort((a, b) => b.priority - a.priority);
          if (activeSelfGoals.length > 0) {
            const top = activeSelfGoals[0]!;
            targetGoal = { id: top.id, title: top.title, description: top.description };
          } else {
            const generated = this.apeService.generateGoalFromCuriosity({
              curiosityTheme: 'Self-directed knowledge & system synthesis',
              epistemicGap: 'Evaluate unresolved context and consolidate active knowledge',
              initialPriority: 0.72,
            });
            targetGoal = {
              id: generated.id,
              title: generated.title,
              description: generated.description,
            };
          }
        }
        const cycleResult = await this.apeService.runAutonomousGoalCycle(targetGoal);
        this.sendJson(res, 200, { success: true, goal: targetGoal, ...cycleResult });
        return;
      }

      if (url.pathname === '/api/ape/autonomous-agency/activities' && method === 'GET') {
        const status = url.searchParams.get('status') as any;
        const type = url.searchParams.get('type') as any;
        const goalId = url.searchParams.get('goalId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 100;
        const activities = this.apeService.autonomousAgencyEngine.listActivities({
          status,
          type,
          goalId,
          limit,
        });
        this.sendJson(res, 200, activities);
        return;
      }

      // ==========================================
      // Emotional Appraisal Routes
      // ==========================================
      if (url.pathname === '/api/ape/appraisal/evaluate-frame' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const appraisal = this.apeService.evaluateContextualInterpretation(body.event, body.frame);
        this.sendJson(res, 200, { success: true, appraisal });
        return;
      }

      if (url.pathname === '/api/ape/appraisal/compare-frames' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const comparison = this.apeService.compareEventInterpretations(body.event, body.frames);
        this.sendJson(res, 200, { success: true, comparison });
        return;
      }

      if (url.pathname === '/api/ape/appraisal/comparisons' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const comparisons = this.apeService.contextualAppraisalService.listComparisons(limit);
        this.sendJson(res, 200, comparisons);
        return;
      }

      // ==========================================
      // Emotional Repertoire Routes
      // ==========================================
      if (url.pathname === '/api/ape/repertoire/state' && method === 'GET') {
        const state = this.apeService.getEmotionalRepertoireState();
        this.sendJson(res, 200, { success: true, state });
        return;
      }

      if (url.pathname === '/api/ape/repertoire/trigger' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const state = this.apeService.triggerRepertoireEmotion(
          body.emotionKey,
          body.intensity,
          body.triggerType || 'interaction',
          body.reason,
          body.appraisalContext,
        );
        this.sendJson(res, 200, { success: true, state });
        return;
      }

      if (url.pathname === '/api/ape/repertoire/blend' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const blend = this.apeService.blendRepertoireEmotions(
          body.primaryEmotion,
          body.primaryIntensity,
          body.secondaryEmotion,
          body.secondaryIntensity,
          body.context,
        );
        this.sendJson(res, 200, { success: true, blend });
        return;
      }

      if (url.pathname === '/api/ape/repertoire/decay' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const state = this.apeService.applyRepertoireDecay(body.elapsedMs || 60000);
        this.sendJson(res, 200, { success: true, state });
        return;
      }

      if (url.pathname === '/api/ape/repertoire/cognitive-impact' && method === 'GET') {
        const cognitiveImpact = this.apeService.getRepertoireCognitiveImpact();
        this.sendJson(res, 200, { success: true, cognitiveImpact });
        return;
      }

      if (url.pathname === '/api/ape/repertoire/transitions' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const transitions = this.apeService.getRepertoireTransitions(limit);
        this.sendJson(res, 200, transitions);
        return;
      }

      if (url.pathname === '/api/ape/repertoire/blends' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const blends = this.apeService.getRepertoireBlends(limit);
        this.sendJson(res, 200, blends);
        return;
      }

      if (url.pathname === '/api/ape/repertoire/tendencies' && method === 'GET') {
        const tendencies = this.apeService.getIndividualEmotionalTendencies();
        this.sendJson(res, 200, { success: true, tendencies });
        return;
      }

      if (url.pathname === '/api/ape/repertoire/tendencies' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const tendencies = this.apeService.updateIndividualEmotionalTendencies(body);
        this.sendJson(res, 200, { success: true, tendencies });
        return;
      }

      // ==========================================
      // Emotional Regulation & Resilience Routes
      // ==========================================
      if (url.pathname === '/api/ape/regulation/escalation-risk' && method === 'GET') {
        const escalationRisk = this.apeService.assessEmotionalEscalationRisk();
        this.sendJson(res, 200, { success: true, escalationRisk });
        return;
      }

      if (url.pathname === '/api/ape/regulation/register-setback' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const setback = this.apeService.registerSetback(
          body.category,
          body.description,
          body.emotion,
          body.rawIntensity,
          body.controllability,
        );
        this.sendJson(res, 200, { success: true, setback });
        return;
      }

      if (url.pathname === '/api/ape/regulation/regulate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const attempt = this.apeService.regulateSetback(
          body.setbackId,
          body.strategy,
          body.reappraisalNarrative,
        );
        this.sendJson(res, 200, { success: true, attempt });
        return;
      }

      if (url.pathname === '/api/ape/regulation/reappraise' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const attempt = this.apeService.reappraiseSetback(body.setbackId, body.reframingRationale);
        this.sendJson(res, 200, { success: true, attempt });
        return;
      }

      if (url.pathname === '/api/ape/regulation/conflict-recovery' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const attempt = this.apeService.recoverFromRelationalConflict(
          body.setbackId,
          body.partnerFeedback,
          body.dissonanceIntensity,
        );
        this.sendJson(res, 200, { success: true, attempt });
        return;
      }

      if (url.pathname === '/api/ape/regulation/stability-metrics' && method === 'GET') {
        const metrics = this.apeService.getEmotionalStabilityMetrics();
        this.sendJson(res, 200, { success: true, metrics });
        return;
      }

      if (url.pathname === '/api/ape/regulation/setbacks' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const setbacks = this.apeService.listSetbacks(limit);
        this.sendJson(res, 200, setbacks);
        return;
      }

      if (url.pathname === '/api/ape/regulation/attempts' && method === 'GET') {
        const setbackId = url.searchParams.get('setbackId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const attempts = this.apeService.getRegulationAttempts(setbackId, limit);
        this.sendJson(res, 200, attempts);
        return;
      }

      // ==========================================
      // Needs, Drives and Homeostasis Routes
      // ==========================================
      if (url.pathname === '/api/ape/homeostasis/needs' && method === 'GET') {
        const needs = this.apeService.getPrioritizedNeeds();
        this.sendJson(res, 200, { success: true, needs });
        return;
      }

      if (url.pathname === '/api/ape/homeostasis/evaluate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const needs = this.apeService.evaluateHomeostaticNeeds(body.resourceMetrics);
        this.sendJson(res, 200, { success: true, needs });
        return;
      }

      if (url.pathname === '/api/ape/homeostasis/drives' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 20;
        const drives = this.apeService.getActiveHomeostaticDrives(limit);
        this.sendJson(res, 200, { success: true, drives });
        return;
      }

      if (url.pathname === '/api/ape/homeostasis/predict' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const prediction = this.apeService.predictResourceDepletion(
          body.burnRatePerMinute,
          body.availableCapacity,
          body.bottleneck,
        );
        this.sendJson(res, 200, { success: true, prediction });
        return;
      }

      if (url.pathname === '/api/ape/homeostasis/satisfy' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const resolution = this.apeService.satisfyHomeostaticNeed(
          body.category,
          body.actionTaken,
          body.reliefAmount,
          body.freedBytes,
        );
        this.sendJson(res, 200, { success: true, resolution });
        return;
      }

      if (url.pathname === '/api/ape/homeostasis/resolutions' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const resolutions = this.apeService.listHomeostaticResolutions(limit);
        this.sendJson(res, 200, resolutions);
        return;
      }

      // ==========================================
      // Intrinsic and Extrinsic Motivation Routes
      // ==========================================
      if (url.pathname === '/api/ape/motivation/activities' && method === 'GET') {
        const orientation = url.searchParams.get('orientation') as any;
        const status = url.searchParams.get('status') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const activities = this.apeService.listMotivatedActivities({ orientation, status, limit });
        this.sendJson(res, 200, { success: true, activities });
        return;
      }

      if (url.pathname === '/api/ape/motivation/create-intrinsic' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = this.apeService.createIntrinsicActivity(
          body.title,
          body.description,
          body.competenceDriver,
          body.relatednessDriver,
        );
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/motivation/create-extrinsic' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = this.apeService.createExtrinsicActivity(
          body.title,
          body.description,
          body.source,
        );
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/motivation/internalize' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const record = this.apeService.internalizeExternalGoal(
          body.activityId,
          body.internalizedRationale,
        );
        this.sendJson(res, 200, { success: true, record });
        return;
      }

      if (url.pathname === '/api/ape/motivation/sustain' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = this.apeService.sustainMotivatedActivity(
          body.activityId,
          body.progressIncrement || 0.1,
        );
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/motivation/reassess' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.reassessActivityMotivation(
          body.activityId,
          body.sterilityFactor || 0.0,
        );
        this.sendJson(res, 200, { success: true, result });
        return;
      }

      if (url.pathname === '/api/ape/motivation/internalizations' && method === 'GET') {
        const activityId = url.searchParams.get('activityId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const records = this.apeService.getGoalInternalizations(activityId, limit);
        this.sendJson(res, 200, records);
        return;
      }

      if (url.pathname === '/api/ape/motivation/reassessments' && method === 'GET') {
        const activityId = url.searchParams.get('activityId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const reassessments = this.apeService.getMotivationReassessments(activityId, limit);
        this.sendJson(res, 200, reassessments);
        return;
      }

      // ==========================================
      // Curiosity and Exploration Routes
      // ==========================================
      if (url.pathname === '/api/ape/curiosity/interests' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const interests = this.apeService.listDiscoveredInterests(limit);
        this.sendJson(res, 200, { success: true, interests });
        return;
      }

      if (url.pathname === '/api/ape/curiosity/develop-interest' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const interest = this.apeService.developDiscoveredInterest(
          body.domain,
          body.topic,
          body.discoveredRationale,
          body.initialFindings || [],
        );
        this.sendJson(res, 200, { success: true, interest });
        return;
      }

      if (url.pathname === '/api/ape/curiosity/evolve-interest' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const interest = this.apeService.evolveInterestMaturity(body.interestId, body.newFinding);
        this.sendJson(res, 200, { success: true, interest });
        return;
      }

      if (url.pathname === '/api/ape/curiosity/gaps' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const gaps = this.apeService.listKnowledgeGaps(domain, limit);
        this.sendJson(res, 200, { success: true, gaps });
        return;
      }

      if (url.pathname === '/api/ape/curiosity/identify-gap' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const gap = this.apeService.identifyKnowledgeGap(
          body.domain,
          body.topic,
          body.gapDescription,
          body.epistemicUncertainty ?? 0.75,
        );
        this.sendJson(res, 200, { success: true, gap });
        return;
      }

      if (url.pathname === '/api/ape/curiosity/questions' && method === 'GET') {
        const knowledgeGapId = url.searchParams.get('knowledgeGapId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const questions = this.apeService.listExploratoryQuestions(knowledgeGapId, limit);
        this.sendJson(res, 200, { success: true, questions });
        return;
      }

      if (url.pathname === '/api/ape/curiosity/formulate-question' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const question = this.apeService.formulateExploratoryQuestion(
          body.knowledgeGapId,
          body.question,
          body.hypotheses || [],
        );
        this.sendJson(res, 200, { success: true, question });
        return;
      }

      if (url.pathname === '/api/ape/curiosity/investigations' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const investigations = this.apeService.listInvestigations(domain, limit);
        this.sendJson(res, 200, { success: true, investigations });
        return;
      }

      if (url.pathname === '/api/ape/curiosity/investigate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const investigation = this.apeService.conductIndependentInvestigation(
          body.questionId,
          body.investigationTitle,
          body.stepsExecuted || [],
          body.synthesisSummary,
        );
        this.sendJson(res, 200, { success: true, investigation });
        return;
      }

      if (url.pathname === '/api/ape/curiosity/novelty' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const records = this.apeService.listNoveltyDetections(limit);
        this.sendJson(res, 200, { success: true, records });
        return;
      }

      if (url.pathname === '/api/ape/curiosity/detect-novelty' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const record = this.apeService.detectNovelty(
          body.stimulus,
          body.detectedDomain,
          body.familiarityBaseline ?? 0.25,
        );
        this.sendJson(res, 200, { success: true, record });
        return;
      }

      // ==========================================
      // Reward Learning Routes
      // ==========================================
      if (url.pathname === '/api/ape/reward/strategies' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const strategies = this.apeService.listStrategyPerformances(domain, limit);
        this.sendJson(res, 200, { success: true, strategies });
        return;
      }

      if (url.pathname === '/api/ape/reward/register-strategy' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const strategy = this.apeService.registerStrategy(
          body.strategyId,
          body.strategyName,
          body.domain,
          body.initialEffectiveness ?? 0.5,
        );
        this.sendJson(res, 200, { success: true, strategy });
        return;
      }

      if (url.pathname === '/api/ape/reward/strategy' && method === 'GET') {
        const strategyId = url.searchParams.get('strategyId');
        if (!strategyId) {
          this.sendJson(res, 400, { error: 'strategyId query param required' });
          return;
        }
        const strategy = this.apeService.getStrategyPerformance(strategyId);
        this.sendJson(res, 200, { success: true, strategy });
        return;
      }

      if (url.pathname === '/api/ape/reward/predict' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const prediction = this.apeService.predictReward(
          body.strategyId,
          body.domain,
          body.contextDescription,
          body.predictedUtility,
          body.predictedDimensions,
        );
        this.sendJson(res, 200, { success: true, prediction });
        return;
      }

      if (url.pathname === '/api/ape/reward/predictions' && method === 'GET') {
        const strategyId = url.searchParams.get('strategyId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const predictions = this.apeService.listRewardPredictions(strategyId, limit);
        this.sendJson(res, 200, { success: true, predictions });
        return;
      }

      if (url.pathname === '/api/ape/reward/evaluate' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const evaluation = this.apeService.evaluateOutcome({
          strategyId: body.strategyId,
          predictionId: body.predictionId,
          domain: body.domain,
          contextDescription: body.contextDescription,
          expectedUtility: body.expectedUtility,
          observedUtility: body.observedUtility,
          dimensionScores: body.dimensionScores,
          outcomeDetails: body.outcomeDetails,
        });
        this.sendJson(res, 200, { success: true, evaluation });
        return;
      }

      if (url.pathname === '/api/ape/reward/evaluations' && method === 'GET') {
        const strategyId = url.searchParams.get('strategyId') || undefined;
        const domain = url.searchParams.get('domain') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const evaluations = this.apeService.listOutcomeEvaluations(strategyId, domain, limit);
        this.sendJson(res, 200, { success: true, evaluations });
        return;
      }

      if (url.pathname === '/api/ape/reward/diminishing-alerts' && method === 'GET') {
        const strategyId = url.searchParams.get('strategyId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const alerts = this.apeService.listDiminishingReturnAlerts(strategyId, limit);
        this.sendJson(res, 200, { success: true, alerts });
        return;
      }

      // ==========================================
      // Habits and Routines Routes
      // ==========================================
      if (url.pathname === '/api/ape/habits/list' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const activeOnly = url.searchParams.get('activeOnly') === 'true';
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const habits = this.apeService.listHabits(domain, activeOnly, limit);
        this.sendJson(res, 200, { success: true, habits });
        return;
      }

      if (url.pathname === '/api/ape/habits/get' && method === 'GET') {
        const habitId = url.searchParams.get('habitId');
        if (!habitId) {
          this.sendJson(res, 400, { error: 'habitId query param required' });
          return;
        }
        const habit = this.apeService.getHabit(habitId);
        this.sendJson(res, 200, { success: true, habit });
        return;
      }

      if (url.pathname === '/api/ape/habits/form' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const habit = this.apeService.formHabit({
          name: body.name,
          domain: body.domain,
          description: body.description,
          triggers: body.triggers || [],
          routineSteps: body.routineSteps || [],
          initialUtility: body.initialUtility,
        });
        this.sendJson(res, 200, { success: true, habit });
        return;
      }

      if (url.pathname === '/api/ape/habits/execute' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const log = this.apeService.triggerAndExecuteHabit(
          body.habitId,
          body.triggeredBy,
          body.overrideInterruptionReason,
        );
        this.sendJson(res, 200, { success: true, log });
        return;
      }

      if (url.pathname === '/api/ape/habits/modify' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const habit = this.apeService.evaluateAndModifyHabit(body.habitId, {
          name: body.name,
          description: body.description,
          newRoutineSteps: body.newRoutineSteps,
          newTriggers: body.newTriggers,
          newUtility: body.newUtility,
          isActive: body.isActive,
        });
        this.sendJson(res, 200, { success: true, habit });
        return;
      }

      if (url.pathname === '/api/ape/habits/logs' && method === 'GET') {
        const habitId = url.searchParams.get('habitId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const logs = this.apeService.listHabitExecutionLogs(habitId, limit);
        this.sendJson(res, 200, { success: true, logs });
        return;
      }

      if (url.pathname === '/api/ape/habits/balance' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const balance = this.apeService.assessNoveltyRoutineBalance(
          body.routineActionsCount ?? 0,
          body.novelExploratoryCount ?? 0,
        );
        this.sendJson(res, 200, { success: true, balance });
        return;
      }

      if (url.pathname === '/api/ape/habits/balance' && method === 'GET') {
        const balance = this.apeService.getLatestNoveltyRoutineBalance();
        this.sendJson(res, 200, { success: true, balance });
        return;
      }

      // ==========================================
      // Temperament and Personality Routes
      // ==========================================
      if (url.pathname === '/api/ape/temperament/profile' && method === 'GET') {
        const profile = this.apeService.getTemperamentProfile();
        this.sendJson(res, 200, { success: true, profile });
        return;
      }

      if (url.pathname === '/api/ape/temperament/express' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const expression = this.apeService.expressPersonalityInSituation(
          body.situationType,
          body.contextDescription,
          body.customDeltas,
        );
        this.sendJson(res, 200, { success: true, expression });
        return;
      }

      if (url.pathname === '/api/ape/temperament/expressions' && method === 'GET') {
        const situationType = url.searchParams.get('situationType') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const expressions = this.apeService.listSituationalExpressions(situationType, limit);
        this.sendJson(res, 200, { success: true, expressions });
        return;
      }

      if (url.pathname === '/api/ape/temperament/evolve-trait' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const record = this.apeService.evolveTraitGradually(
          body.traitKey,
          body.delta,
          body.driftReason,
        );
        this.sendJson(res, 200, { success: true, record });
        return;
      }

      if (url.pathname === '/api/ape/temperament/evolution-records' && method === 'GET') {
        const traitKey = url.searchParams.get('traitKey') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const records = this.apeService.listPersonalityEvolutionRecords(traitKey, limit);
        this.sendJson(res, 200, { success: true, records });
        return;
      }

      // ==========================================
      // Values and Moral Cognition Routes
      // ==========================================
      if (url.pathname === '/api/ape/moral/principles' && method === 'GET') {
        const category = url.searchParams.get('category') as any;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const principles = this.apeService.listMoralPrinciples(category, limit);
        this.sendJson(res, 200, { success: true, principles });
        return;
      }

      if (url.pathname === '/api/ape/moral/principle' && method === 'GET') {
        const id = url.searchParams.get('id');
        if (!id) {
          this.sendJson(res, 400, { error: 'id query param required' });
          return;
        }
        const principle = this.apeService.getMoralPrinciple(id);
        this.sendJson(res, 200, { success: true, principle });
        return;
      }

      if (url.pathname === '/api/ape/moral/assess-harm' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const assessment = this.apeService.assessMoralHarm(
          body.scenario,
          body.potentialImpacts || [],
        );
        this.sendJson(res, 200, { success: true, assessment });
        return;
      }

      if (url.pathname === '/api/ape/moral/evaluate-intent' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const evaluation = this.apeService.evaluateIntention(
          body.actorId,
          body.outcomeWasHarmful ?? false,
          body.contextSignals || [],
        );
        this.sendJson(res, 200, { success: true, evaluation });
        return;
      }

      if (url.pathname === '/api/ape/moral/resolve-dilemma' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const resolution = this.apeService.resolveEthicalDilemma({
          scenario: body.scenario,
          competingValues: body.competingValues,
          contextSignals: body.contextSignals,
          proposedOptionA: body.proposedOptionA,
          proposedOptionB: body.proposedOptionB,
        });
        this.sendJson(res, 200, { success: true, resolution });
        return;
      }

      if (url.pathname === '/api/ape/moral/reconsider-principle' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const record = this.apeService.reconsiderMoralPrinciple(
          body.principleId,
          body.deltaWeight,
          body.reflectionSummary,
          body.dilemmaId,
        );
        this.sendJson(res, 200, { success: true, record });
        return;
      }

      if (url.pathname === '/api/ape/moral/resolutions' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const resolutions = this.apeService.listEthicalResolutions(limit);
        this.sendJson(res, 200, { success: true, resolutions });
        return;
      }

      if (url.pathname === '/api/ape/moral/learning-records' && method === 'GET') {
        const principleId = url.searchParams.get('principleId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const records = this.apeService.listMoralLearningRecords(principleId, limit);
        this.sendJson(res, 200, { success: true, records });
        return;
      }

      // ==========================================
      // Self-Evaluation and Self-Efficacy Routes
      // ==========================================
      if (url.pathname === '/api/ape/efficacy/competences' && method === 'GET') {
        const competences = this.apeService.listDomainCompetences();
        this.sendJson(res, 200, { success: true, competences });
        return;
      }

      if (url.pathname === '/api/ape/efficacy/competence' && method === 'GET') {
        const domain = url.searchParams.get('domain');
        if (!domain) {
          this.sendJson(res, 400, { error: 'Query parameter "domain" is required' });
          return;
        }
        const competence = this.apeService.getDomainCompetence(domain);
        if (!competence) {
          this.sendJson(res, 404, { error: `Domain competence not found for: ${domain}` });
          return;
        }
        this.sendJson(res, 200, { success: true, competence });
        return;
      }

      if (url.pathname === '/api/ape/efficacy/record-evidence' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.recordEfficacyEvidence(body);
        this.sendJson(res, 200, { success: true, ...result });
        return;
      }

      if (url.pathname === '/api/ape/efficacy/limitations' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const limitations = this.apeService.listCapabilityLimitations(domain);
        this.sendJson(res, 200, { success: true, limitations });
        return;
      }

      if (url.pathname === '/api/ape/efficacy/limitations' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const limitation = this.apeService.registerCapabilityLimitation(body);
        this.sendJson(res, 201, { success: true, limitation });
        return;
      }

      if (url.pathname === '/api/ape/efficacy/improvement-goals' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const status = url.searchParams.get('status') || undefined;
        const goals = this.apeService.listSelfImprovementGoals(domain, status);
        this.sendJson(res, 200, { success: true, goals });
        return;
      }

      if (url.pathname === '/api/ape/efficacy/improvement-goals' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const goal = this.apeService.createSelfImprovementGoal(body);
        this.sendJson(res, 201, { success: true, goal });
        return;
      }

      if (url.pathname === '/api/ape/efficacy/improvement-goals' && method === 'PATCH') {
        const body = (await this.readJsonBody(req)) as any;
        const goal = this.apeService.updateSelfImprovementProgress(
          body.goalId,
          body.progress,
          body.status,
        );
        this.sendJson(res, 200, { success: true, goal });
        return;
      }

      if (url.pathname === '/api/ape/efficacy/evaluate-self' && method === 'POST') {
        const snapshot = this.apeService.evaluateSelf();
        this.sendJson(res, 200, { success: true, snapshot });
        return;
      }

      if (url.pathname === '/api/ape/efficacy/evidence' && method === 'GET') {
        const domain = url.searchParams.get('domain') || undefined;
        const type = (url.searchParams.get('type') as any) || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const evidence = this.apeService.listEfficacyEvidence(domain, type, limit);
        this.sendJson(res, 200, { success: true, evidence });
        return;
      }

      // ==========================================
      // Long-Term Psychological Development Routes
      // ==========================================
      if (url.pathname === '/api/ape/development-longterm/overview' && method === 'GET') {
        const overview = this.apeService.getDevelopmentOverview();
        this.sendJson(res, 200, { success: true, overview });
        return;
      }

      if (url.pathname === '/api/ape/development-longterm/record-change' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const entry = this.apeService.recordDevelopmentChange(body);
        this.sendJson(res, 201, { success: true, entry });
        return;
      }

      if (url.pathname === '/api/ape/development-longterm/start-epoch' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const epoch = this.apeService.startDevelopmentEpoch(body);
        this.sendJson(res, 201, { success: true, epoch });
        return;
      }

      if (url.pathname === '/api/ape/development-longterm/history' && method === 'GET') {
        const dimension = (url.searchParams.get('dimension') as any) || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const history = this.apeService.listDevelopmentHistory(dimension, limit);
        this.sendJson(res, 200, { success: true, history });
        return;
      }

      if (url.pathname === '/api/ape/development-longterm/epochs' && method === 'GET') {
        const epochs = this.apeService.listDevelopmentEpochs();
        this.sendJson(res, 200, { success: true, epochs });
        return;
      }

      if (url.pathname === '/api/ape/development-longterm/anchors' && method === 'GET') {
        const anchors = this.apeService.listIdentityAnchors();
        this.sendJson(res, 200, { success: true, anchors });
        return;
      }

      // ==========================================
      // Theory of Mind Routes
      // ==========================================
      if (url.pathname === '/api/ape/tom/agents' && method === 'GET') {
        const agents = this.apeService.listAgentMentalModels();
        this.sendJson(res, 200, { success: true, agents });
        return;
      }

      if (url.pathname === '/api/ape/tom/agent' && method === 'GET') {
        const agentId = url.searchParams.get('agentId');
        if (!agentId) {
          this.sendJson(res, 400, { error: 'Query parameter "agentId" is required' });
          return;
        }
        const agent = this.apeService.getAgentMentalModel(agentId);
        if (!agent) {
          this.sendJson(res, 404, { error: `Agent not found: ${agentId}` });
          return;
        }
        this.sendJson(res, 200, { success: true, agent });
        return;
      }

      if (url.pathname === '/api/ape/tom/register-agent' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const agent = this.apeService.registerAgentMentalModel(body);
        this.sendJson(res, 201, { success: true, agent });
        return;
      }

      if (url.pathname === '/api/ape/tom/infer-belief' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const belief = this.apeService.inferBelief(body);
        this.sendJson(res, 201, { success: true, belief });
        return;
      }

      if (url.pathname === '/api/ape/tom/beliefs' && method === 'GET') {
        const agentId = url.searchParams.get('agentId') || undefined;
        const beliefs = this.apeService.listInferredBeliefs(agentId);
        this.sendJson(res, 200, { success: true, beliefs });
        return;
      }

      if (url.pathname === '/api/ape/tom/infer-intention' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const intention = this.apeService.inferIntention(body);
        this.sendJson(res, 201, { success: true, intention });
        return;
      }

      if (url.pathname === '/api/ape/tom/intentions' && method === 'GET') {
        const agentId = url.searchParams.get('agentId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const intentions = this.apeService.listInferredIntentions(agentId, limit);
        this.sendJson(res, 200, { success: true, intentions });
        return;
      }

      if (url.pathname === '/api/ape/tom/predict-social-action' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const prediction = this.apeService.predictSocialAction(body);
        this.sendJson(res, 201, { success: true, prediction });
        return;
      }

      if (url.pathname === '/api/ape/tom/social-predictions' && method === 'GET') {
        const agentId = url.searchParams.get('agentId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const predictions = this.apeService.listSocialPredictions(agentId, limit);
        this.sendJson(res, 200, { success: true, predictions });
        return;
      }

      // ==========================================
      // Empathy and Perspective-Taking Routes
      // ==========================================
      if (url.pathname === '/api/ape/empathy/infer-experience' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const experience = this.apeService.inferExperience(body);
        this.sendJson(res, 201, { success: true, experience });
        return;
      }

      if (url.pathname === '/api/ape/empathy/experiences' && method === 'GET') {
        const targetPersonId = url.searchParams.get('targetPersonId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const experiences = this.apeService.listInferredExperiences(targetPersonId, limit);
        this.sendJson(res, 200, { success: true, experiences });
        return;
      }

      if (url.pathname === '/api/ape/empathy/take-perspective' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const perspective = this.apeService.takePerspective(body);
        this.sendJson(res, 201, { success: true, perspective });
        return;
      }

      if (url.pathname === '/api/ape/empathy/perspective' && method === 'GET') {
        const targetPersonId = url.searchParams.get('targetPersonId');
        if (!targetPersonId) {
          this.sendJson(res, 400, { error: 'Query parameter "targetPersonId" is required' });
          return;
        }
        const perspective = this.apeService.getPerspectiveModel(targetPersonId);
        if (!perspective) {
          this.sendJson(res, 404, { error: `Perspective model not found for: ${targetPersonId}` });
          return;
        }
        this.sendJson(res, 200, { success: true, perspective });
        return;
      }

      if (url.pathname === '/api/ape/empathy/perspectives' && method === 'GET') {
        const perspectives = this.apeService.listPerspectiveModels();
        this.sendJson(res, 200, { success: true, perspectives });
        return;
      }

      if (url.pathname === '/api/ape/empathy/synthesize-response' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const response = this.apeService.synthesizeEmpatheticResponse(body);
        this.sendJson(res, 201, { success: true, response });
        return;
      }

      if (url.pathname === '/api/ape/empathy/responses' && method === 'GET') {
        const targetPersonId = url.searchParams.get('targetPersonId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const responses = this.apeService.listEmpatheticResponses(targetPersonId, limit);
        this.sendJson(res, 200, { success: true, responses });
        return;
      }

      if (url.pathname === '/api/ape/empathy/revise-perspective' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.revisePerspective(body);
        this.sendJson(res, 200, { success: true, ...result });
        return;
      }

      if (url.pathname === '/api/ape/empathy/revisions' && method === 'GET') {
        const perspectiveId = url.searchParams.get('perspectiveId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const revisions = this.apeService.listPerspectiveRevisions(perspectiveId, limit);
        this.sendJson(res, 200, { success: true, revisions });
        return;
      }

      // ==========================================
      // Social Emotions Routes
      // ==========================================
      if (url.pathname === '/api/ape/social-emotions/process-interaction' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.processSocialInteraction(body);
        this.sendJson(res, 201, { success: true, ...result });
        return;
      }

      if (url.pathname === '/api/ape/social-emotions/snapshot' && method === 'GET') {
        const targetPersonId = url.searchParams.get('targetPersonId');
        if (!targetPersonId) {
          this.sendJson(res, 400, { error: 'Query parameter "targetPersonId" is required' });
          return;
        }
        const snapshot = this.apeService.getSocialEmotionsSnapshot(targetPersonId);
        this.sendJson(res, 200, { success: true, snapshot });
        return;
      }

      if (url.pathname === '/api/ape/social-emotions/states' && method === 'GET') {
        const targetPersonId = url.searchParams.get('targetPersonId') || undefined;
        const emotions = this.apeService.listSocialEmotionStates(targetPersonId);
        this.sendJson(res, 200, { success: true, emotions });
        return;
      }

      if (url.pathname === '/api/ape/social-emotions/state' && method === 'GET') {
        const targetPersonId = url.searchParams.get('targetPersonId');
        const emotion = url.searchParams.get('emotion') as any;
        if (!targetPersonId || !emotion) {
          this.sendJson(res, 400, {
            error: 'Query parameters "targetPersonId" and "emotion" are required',
          });
          return;
        }
        const state = this.apeService.getSocialEmotionState(targetPersonId, emotion);
        if (!state) {
          this.sendJson(res, 404, {
            error: `Social emotion state not found for: ${targetPersonId}/${emotion}`,
          });
          return;
        }
        this.sendJson(res, 200, { success: true, state });
        return;
      }

      if (url.pathname === '/api/ape/social-emotions/appraisals' && method === 'GET') {
        const targetPersonId = url.searchParams.get('targetPersonId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const appraisals = this.apeService.listSocialAppraisals(targetPersonId, limit);
        this.sendJson(res, 200, { success: true, appraisals });
        return;
      }

      // ==========================================
      // Social Communication & Pragmatics Routes
      // ==========================================
      if (url.pathname === '/api/ape/pragmatics/analyze' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.utterance || !body.speakerId) {
          this.sendJson(res, 400, { error: 'utterance and speakerId are required' });
          return;
        }
        const analysis = await this.apeService.analyzePragmatics(
          body.utterance,
          body.speakerId,
          body.context,
        );
        this.sendJson(res, 200, { success: true, analysis });
        return;
      }

      if (url.pathname === '/api/ape/pragmatics/turn-taking' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.sessionId || !body.speakerId || body.inputLatencyMs === undefined) {
          this.sendJson(res, 400, {
            error: 'sessionId, speakerId, and inputLatencyMs are required',
          });
          return;
        }
        const turn = await this.apeService.evaluateTurnTaking(
          body.sessionId,
          body.speakerId,
          body.inputLatencyMs,
          body.isInterruption,
        );
        this.sendJson(res, 200, { success: true, turn });
        return;
      }

      if (url.pathname === '/api/ape/pragmatics/audience-adaptation' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.targetAudienceId || !body.socialDistance) {
          this.sendJson(res, 400, { error: 'targetAudienceId and socialDistance are required' });
          return;
        }
        const profile = await this.apeService.adaptToAudience(
          body.targetAudienceId,
          body.socialDistance,
        );
        this.sendJson(res, 200, { success: true, profile });
        return;
      }

      if (url.pathname === '/api/ape/pragmatics/context' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.sessionId || !body.topic || !body.discourseGoal) {
          this.sendJson(res, 400, { error: 'sessionId, topic, and discourseGoal are required' });
          return;
        }
        const context = await this.apeService.updateConversationalContext(
          body.sessionId,
          body.topic,
          body.commonGroundUpdates || [],
          body.discourseGoal,
          body.formalityLevel,
        );
        this.sendJson(res, 200, { success: true, context });
        return;
      }

      if (url.pathname === '/api/ape/pragmatics/context' && method === 'GET') {
        const sessionId = url.searchParams.get('sessionId');
        if (!sessionId) {
          this.sendJson(res, 400, { error: 'sessionId is required' });
          return;
        }
        const context = this.apeService.getConversationalContext(sessionId);
        if (!context) {
          this.sendJson(res, 404, {
            error: `Conversational context not found for session: ${sessionId}`,
          });
          return;
        }
        this.sendJson(res, 200, { success: true, context });
        return;
      }

      if (url.pathname === '/api/ape/pragmatics/appropriateness' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.utterance || !body.context || !body.audienceProfile) {
          this.sendJson(res, 400, {
            error: 'utterance, context, and audienceProfile are required',
          });
          return;
        }
        const evaluation = this.apeService.evaluateContextualAppropriateness(
          body.utterance,
          body.context,
          body.audienceProfile,
        );
        this.sendJson(res, 200, { success: true, evaluation });
        return;
      }

      // ==========================================
      // Relationships & Attachment Routes
      // ==========================================
      if (url.pathname === '/api/ape/relationships/bond' && method === 'GET') {
        const personId = url.searchParams.get('personId') || 'proof';
        const bond = await this.apeService.getAttachmentBond(personId);
        this.sendJson(res, 200, { success: true, bond });
        return;
      }

      if (url.pathname === '/api/ape/relationships/shared-event' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.personId || !body.title || !body.eventType) {
          this.sendJson(res, 400, { error: 'personId, title, and eventType are required' });
          return;
        }
        const result = await this.apeService.recordSharedHistoryEvent(body.personId, body);
        this.sendJson(res, 200, { success: true, ...result });
        return;
      }

      if (url.pathname === '/api/ape/relationships/shared-events' && method === 'GET') {
        const personId = url.searchParams.get('personId');
        if (!personId) {
          this.sendJson(res, 400, { error: 'personId is required' });
          return;
        }
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const events = this.apeService.listSharedHistoryEvents(personId, limit);
        this.sendJson(res, 200, { success: true, events });
        return;
      }

      if (url.pathname === '/api/ape/relationships/conflict' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.personId || !body.triggerReason || !body.disagreementSummary) {
          this.sendJson(res, 400, {
            error: 'personId, triggerReason, and disagreementSummary are required',
          });
          return;
        }
        const conflict = await this.apeService.recognizeRelationalConflict(body);
        this.sendJson(res, 200, { success: true, conflict });
        return;
      }

      if (url.pathname === '/api/ape/relationships/apology' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.conflictId || !body.initiator || !body.acknowledgment) {
          this.sendJson(res, 400, {
            error: 'conflictId, initiator, and acknowledgment are required',
          });
          return;
        }
        const result = await this.apeService.submitApologyAndRepair(body);
        this.sendJson(res, 200, { success: true, ...result });
        return;
      }

      if (url.pathname === '/api/ape/relationships/boundary' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.personId || !body.category || !body.description) {
          this.sendJson(res, 400, { error: 'personId, category, and description are required' });
          return;
        }
        const boundary = await this.apeService.assertRelationshipBoundary(body.personId, body);
        this.sendJson(res, 200, { success: true, boundary });
        return;
      }

      if (url.pathname === '/api/ape/relationships/separation-continuity' && method === 'GET') {
        const personId = url.searchParams.get('personId') || 'proof';
        const elapsedHours = url.searchParams.get('elapsedHours')
          ? parseFloat(url.searchParams.get('elapsedHours')!)
          : 24;
        const result = await this.apeService.evaluateSeparationContinuity(personId, elapsedHours);
        this.sendJson(res, 200, { success: true, ...result });
        return;
      }

      // ==========================================
      // Social Learning & Culture Routes
      // ==========================================
      if (url.pathname === '/api/ape/culture/observe' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (
          !body.observedActorId ||
          !body.observedBehavior ||
          !body.context ||
          !body.observedOutcome
        ) {
          this.sendJson(res, 400, {
            error: 'observedActorId, observedBehavior, context, and observedOutcome are required',
          });
          return;
        }
        const record = await this.apeService.observeSocialBehavior(body);
        this.sendJson(res, 200, { success: true, record });
        return;
      }

      if (url.pathname === '/api/ape/culture/evaluate-norm' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.normName || !body.culturalContext || !body.description) {
          this.sendJson(res, 400, {
            error: 'normName, culturalContext, and description are required',
          });
          return;
        }
        const norm = await this.apeService.evaluateSocialNorm(body);
        this.sendJson(res, 200, { success: true, norm });
        return;
      }

      if (url.pathname === '/api/ape/culture/norms' && method === 'GET') {
        const culturalContext = url.searchParams.get('culturalContext') || undefined;
        const norms = this.apeService.listSocialNorms(culturalContext);
        this.sendJson(res, 200, { success: true, norms });
        return;
      }

      if (url.pathname === '/api/ape/culture/coordinate-activity' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.activityName || !body.participants || !body.activityType) {
          this.sendJson(res, 400, {
            error: 'activityName, participants, and activityType are required',
          });
          return;
        }
        const activity = await this.apeService.coordinateSocialActivity(body);
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/culture/resolve-dilemma' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.socialConventionId || !body.socialExpectation) {
          this.sendJson(res, 400, {
            error: 'socialConventionId and socialExpectation are required',
          });
          return;
        }
        const dilemma = await this.apeService.resolvePersonalVsSocialDilemma(body);
        this.sendJson(res, 200, { success: true, dilemma });
        return;
      }

      if (url.pathname === '/api/ape/culture/observations' && method === 'GET') {
        const actorId = url.searchParams.get('actorId') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const observations = this.apeService.listObservationalLearningRecords(actorId, limit);
        this.sendJson(res, 200, { success: true, observations });
        return;
      }

      // ==========================================
      // Stable Expressive Identity Routes
      // ==========================================
      if (url.pathname === '/api/ape/expressive-identity/profile' && method === 'GET') {
        const profile = await this.apeService.getExpressiveVoiceProfile();
        this.sendJson(res, 200, { success: true, profile });
        return;
      }

      if (url.pathname === '/api/ape/expressive-identity/registers' && method === 'GET') {
        const registers = this.apeService.expressiveIdentityEngine.getAvailableRegisters();
        this.sendJson(res, 200, { success: true, registers });
        return;
      }

      if (url.pathname === '/api/ape/expressive-identity/evaluate-draft' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.draft) {
          this.sendJson(res, 400, { error: 'draft is required' });
          return;
        }
        const evaluation = await this.apeService.evaluateDraftVoice(body.draft, {
          recentUtterances: body.recentUtterances,
        });
        this.sendJson(res, 200, { success: true, evaluation });
        return;
      }

      if (url.pathname === '/api/ape/expressive-identity/model-guidance' && method === 'GET') {
        const modelFamily = url.searchParams.get('modelFamily') || 'qwen';
        const guidance = await this.apeService.generatePromptGuidanceForModel(modelFamily);
        this.sendJson(res, 200, { success: true, guidance });
        return;
      }

      if (url.pathname === '/api/ape/expressive-identity/story-fragment' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.theme) {
          this.sendJson(res, 400, { error: 'theme is required' });
          return;
        }
        const fragment = await this.apeService.composeStoryFragment(
          body.theme,
          body.emotionalColoring,
        );
        this.sendJson(res, 200, { success: true, fragment });
        return;
      }

      if (
        url.pathname === '/api/ape/expressive-identity/natural-disagreement' &&
        method === 'POST'
      ) {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.partnerClaim || !body.arleCounterthesis || !body.contextTopic) {
          this.sendJson(res, 400, {
            error: 'partnerClaim, arleCounterthesis, and contextTopic are required',
          });
          return;
        }
        const guidance = this.apeService.formulateNaturalDisagreement(
          body.partnerClaim,
          body.arleCounterthesis,
          body.contextTopic,
        );
        this.sendJson(res, 200, { success: true, ...guidance });
        return;
      }

      // ==========================================
      // Creativity & Innovation Routes
      // ==========================================
      if (url.pathname === '/api/ape/creativity/generate-idea' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.domain) {
          this.sendJson(res, 400, { error: 'domain is required' });
          return;
        }
        const idea = await this.apeService.generateCreativeIdea(body);
        this.sendJson(res, 200, { success: true, idea });
        return;
      }

      if (url.pathname === '/api/ape/creativity/ideas' && method === 'GET') {
        const domain = (url.searchParams.get('domain') as any) || undefined;
        const status = url.searchParams.get('status') || undefined;
        const ideas = this.apeService.listCreativeIdeas(domain, status);
        this.sendJson(res, 200, { success: true, ideas });
        return;
      }

      if (url.pathname === '/api/ape/creativity/create-project' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.title || !body.domain || !body.objective || !body.initialContent) {
          this.sendJson(res, 400, {
            error: 'title, domain, objective, and initialContent are required',
          });
          return;
        }
        const project = await this.apeService.createCreativeProject(body);
        this.sendJson(res, 200, { success: true, project });
        return;
      }

      if (url.pathname === '/api/ape/creativity/refine-artifact' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.projectId || !body.revisionNotes) {
          this.sendJson(res, 400, { error: 'projectId and revisionNotes are required' });
          return;
        }
        const result = await this.apeService.refineCreativeArtifact(
          body.projectId,
          body.revisionNotes,
          body.refinedContent,
        );
        this.sendJson(res, 200, { success: true, ...result });
        return;
      }

      if (url.pathname === '/api/ape/creativity/evaluate-artifact' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.content || !body.domain) {
          this.sendJson(res, 400, { error: 'content and domain are required' });
          return;
        }
        const evaluation = this.apeService.evaluateCreativeArtifactQuality(
          body.content,
          body.domain,
        );
        this.sendJson(res, 200, { success: true, evaluation });
        return;
      }

      if (url.pathname === '/api/ape/creativity/deepen-interest' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.domain || !body.topic || !body.observation) {
          this.sendJson(res, 400, { error: 'domain, topic, and observation are required' });
          return;
        }
        const interest = await this.apeService.deepenCreativeInterest(
          body.domain,
          body.topic,
          body.observation,
        );
        this.sendJson(res, 200, { success: true, interest });
        return;
      }

      if (url.pathname === '/api/ape/creativity/interests' && method === 'GET') {
        const domain = (url.searchParams.get('domain') as any) || undefined;
        const interests = this.apeService.listCreativeInterests(domain);
        this.sendJson(res, 200, { success: true, interests });
        return;
      }

      // ==========================================
      // Play, Humour & Aesthetic Preferences Routes
      // ==========================================
      if (url.pathname === '/api/ape/recreation/activity' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = await this.apeService.initiateRecreationalActivity(body);
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/recreation/activities' && method === 'GET') {
        const category = (url.searchParams.get('category') as any) || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const activities = this.apeService.listRecreationalActivities(category, limit);
        this.sendJson(res, 200, { success: true, activities });
        return;
      }

      if (url.pathname === '/api/ape/recreation/preference' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (
          !body.category ||
          !body.itemOrStyleName ||
          body.affinityScore === undefined ||
          !body.aestheticCritique
        ) {
          this.sendJson(res, 400, {
            error: 'category, itemOrStyleName, affinityScore, and aestheticCritique are required',
          });
          return;
        }
        const preference = await this.apeService.registerAestheticPreference(body);
        this.sendJson(res, 200, { success: true, preference });
        return;
      }

      if (url.pathname === '/api/ape/recreation/preferences' && method === 'GET') {
        const category = (url.searchParams.get('category') as any) || undefined;
        const preferences = this.apeService.listAestheticPreferences(category);
        this.sendJson(res, 200, { success: true, preferences });
        return;
      }

      if (url.pathname === '/api/ape/recreation/intellectual-play' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.playType || !body.challenge) {
          this.sendJson(res, 400, { error: 'playType and challenge are required' });
          return;
        }
        const session = await this.apeService.conductIntellectualPlay(body);
        this.sendJson(res, 200, { success: true, session });
        return;
      }

      if (url.pathname === '/api/ape/recreation/humor' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.theme || !body.witDimension || !body.sampleJokeOrBanter) {
          this.sendJson(res, 400, {
            error: 'theme, witDimension, and sampleJokeOrBanter are required',
          });
          return;
        }
        const record = await this.apeService.developHumorObservation(body);
        this.sendJson(res, 200, { success: true, record });
        return;
      }

      if (url.pathname === '/api/ape/recreation/evaluate-work' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.category || !body.title) {
          this.sendJson(res, 400, { error: 'category and title are required' });
          return;
        }
        const evaluation = this.apeService.evaluateAestheticWork(
          body.category,
          body.title,
          body.attributes || {},
        );
        this.sendJson(res, 200, { success: true, evaluation });
        return;
      }

      // ==========================================
      // Offline Cognitive Activity & Consolidation Routes
      // ==========================================
      if (url.pathname === '/api/ape/offline/activity' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const activity = this.apeService.scheduleOfflineActivity(body);
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/offline/activity/execute' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.id) {
          this.sendJson(res, 400, { error: 'Activity id is required' });
          return;
        }
        const activity = this.apeService.executeOfflineActivity(body.id, {
          insights: body.insights,
          artifacts: body.artifacts,
        });
        this.sendJson(res, 200, { success: true, activity });
        return;
      }

      if (url.pathname === '/api/ape/offline/activities' && method === 'GET') {
        const activityType = (url.searchParams.get('activityType') as any) || undefined;
        const status = url.searchParams.get('status') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const activities = this.apeService.listOfflineActivities({ activityType, status, limit });
        this.sendJson(res, 200, { success: true, activities });
        return;
      }

      if (url.pathname === '/api/ape/offline/consolidation' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const run = this.apeService.runOfflineConsolidation(body);
        this.sendJson(res, 200, { success: true, run });
        return;
      }

      if (url.pathname === '/api/ape/offline/consolidations' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const runs = this.apeService.listOfflineConsolidationRuns(limit);
        this.sendJson(res, 200, { success: true, runs });
        return;
      }

      if (url.pathname === '/api/ape/offline/unfinished-work/scan' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const items = this.apeService.scanOfflineUnfinishedWork(body?.candidates);
        this.sendJson(res, 200, { success: true, items });
        return;
      }

      if (url.pathname === '/api/ape/offline/unfinished-work' && method === 'GET') {
        const status = url.searchParams.get('status') || undefined;
        const items = this.apeService.listOfflineUnfinishedWork(status);
        this.sendJson(res, 200, { success: true, items });
        return;
      }

      if (url.pathname === '/api/ape/offline/proposals' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.topic || !body.message || !body.reasoning) {
          this.sendJson(res, 400, { error: 'topic, message, and reasoning are required' });
          return;
        }
        const proposal = this.apeService.proposeOfflineProactiveNotification(
          body.topic,
          body.message,
          body.reasoning,
          body.urgency,
          body.immediate,
        );
        this.sendJson(res, 200, { success: true, proposal });
        return;
      }

      if (url.pathname === '/api/ape/offline/proposals' && method === 'GET') {
        const delivered = url.searchParams.has('delivered')
          ? url.searchParams.get('delivered') === 'true'
          : undefined;
        const proposals = this.apeService.listOfflineProactiveProposals(delivered);
        this.sendJson(res, 200, { success: true, proposals });
        return;
      }

      if (url.pathname === '/api/ape/offline/cycle' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const result = this.apeService.runAutonomousOfflineCycle(body);
        this.sendJson(res, 200, { success: true, result });
        return;
      }

      if (url.pathname === '/api/ape/offline/policy' && method === 'GET') {
        const policy = this.apeService.getOfflineSchedulerPolicy();
        this.sendJson(res, 200, { success: true, policy });
        return;
      }

      if (url.pathname === '/api/ape/offline/policy' && (method === 'POST' || method === 'PATCH')) {
        const body = (await this.readJsonBody(req)) as any;
        const policy = this.apeService.updateOfflineSchedulerPolicy(body);
        this.sendJson(res, 200, { success: true, policy });
        return;
      }

      // ==========================================
      // Ethical Boundaries & Security Routes
      // ==========================================
      if (url.pathname === '/api/ape/security/authorize' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.actionCategory || !body.targetResource) {
          this.sendJson(res, 400, { error: 'actionCategory and targetResource are required' });
          return;
        }
        const decision = this.apeService.authorizeSecurityAction(body);
        this.sendJson(res, 200, { success: true, decision });
        return;
      }

      if (url.pathname === '/api/ape/security/prompt-injection/check' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const text = body?.text || '';
        const check = this.apeService.detectSecurityPromptInjection(text);
        this.sendJson(res, 200, { success: true, check });
        return;
      }

      if (url.pathname === '/api/ape/security/emergency-shutdown' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const reason = body?.reason || 'User or system invoked emergency shutdown';
        this.apeService.triggerSecurityEmergencyShutdown(reason);
        this.sendJson(res, 200, { success: true, message: 'Emergency shutdown engaged.', reason });
        return;
      }

      if (url.pathname === '/api/ape/security/emergency-shutdown/reset' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const confirmation = body?.confirmation || '';
        const resetRes = this.apeService.resetSecurityEmergencyShutdown(confirmation);
        if (!resetRes.success) {
          this.sendJson(res, 403, resetRes);
          return;
        }
        this.sendJson(res, 200, resetRes);
        return;
      }

      if (url.pathname === '/api/ape/security/policy' && method === 'GET') {
        const policy = this.apeService.getSecurityPolicy();
        this.sendJson(res, 200, { success: true, policy });
        return;
      }

      if (
        url.pathname === '/api/ape/security/policy' &&
        (method === 'POST' || method === 'PATCH')
      ) {
        const body = (await this.readJsonBody(req)) as any;
        const policy = this.apeService.updateSecurityPolicy(body);
        this.sendJson(res, 200, { success: true, policy });
        return;
      }

      if (url.pathname === '/api/ape/security/decisions' && method === 'GET') {
        const actionCategory = (url.searchParams.get('actionCategory') as any) || undefined;
        const allowed = url.searchParams.has('allowed')
          ? url.searchParams.get('allowed') === 'true'
          : undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const decisions = this.apeService.listSecurityDecisions({ actionCategory, allowed, limit });
        this.sendJson(res, 200, { success: true, decisions });
        return;
      }

      if (url.pathname === '/api/ape/security/audit-logs' && method === 'GET') {
        const eventType = (url.searchParams.get('eventType') as any) || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const logs = this.apeService.listSecurityAuditLogs({ eventType, limit });
        this.sendJson(res, 200, { success: true, logs });
        return;
      }

      // ==========================================
      // Longitudinal Evaluation Routes
      // ==========================================
      if (url.pathname === '/api/ape/evaluation/run' && method === 'POST') {
        const body = (await this.readJsonBody(req).catch(() => ({}))) as any;
        const report = this.apeService.evaluateLongitudinalSystem(body);
        this.sendJson(res, 200, { success: true, report });
        return;
      }

      if (url.pathname === '/api/ape/evaluation/probe' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.probeType || !body.baselineFingerprint || !body.postEventFingerprint) {
          this.sendJson(res, 400, {
            error: 'probeType, baselineFingerprint, and postEventFingerprint are required',
          });
          return;
        }
        const probe = this.apeService.verifyContinuityProbe(
          body.probeType,
          body.baselineFingerprint,
          body.postEventFingerprint,
        );
        this.sendJson(res, 200, { success: true, probe });
        return;
      }

      if (url.pathname === '/api/ape/evaluation/reports' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const reports = this.apeService.listLongitudinalReports(limit);
        this.sendJson(res, 200, { success: true, reports });
        return;
      }

      if (url.pathname === '/api/ape/evaluation/probes' && method === 'GET') {
        const probeType = url.searchParams.get('probeType') || undefined;
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const probes = this.apeService.listContinuityProbes(probeType, limit);
        this.sendJson(res, 200, { success: true, probes });
        return;
      }

      // ==========================================
      // Functional Consciousness & Personhood Routes
      // ==========================================
      if (url.pathname === '/api/ape/consciousness/snapshot' && method === 'GET') {
        const snapshot = this.apeService.getConsciousnessSnapshot();
        this.sendJson(res, 200, { success: true, snapshot });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/homeostasis' && method === 'GET') {
        const homeostasis = this.apeService.getHomeostaticSubstrate();
        this.sendJson(res, 200, { success: true, homeostasis });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/homeostasis/deplete' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const homeostasis = this.apeService.depleteHomeostasis(body);
        this.sendJson(res, 200, { success: true, homeostasis });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/homeostasis/replenish' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const homeostasis = this.apeService.replenishHomeostasis(body);
        this.sendJson(res, 200, { success: true, homeostasis });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/expectation' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.targetContext || !body.expectedOutcome) {
          this.sendJson(res, 400, { error: 'targetContext and expectedOutcome are required' });
          return;
        }
        const expectation = this.apeService.registerConsciousExpectation(body);
        this.sendJson(res, 200, { success: true, expectation });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/expectation/resolve' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.expectationId || !body.actualOutcome || body.predictionError === undefined) {
          this.sendJson(res, 400, {
            error: 'expectationId, actualOutcome, and predictionError are required',
          });
          return;
        }
        const expectation = this.apeService.resolveConsciousExpectation(body);
        this.sendJson(res, 200, { success: true, expectation });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/expectations' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const expectations = this.apeService.listConsciousExpectations(limit);
        this.sendJson(res, 200, { success: true, expectations });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/dream-cycle' && method === 'POST') {
        const body = (await this.readJsonBody(req).catch(() => ({}))) as any;
        const cycleType = body?.cycleType || 'rem_dream_replay';
        const dream = this.apeService.runSleepDreamCycle(cycleType, body?.candidateMemories);
        this.sendJson(res, 200, { success: true, dream });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/dream-cycles' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const dreams = this.apeService.listSleepDreamCycles(limit);
        this.sendJson(res, 200, { success: true, dreams });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/thought' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.stimulus) {
          this.sendJson(res, 400, { error: 'stimulus is required' });
          return;
        }
        const thought = this.apeService.formulateDualProcessThought(body.stimulus, body.valence);
        this.sendJson(res, 200, { success: true, thought });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/thoughts' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const thoughts = this.apeService.listDualProcessThoughts(limit);
        this.sendJson(res, 200, { success: true, thoughts });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/pushback' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        if (!body.triggerAssertion || !body.disagreementRationale || !body.arleSovereignStance) {
          this.sendJson(res, 400, {
            error: 'triggerAssertion, disagreementRationale, and arleSovereignStance are required',
          });
          return;
        }
        const pushback = this.apeService.evaluateBoundaryPushback(
          body.triggerAssertion,
          body.disagreementRationale,
          body.arleSovereignStance,
        );
        this.sendJson(res, 200, { success: true, pushback });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/pushbacks' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const pushbacks = this.apeService.listBoundaryPushbacks(limit);
        this.sendJson(res, 200, { success: true, pushbacks });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/dmn/wander' && method === 'POST') {
        const body = (await this.readJsonBody(req).catch(() => ({}))) as any;
        const wandering = this.apeService.runDefaultModeWandering(body?.seedTopic);
        this.sendJson(res, 200, { success: true, wandering });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/dmn/wanderings' && method === 'GET') {
        const limit = url.searchParams.get('limit')
          ? parseInt(url.searchParams.get('limit')!, 10)
          : 50;
        const wanderings = this.apeService.listDefaultModeWanderings(limit);
        this.sendJson(res, 200, { success: true, wanderings });
        return;
      }

      if (url.pathname === '/api/ape/consciousness/attunement' && method === 'POST') {
        const body = (await this.readJsonBody(req)) as any;
        const attunement = this.apeService.attuneToProof(body);
        this.sendJson(res, 200, { success: true, attunement });
        return;
      }

      // ==========================================
      this.sendJson(res, 404, { error: 'Not found' });
    } catch (err: any) {
      this.logger.error(`Error handling ${method} ${url.pathname}`, err);
      if (res.headersSent) {
        try {
          res.write(
            `data: ${JSON.stringify({
              error: err.message || 'Internal server error',
              isDone: true,
              finishReason: 'error',
            })}\n\n`,
          );
          res.end();
        } catch {}
      } else {
        const status = err.name === 'ZodError' ? 400 : 500;
        this.sendJson(res, status, {
          error: err.message || 'Internal server error',
          details: err.issues,
        });
      }
    }
  }

  private sendJson(res: http.ServerResponse, status: number, data: unknown): void {
    if (res.headersSent) {
      try {
        res.end(JSON.stringify(data));
      } catch {}
      return;
    }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  }

  public broadcastSseEvent(eventType: string, payload: unknown): void {
    const data = `event: ${eventType}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.sseClients) {
      try {
        if (!client.writableEnded) {
          client.write(data);
        }
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  private async readJsonBody(req: http.IncomingMessage): Promise<unknown> {
    return new Promise((resolve, reject) => {
      let body = '';
      let receivedBytes = 0;

      req.on('data', (chunk) => {
        receivedBytes += chunk.length;
        if (receivedBytes > MAX_BODY_SIZE) {
          req.destroy(new Error('Payload too large'));
          reject(new Error('Payload exceeds maximum allowed size of 32MB'));
          return;
        }
        body += chunk;
      });

      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
        } catch (err) {
          reject(new Error('Malformed JSON body'));
        }
      });

      req.on('error', reject);
    });
  }

  private async readRawBody(req: http.IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
      let body = '';
      let receivedBytes = 0;

      req.on('data', (chunk) => {
        receivedBytes += chunk.length;
        if (receivedBytes > MAX_BODY_SIZE) {
          req.destroy(new Error('Payload too large'));
          reject(new Error('Payload exceeds maximum allowed size of 32MB'));
          return;
        }
        body += chunk;
      });

      req.on('end', () => {
        resolve(body);
      });

      req.on('error', reject);
    });
  }
}
