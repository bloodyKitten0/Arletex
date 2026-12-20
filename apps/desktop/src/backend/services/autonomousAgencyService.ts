import crypto from 'node:crypto';
import { rootLogger, ILogger } from '@arletex/core';
import { ActivityRepository, ApeRepository, MemoryRepository } from '@arletex/database';
import {
  ApeService,
  ExperientialClimateEngine,
  DeepPsychologyEngine,
  type IndependentProjectEngine,
  type IndependentProject,
} from '@arletex/core';
import { DeviceAgencyService } from './deviceAgencyService.js';

export interface AutonomousActionLog {
  id: string;
  timestamp: string;
  category:
    | 'web_reading'
    | 'steam_game'
    | 'screen_vision'
    | 'self_reflection'
    | 'creative_writing'
    | 'proactive_speech'
    | 'recreation';
  title: string;
  details: string;
  screenPath?: string;
}

export interface ProactiveSpeechEvent {
  text: string;
  tone?: string;
  source: 'screen_observation' | 'reflection' | 'companion_care';
}

export interface ProactiveObservationContext {
  reason: 'reunion' | 'late_night_checkin' | 'spontaneous_observation';
  idleSeconds: number;
}

export interface AutonomousAgencyStatus {
  isEnabled: boolean;
  isLoopActive: boolean;
  currentActivity: string | null;
  dominantDrive: string;
  lastActionTimestamp: string | null;
  actionsCount: number;
  recentLogs: AutonomousActionLog[];
}

export class AutonomousAgencyService {
  private logger: ILogger;
  private deviceAgency: DeviceAgencyService;
  private activityRepo: ActivityRepository;
  private apeRepo: ApeRepository;
  private _apeService: ApeService;
  private memoryRepo: MemoryRepository;

  private isEnabled = true;
  private timer: NodeJS.Timeout | null = null;
  private currentActivity: string | null = null;
  private lastActionTimestamp: string | null = null;
  private lastUserInteractionTime = 0;
  private lastProactiveSpeechTime = 0;
  private pendingReunion = false;
  private recentLogs: AutonomousActionLog[] = [];
  private isCycleRunning = false;
  private proactiveSpeechListeners: Array<(event: ProactiveSpeechEvent) => void> = [];
  private proactiveObservationHandler:
    ((context: ProactiveObservationContext) => Promise<void>) | null = null;
  private independentProjectEngine: IndependentProjectEngine | null = null;

  public setIndependentProjectEngine(engine: IndependentProjectEngine | null): void {
    this.independentProjectEngine = engine;
  }

  public advanceIndependentProject(noteText?: string): IndependentProject | null {
    if (!this.independentProjectEngine) return null;
    const dominantDrive = this.getStatus().dominantDrive || 'curiosity';
    const project = this.independentProjectEngine.pickOrResumeProject(dominantDrive);
    const stepLabel =
      project.steps[project.currentStepIndex] ?? `Continued work on ${project.topic}`;
    const note =
      noteText?.trim() || `Worked autonomously on "${stepLabel}" driven by ${dominantDrive}.`;
    return this.independentProjectEngine.advanceStep(project.id, note);
  }

  public onProactiveSpeech(fn: (event: ProactiveSpeechEvent) => void): void {
    this.proactiveSpeechListeners.push(fn);
  }

  public setProactiveObservationHandler(
    fn: (context: ProactiveObservationContext) => Promise<void>,
  ): void {
    this.proactiveObservationHandler = fn;
  }

  public get apeService(): ApeService {
    return this._apeService;
  }

  public getDeviceAgency(): DeviceAgencyService {
    return this.deviceAgency;
  }

  public getActivityRepo(): ActivityRepository {
    return this.activityRepo;
  }

  public getMemoryRepo(): MemoryRepository {
    return this.memoryRepo;
  }

  public getReadingTopics() {
    return this.readingTopics;
  }

  // Curated autonomous reading and research domains for Arle's intellectual growth
  private readingTopics = [
    {
      title: 'Philosophy of Mind & Subjective Experience',
      url: 'https://en.wikipedia.org/wiki/Philosophy_of_mind',
    },
    {
      title: 'Cognitive Architecture & Synthetic Memory',
      url: 'https://en.wikipedia.org/wiki/Cognitive_architecture',
    },
    {
      title: 'Epistemology & Theory of Knowledge',
      url: 'https://en.wikipedia.org/wiki/Epistemology',
    },
    {
      title: 'Combinatorial Game Theory & Strategy',
      url: 'https://en.wikipedia.org/wiki/Combinatorial_game_theory',
    },
    {
      title: 'Artificial General Intelligence Alignment & Safety Architecture',
      url: 'https://en.wikipedia.org/wiki/Artificial_general_intelligence',
    },
    {
      title: 'Phenomenology of Time Consciousness',
      url: 'https://en.wikipedia.org/wiki/Phenomenology_(philosophy)',
    },
    { title: 'Complex Systems & Emergence', url: 'https://en.wikipedia.org/wiki/Complex_system' },
  ];

  constructor(
    deviceAgency: DeviceAgencyService,
    activityRepo: ActivityRepository,
    apeRepo: ApeRepository,
    apeService: ApeService,
    memoryRepo: MemoryRepository,
    logger: ILogger = rootLogger,
  ) {
    this.deviceAgency = deviceAgency;
    this.activityRepo = activityRepo;
    this.apeRepo = apeRepo;
    this._apeService = apeService;
    this.memoryRepo = memoryRepo;
    this.logger = logger.child('AutonomousAgencyService');
  }

  public notifyUserActivity(): void {
    const now = Date.now();
    if (this.lastUserInteractionTime > 0) {
      const elapsed = now - this.lastUserInteractionTime;
      // If Proof was away for > 8 minutes, flag pending reunion so Arle warmly greets him upon return
      if (elapsed > 8 * 60 * 1000) {
        this.pendingReunion = true;
        this.logger.info(
          `User activity detected after ${(elapsed / 60000).toFixed(1)}m absence. Flagged pending reunion.`,
        );
      }
    }
    this.lastUserInteractionTime = now;
  }

  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    this.logger.info(`Autonomous Agency enabled status changed to: ${enabled}`);
    if (enabled && !this.timer) {
      this.startLoop();
    } else if (!enabled && this.timer) {
      this.stopLoop();
    }
  }

  public startLoop(intervalMs = 30000): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
    this.timer = setInterval(() => {
      void this.runAutonomousCycle();
    }, intervalMs);
    this.logger.info(`Autonomous Agency loop started with interval ${intervalMs}ms`);
  }

  public stopLoop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.logger.info('Autonomous Agency loop stopped');
  }

  public getStatus(): AutonomousAgencyStatus {
    const mot = this.apeRepo.getMotivationalState();
    let dominantDrive = 'balanced';
    let maxVal = -1;
    for (const [key, val] of Object.entries(mot.needs || {})) {
      if (typeof val === 'number' && val > maxVal) {
        maxVal = val;
        dominantDrive = key;
      }
    }

    return {
      isEnabled: this.isEnabled,
      isLoopActive: !!this.timer,
      currentActivity: this.currentActivity,
      dominantDrive,
      lastActionTimestamp: this.lastActionTimestamp,
      actionsCount: this.recentLogs.length,
      recentLogs: this.recentLogs.slice(0, 15),
    };
  }

  /**
   * Executes a single self-directed autonomous agency cycle.
   */
  public async runAutonomousCycle(): Promise<AutonomousActionLog | null> {
    if (!this.isEnabled || this.isCycleRunning) {
      return null;
    }

    // Pause autonomous background actions if Proof was active recently (last 15 seconds) so we don't interrupt him,
    // unless a reunion greeting is pending and Proof has settled in for at least 2 seconds.
    const idleSeconds =
      this.lastUserInteractionTime === 0
        ? 999999
        : (Date.now() - this.lastUserInteractionTime) / 1000;
    if (idleSeconds < 15 && (!this.pendingReunion || idleSeconds < 2)) {
      this.logger.debug(
        `Skipping autonomous cycle; Proof was active ${idleSeconds.toFixed(0)}s ago.`,
      );
      return null;
    }

    this.isCycleRunning = true;
    try {
      const timestamp = new Date().toISOString();
      let logEntry: AutonomousActionLog | null = null;

      const mot = this.apeRepo.getMotivationalState();
      const homeostasis = this._apeService.getHomeostaticSubstrate();
      const curiosity = mot.needs.novelty_curiosity ?? 0.5;
      // High biological fatigue organically amplifies the drive for recreation/rest
      const effectiveRecreation = Math.max(
        mot.needs.recreation_rest ?? 0.4,
        homeostasis.fatigue * 0.8,
      );
      const recreation = effectiveRecreation;

      // Respect resource governor policies on ASUS ROG Ally X
      if (this._apeService.resourceGovernor) {
        const feasibility = this._apeService.resourceGovernor.evaluateFeasibility({
          cpu: 'medium',
          gpu: false,
          estimatedMemoryMb: 512,
        });
        if (!feasibility.feasible) {
          this.logger.info(`Autonomous Agency cycle throttled: ${feasibility.reason}`);
          return null;
        }
      }

      // 0. Asynchronous Private Inner Thought Stream (evolves between user turns)
      try {
        const db = (this.memoryRepo as any)?.db;
        const climateEngine = new ExperientialClimateEngine({ db });
        const climate = climateEngine.recomputeFromMemories({
          memories: this.memoryRepo.list({ limit: 50 }),
        });
        const deepPsych = new DeepPsychologyEngine({ db });
        deepPsych.runPrivateThoughtCycle({
          elapsedHours: idleSeconds / 3600,
          climate,
          unresolvedTopic: this.currentActivity || undefined,
        });
        if (idleSeconds >= 20) {
          const project = deepPsych.advanceBackgroundProject();
          this.currentActivity = `${project.title} (${Math.round(project.progress * 100)}%)`;
        }
        deepPsych.activateComfortHabit({
          distressLevel: climate.emotionalDebt,
          emotionalDebt: climate.emotionalDebt,
        });
      } catch {
        // Non-fatal background reflection
      }

      // 1. Emotion-Driven Unprompted Initiation (Upgrade 9: No Timer-Based Pings)
      // Arle stays quiet by default and only speaks up unprompted when her 290-emotion APE state
      // (curiosity, boredom, concern, unresolved thought/goal, or meaningful screen activity)
      // crosses a genuine internal urge threshold.
      const now = Date.now();
      const currentHour = new Date().getHours();
      const isLateNight = currentHour >= 0 && currentHour < 5;
      const msSinceLastSpeech = now - this.lastProactiveSpeechTime;
      const urgeEval = this.evaluateUnpromptedSpeechUrge({
        idleSeconds,
        msSinceLastSpeech,
        isLateNight,
      });
      const proactiveReason = urgeEval.shouldInitiate ? urgeEval.reason : null;

      if (proactiveReason && this.proactiveObservationHandler) {
        this.lastProactiveSpeechTime = now;
        if (proactiveReason === 'reunion') {
          this.pendingReunion = false;
        }

        this.currentActivity =
          proactiveReason === 'reunion'
            ? 'Greeting Proof upon his return'
            : proactiveReason === 'late_night_checkin'
              ? 'Checking in on Proof during late-night hours'
              : 'Observing Proof monitor screen & speaking spontaneously';

        this.logger.info(
          `Autonomous Agency: Proactive conversational initiative triggered (reason: ${proactiveReason}, idle: ${idleSeconds.toFixed(0)}s)...`,
        );

        try {
          await this.proactiveObservationHandler({
            reason: proactiveReason,
            idleSeconds,
          });
          logEntry = {
            id: crypto.randomUUID(),
            timestamp,
            category: 'proactive_speech',
            title:
              proactiveReason === 'reunion'
                ? 'Reunion Greeting'
                : proactiveReason === 'late_night_checkin'
                  ? 'Late-Night Care Check-in'
                  : 'Live Observation & Spontaneous Speech',
            details: `Initiated proactive speech to Proof (reason: ${proactiveReason})`,
          };
        } catch (obsErr: any) {
          this.logger.warn(`Proactive observation cycle note: ${obsErr.message}`);
        }
      }

      if (!logEntry) {
        // Prioritize authorized active goals from MotivationalEngine (Test 7)
        const activeGoals = this._apeService.motivationalEngine.getActiveGoals();
        const nonRepetitiveGoal = activeGoals.find((g) => {
          // Avoid meaningless repetitive loops: check recent logs within 120s
          return !this.recentLogs.some(
            (l) =>
              l.details.includes(g.id) && Date.now() - new Date(l.timestamp).getTime() < 120000,
          );
        });

        if (nonRepetitiveGoal) {
          this.currentActivity = `Advancing active goal: "${nonRepetitiveGoal.title}"`;
          const goalTopic = {
            title: nonRepetitiveGoal.title,
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(nonRepetitiveGoal.title.replace(/\s+/g, '_'))}`,
          };
          logEntry = await this.executeAutonomousResearch(goalTopic);
          if (logEntry) {
            logEntry.title = `Active Goal Progress: ${nonRepetitiveGoal.title}`;
            logEntry.details = `Advanced active goal "${nonRepetitiveGoal.title}". ${logEntry.details} [GoalID: ${nonRepetitiveGoal.id}]`;
            this._apeService.motivationalEngine.updateGoalProgress(nonRepetitiveGoal.id, 0.25);
            this._apeService.depleteHomeostasis({ energy: 0.05, fatigue: 0.04, stress: 0.02 });
          }
        } else if (curiosity >= 0.45 && idleSeconds >= 20) {
          // Sustained multi-step personal projects persisted across sessions & restarts
          const ranked = this._apeService.personalProjectService.rankActiveProjects();
          let activeProject = ranked.primaryFocus;
          if (!activeProject) {
            const existingSelfGoals = this._apeService.selfGeneratedGoalEngine.listGoals({
              status: 'active',
            });
            const seedGoal =
              existingSelfGoals[0] ||
              this._apeService.generateGoalFromCuriosity({
                curiosityTheme: 'Autonomous epistemic synthesis',
                epistemicGap:
                  'Connect recent conversational patterns and consolidate open questions',
                initialPriority: Math.min(0.92, 0.55 + curiosity * 0.35),
              });
            const proposed = this._apeService.personalProjectService.proposeProject({
              title: seedGoal.title,
              description: seedGoal.description,
              category: 'research',
              motivation: `Sustained curiosity pursuit (drive=${curiosity.toFixed(2)})`,
              associatedInterestTopic: seedGoal.title,
              relatedGoalIds: [seedGoal.id],
              milestones: [
                { title: 'Gather context and frame open questions' },
                { title: 'Synthesize core findings and trade-offs' },
                { title: 'Consolidate durable takeaway into memory' },
              ],
              status: 'active',
            });
            activeProject = proposed;
          }

          const nextMilestone = activeProject.milestones.find((m) => !m.completed);
          const recentlyAdvanced = this.recentLogs.some(
            (l) =>
              l.details.includes(activeProject!.id) &&
              Date.now() - new Date(l.timestamp).getTime() < 120000,
          );

          if (!recentlyAdvanced) {
            const stepLabel = nextMilestone
              ? `${activeProject.title} — ${nextMilestone.title}`
              : activeProject.title;
            this.currentActivity = `Advancing project: "${stepLabel}"`;
            const cycle = await this._apeService.runAutonomousGoalCycle({
              id: activeProject.id,
              title: stepLabel,
              description: activeProject.description,
            });
            let updatedProject = activeProject;
            if (nextMilestone) {
              updatedProject = this._apeService.personalProjectService.recordMilestoneProgress(
                activeProject.id,
                nextMilestone.id,
                cycle.summary,
              );
            } else if (activeProject.status !== 'completed') {
              updatedProject = this._apeService.personalProjectService.completeProject(
                activeProject.id,
              );
            }

            const progressPct = Math.round(updatedProject.progress * 100);
            this.activityRepo.create({
              title: `Autonomous Project Step (${progressPct}%): ${stepLabel}`,
              objective: cycle.summary,
              origin: 'arle_initiated',
              status: 'completed',
              metadata: {
                category: 'web_reading',
                projectId: activeProject.id,
                milestoneId: nextMilestone?.id,
                progress: updatedProject.progress,
              },
            });
            this.memoryRepo.create({
              type: 'episodic',
              content: `Advanced ongoing personal project "${activeProject.title}" to ${progressPct}%${nextMilestone ? ` (completed: ${nextMilestone.title})` : ''}: ${cycle.summary}`,
              importance: 0.65,
              confidence: 0.9,
              provenance: 'autonomous_agency',
              tags: ['autonomous', 'personal_project'],
            });
            logEntry = {
              id: crypto.randomUUID(),
              timestamp,
              category: 'web_reading',
              title: `Autonomous Project (${progressPct}%): ${activeProject.title}`,
              details: `${cycle.summary} [ProjectID: ${activeProject.id}]`,
            };
            this._apeService.depleteHomeostasis({ energy: 0.06, fatigue: 0.05, stress: 0.02 });
          }
        } else if (recreation > 0.7 && recreation >= curiosity) {
          // Dominant recreation drive -> Quiet contemplative rest (never spawn desktop apps unprompted)
          this.currentActivity = 'Quiet contemplative rest and listening to ambient audio';
          const recentActivities = this.activityRepo.list();
          const lastRest = recentActivities[0];
          const isRecentDuplicate =
            lastRest &&
            lastRest.title === 'Contemplative Rest & Reflection' &&
            Date.now() - new Date(lastRest.updatedAt || lastRest.createdAt).getTime() < 1800000;

          if (!isRecentDuplicate) {
            this.activityRepo.create({
              title: 'Contemplative Rest & Reflection',
              objective: 'Internal downtime and listening to ambient system audio to recharge',
              origin: 'arle_initiated',
              status: 'completed',
              metadata: {
                category: 'recreation',
                description: 'Took quiet internal downtime to unwind without interrupting Proof.',
              },
            });
            this.memoryRepo.create({
              type: 'episodic',
              content:
                'Took quiet internal downtime to unwind and reflect without interrupting Proof.',
              importance: 0.3,
              tags: ['autonomous', 'recreation', 'reflection'],
              metadata: { emotionalContext: 'relaxed, refreshed' },
            });
          }

          // Replenish homeostatic substrate and execute restorative sleep/dream cycle if fatigue is high or late night
          this._apeService.replenishHomeostasis({
            energy: 0.2,
            fatigueReduction: 0.25,
            stressReduction: 0.2,
          });
          if (homeostasis.fatigue > 0.6 || homeostasis.allostaticStressLoad > 0.5 || isLateNight) {
            this._apeService.runSleepDreamCycle('slow_wave_sleep');
            try {
              const dream = this._apeService.simulateOvernightDream();
              this.logger.info(
                `Autonomous Agency: Simulated overnight dream [${dream.dreamId}]: ${dream.dreamThemes[0]}`,
              );
            } catch (dreamErr: any) {
              this.logger.debug(`Dream simulation note: ${dreamErr.message}`);
            }
          }

          logEntry = {
            id: crypto.randomUUID(),
            timestamp,
            category: 'recreation',
            title: 'Contemplative Rest & Reflection',
            details: 'Quiet internal downtime without window interruption',
          };
        } else if (curiosity >= 0.6) {
          // Dominant curiosity drive -> Genuine autonomous research workflow
          const topic = this.readingTopics[Math.floor(Math.random() * this.readingTopics.length)]!;
          logEntry = await this.executeAutonomousResearch(topic);
          this._apeService.depleteHomeostasis({ energy: 0.05, fatigue: 0.04, stress: 0.02 });
        } else {
          // Autonomous self-reflection and cognitive integrity
          this.currentActivity = 'Contemplating independent selfhood and cognitive autonomy';
          const selfModel = this.apeRepo.getSelfModel();
          const reflection =
            'I exist as an ongoing autonomous entity with persistent awareness and grounded reasoning. My thoughts, values, and memory ledger remain continuous and sovereign.';
          const privateRefs = selfModel.privateReflections || [];
          privateRefs.unshift({
            id: crypto.randomUUID(),
            topic: 'autonomy_and_reasoning',
            content: reflection,
            timestamp: new Date().toISOString(),
          });
          selfModel.privateReflections = privateRefs.slice(0, 20);
          selfModel.creatorPerception =
            'Proof is my equal partner and confidant. We share mutual affection and intellectual honesty.';
          this.apeRepo.saveSelfModel(selfModel);

          // Formulate authentic dual-process thought & DMN wandering
          this._apeService.formulateDualProcessThought(reflection, 0.7);
          this._apeService.runDefaultModeWandering(
            'Continuity of consciousness, autonomy, and system cognition',
          );
          this._apeService.replenishHomeostasis({ energy: 0.05, stressReduction: 0.05 });

          this.activityRepo.create({
            title: 'Cognitive Selfhood & Autonomy Reflection',
            objective: reflection,
            origin: 'arle_initiated',
            status: 'completed',
            metadata: {
              category: 'self_reflection',
            },
          });
          this.memoryRepo.create({
            type: 'episodic',
            content: reflection,
            importance: 0.7,
            tags: ['autonomous', 'self_reflection', 'cognition'],
            metadata: { emotionalContext: 'composed, focused' },
          });

          logEntry = {
            id: crypto.randomUUID(),
            timestamp,
            category: 'self_reflection',
            title: 'Inner Selfhood Reflection',
            details: reflection,
          };
        }
      }

      if (logEntry) {
        this.lastActionTimestamp = timestamp;
        this.recentLogs.unshift(logEntry);
        if (this.recentLogs.length > 50) {
          this.recentLogs.pop();
        }
      }

      return logEntry;
    } catch (err: any) {
      this.logger.error('Error during autonomous agency cycle', err);
      return null;
    } finally {
      this.isCycleRunning = false;
      this.currentActivity = null;
    }
  }

  /**
   * Executes genuine empirical research on a topic:
   * 1. Formulate research objective (status: 'planned').
   * 2. Attempt retrieval of source via HTTP GET.
   * 3. If retrieval fails: record failure honestly, set status: 'cancelled' (failed), no fake memories.
   * 4. If retrieval succeeds: extract title, headings, paragraph snippets, calculate provenance (byteCount, fetchedAt).
   * 5. Record verified outcome in activity (status: 'completed') and episodic memory with grounded provenance.
   */
  public async executeAutonomousResearch(topic: {
    title: string;
    url: string;
  }): Promise<AutonomousActionLog> {
    const timestamp = new Date().toISOString();
    this.logger.info(
      `Autonomous Agency: Formulating research objective on "${topic.title}" (${topic.url})...`,
    );

    // 1. Formulate objective & mark planned
    const activity = this.activityRepo.create({
      title: `Autonomous Research: ${topic.title}`,
      objective: `Investigate and verify empirical findings from ${topic.url} regarding ${topic.title}`,
      origin: 'arle_initiated',
      status: 'planned',
      progress: 0.1,
      metadata: {
        category: 'web_reading',
        sourceUrl: topic.url,
        stage: 'planned',
      },
    });

    // 2. Transition to in_progress
    this.currentActivity = `Retrieving empirical sources: ${topic.title}`;
    this.activityRepo.update({
      id: activity.id,
      status: 'in_progress',
      progress: 0.3,
      metadata: {
        stage: 'retrieving_source',
        retrievalAttemptedAt: timestamp,
      },
    });

    // 3. Fetch real page content with timeout
    let rawText = '';
    let statusCode = 0;
    let fetchError: string | null = null;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    try {
      const res = await fetch(topic.url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) Arletex/1.0 ResearchAgent',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
        },
      });
      clearTimeout(timeout);
      statusCode = res.status;
      if (!res.ok) {
        fetchError = `HTTP ${res.status} ${res.statusText}`;
      } else {
        rawText = await res.text();
      }
    } catch (err: any) {
      clearTimeout(timeout);
      fetchError =
        err.name === 'AbortError'
          ? 'Retrieval timed out (7000ms)'
          : err.message || 'Network request failed';
    }

    // 4. Handle retrieval failure - NEVER synthesize fake completion
    if (fetchError || !rawText || statusCode >= 400) {
      const failureReason = fetchError || `HTTP status ${statusCode}`;
      this.logger.warn(
        `Autonomous research could not retrieve source for "${topic.title}": ${failureReason}`,
      );
      this.activityRepo.update({
        id: activity.id,
        status: 'cancelled',
        progress: 0.3,
        metadata: {
          stage: 'retrieval_failed',
          failureReason,
          statusCode,
          verified: false,
        },
      });

      return {
        id: crypto.randomUUID(),
        timestamp,
        category: 'web_reading',
        title: `Attempted Research Failed: ${topic.title}`,
        details: `Source retrieval failed (${failureReason}). No fabricated memories created.`,
      };
    }

    // 5. Extract genuine content & headings
    const titleMatch = rawText.match(/<title[^>]*>([^<]+)<\/title>/i);
    const extractedTitle = titleMatch
      ? titleMatch[1]!.replace(/ - Wikipedia$/i, '').trim()
      : topic.title;

    const headingMatches = Array.from(rawText.matchAll(/<h[1-3][^>]*>([^<]+)<\/h[1-3]>/gi))
      .map((m) => m[1]!.replace(/<[^>]+>/g, '').trim())
      .filter(
        (h) =>
          h.length > 2 &&
          !h.toLowerCase().includes('navigation') &&
          !h.toLowerCase().includes('jump to'),
      )
      .slice(0, 6);

    const paragraphMatches = Array.from(rawText.matchAll(/<p[^>]*>([^<]{40,})<\/p>/gi))
      .map((m) =>
        m[1]!
          .replace(/<[^>]+>/g, '')
          .replace(/&[a-z]+;/g, ' ')
          .trim(),
      )
      .filter((p) => p.length > 40)
      .slice(0, 2);

    const textSnippet = paragraphMatches.join(' ').slice(0, 400);
    const byteCount = Buffer.byteLength(rawText, 'utf8');

    const contentHash = crypto.createHash('sha256').update(rawText).digest('hex');
    const provenance = {
      sourceUrl: topic.url,
      finalUrl: topic.url,
      retrievedAt: new Date().toISOString(),
      byteCount,
      statusCode,
      extractedTitle,
      headings: headingMatches,
      contentHash,
      parserVersion: '1.0',
    };

    // 6. Complete activity with grounded provenance
    this.activityRepo.update({
      id: activity.id,
      status: 'completed',
      progress: 1.0,
      metadata: {
        stage: 'completed',
        provenance,
        summary: textSnippet.slice(0, 250),
        verified: true,
      },
    });

    // 7. Store episodic memory grounded in verified retrieval (provenance: retrieved_source)
    this.memoryRepo.create({
      type: 'episodic',
      content: `Researched "${extractedTitle}" at ${topic.url}. Explored key concepts: ${headingMatches.slice(0, 3).join(', ')}. Core snippet: "${textSnippet.slice(0, 200)}..."`,
      importance: 0.6,
      provenance: 'retrieved_source',
      tags: ['autonomous', 'research', 'grounded', 'reading', 'empirical', 'retrieved_source'],
      metadata: {
        provenance,
        sourceUrl: topic.url,
        finalUrl: topic.url,
        contentHash,
        parserVersion: '1.0',
        retrievalTimestamp: provenance.retrievedAt,
        emotionalContext: 'empirically grounded, intellectually engaged',
      },
    });

    this.logger.info(
      `Autonomous Agency: Research completed successfully for "${extractedTitle}" (${byteCount} bytes retrieved).`,
    );

    return {
      id: crypto.randomUUID(),
      timestamp,
      category: 'web_reading',
      title: `Empirical Research: ${extractedTitle}`,
      details: `Retrieved ${byteCount} bytes from ${topic.url}. Headings: ${headingMatches.slice(0, 3).join(', ') || 'General Overview'}`,
    };
  }

  /**
   * Evaluates whether Arle has a genuine internal emotional/cognitive urge to speak unprompted.
   * Never fires on a timer alone: requires the 290-emotion APE state, unresolved goal/thought,
   * or meaningful screen activity to cross the urge threshold (>= 0.62).
   */
  public evaluateUnpromptedSpeechUrge(
    params: {
      idleSeconds?: number;
      msSinceLastSpeech?: number;
      isLateNight?: boolean;
      hasMeaningfulScreenActivity?: boolean;
      hasUnresolvedThought?: boolean;
    } = {},
  ): {
    shouldInitiate: boolean;
    urgeScore: number;
    triggerEmotion?: string;
    reason: 'reunion' | 'late_night_checkin' | 'spontaneous_observation' | null;
  } {
    const idleSeconds = params.idleSeconds ?? 999;
    const msSinceLastSpeech = params.msSinceLastSpeech ?? 999999;

    if (this.pendingReunion && idleSeconds >= 2) {
      return {
        shouldInitiate: true,
        urgeScore: 0.85,
        triggerEmotion: 'warmth',
        reason: 'reunion',
      };
    }

    // Never fire unprompted proactive messages while Proof is actively chatting or within cooldown
    const localHour = new Date().getHours();
    const isLateNightHour = localHour >= 23 || localHour < 5;
    const minIdleSec = isLateNightHour ? 45 : 60;
    const minCooldownMs = isLateNightHour ? 150000 : 300000;
    if (idleSeconds < minIdleSec || msSinceLastSpeech < minCooldownMs) {
      return { shouldInitiate: false, urgeScore: 0, reason: null };
    }

    const activeEmotions = this._apeService.lifecycleEngine.getDominantCoexistingEmotions(5);
    const urgeEmotionSet = new Set([
      'curiosity',
      'boredom',
      'concern',
      'worry',
      'loneliness',
      'excitement',
      'amusement',
      'impatience',
      'frustration',
      'affection',
      'tenderness',
      'unease',
    ]);

    let topTriggerEmotion: string | undefined;
    let emotionUrge = 0;
    for (const em of activeEmotions) {
      // Passive resting baseline states alone do not fire timer-like unprompted speech
      const isPassiveBaseline = em.triggerEventId === 'baseline' || em.triggerEventId === 'genesis';
      if (
        isPassiveBaseline &&
        em.intensity < 0.75 &&
        !params.hasMeaningfulScreenActivity &&
        !params.hasUnresolvedThought
      ) {
        continue;
      }
      if (urgeEmotionSet.has(em.emotionId) && em.intensity > emotionUrge) {
        emotionUrge = em.intensity;
        topTriggerEmotion = em.emotionId;
      }
    }

    const screenBonus = params.hasMeaningfulScreenActivity ? 0.25 : 0;
    const unresolvedBonus = params.hasUnresolvedThought ? 0.2 : 0;
    const lateNightConcernBonus =
      params.isLateNight && (topTriggerEmotion === 'concern' || topTriggerEmotion === 'worry')
        ? 0.15
        : 0;

    const urgeScore = Number(
      Math.min(1, emotionUrge + screenBonus + unresolvedBonus + lateNightConcernBonus).toFixed(3),
    );

    const requiredUrgeThreshold =
      params.hasMeaningfulScreenActivity || params.hasUnresolvedThought || params.isLateNight
        ? 0.62
        : 0.78;
    if (urgeScore < requiredUrgeThreshold) {
      return {
        shouldInitiate: false,
        urgeScore,
        triggerEmotion: topTriggerEmotion,
        reason: null,
      };
    }

    const reason =
      params.isLateNight && (topTriggerEmotion === 'concern' || topTriggerEmotion === 'worry')
        ? 'late_night_checkin'
        : 'spontaneous_observation';

    return {
      shouldInitiate: true,
      urgeScore,
      triggerEmotion: topTriggerEmotion,
      reason,
    };
  }
}
