import { AgencyObservation, AgencyPlan, AgencyTask, VerificationResult } from '@arletex/contracts';

export interface PageObservation {
  url: string;
  title: string;
  hasVideoElement: boolean;
  hasAudioElement?: boolean;
  hasMediaElement?: boolean;
  isPlaying: boolean;
  videoDuration?: number;
  videoCurrentTime?: number;
  playbackProgressing?: boolean;
  playbackState?: 'playing' | 'paused' | 'stalled' | 'ended' | 'error' | 'not_present';
  timeObservations?: Array<{ timestamp: number; currentTime: number }>;
  textSnippet: string;
  headings: string[];
  links: Array<{ text: string; href: string }>;
  statusCode?: number;
  playbackError?: string;
  interactiveElementsCount?: number;
}

export interface VideoCandidate {
  title: string;
  url: string;
  uploader?: string;
  durationText?: string;
  durationSeconds?: number;
  views?: string;
  descriptionSnippet?: string;
  isEducational?: boolean;
}

export interface VideoSelectionDecision {
  selectedCandidate: VideoCandidate | null;
  candidatesEvaluated: number;
  rationale: string;
  rejectionReasons: Record<string, string>;
  confidence: number;
}

export interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
  metadata?: Record<string, any>;
}

export interface IBrowserProvider {
  navigate(url: string, timeoutMs?: number): Promise<PageObservation>;
  search(query: string, maxResults?: number): Promise<SearchResultItem[]>;
  searchVideos(query: string, maxResults?: number): Promise<VideoCandidate[]>;
  getPageDetails(): Promise<PageObservation>;
  click(selector: string): Promise<void>;
  typeText(selector: string, text: string): Promise<void>;
  close(): Promise<void>;
  takeScreenshot?(): Promise<{ imageBase64: string; width: number; height: number }>;
  extractInteractiveElements?(): Promise<
    Array<{
      selector: string;
      role: string;
      text: string;
      ariaLabel?: string;
      tagName: string;
    }>
  >;
  dismissDialogsAndModals?(): Promise<boolean>;
}

/**
 * Positive authorized application allowlist shared across permission controller and computer agency
 * (kept here to avoid circular imports between actionPermissionController and safeComputerAgencyService).
 */
export const SUPPORTED_APPLICATIONS = new Set([
  'google-chrome',
  'google-chrome-stable',
  'chromium',
  'chromium-browser',
  'firefox',
  'steam',
  'spotify',
  'xdg-open',
  'open',
  'discord',
  'telegram-desktop',
  'obs',
  'gimp',
  'blender',
  'gwenview',
  'haruna',
  'okular',
  'kate',
  'kwrite',
  'dolphin',
  'konsole',
  'vlc',
  'code',
  'spectacle',
  'flatpak',
]);

export interface IComputerProvider {
  launchApp(appName: string, args: string[]): Promise<{ pid: number; isRunning: boolean }>;
  getActiveWindow(): Promise<{ title: string; appName: string; windowId?: string }>;
  focusWindow(titleOrApp: string): Promise<boolean>;
  captureScreen(): Promise<{ imageBase64: string; width: number; height: number }>;
  readFile(filePath: string): Promise<string>;
  writeFile(
    filePath: string,
    content: string,
    overwrite?: boolean,
  ): Promise<{ success: boolean; sizeBytes: number }>;
  listFiles(dirPath: string): Promise<string[]>;
  executeCommand?(
    command: string,
    args: string[],
  ): Promise<{ exitCode: number; stdout: string; stderr: string }>;
}

export interface IAgencyRepository {
  createTask(task: AgencyTask): AgencyTask;
  getTask(id: string): AgencyTask | null;
  updateTask(id: string, updates: Partial<AgencyTask>): AgencyTask;
  listTasks(status?: string, limit?: number): AgencyTask[];
  savePlan(plan: AgencyPlan): AgencyPlan;
  getPlanByTask(taskId: string): AgencyPlan | null;
  saveObservation(obs: AgencyObservation): AgencyObservation;
  getObservation(id: string): AgencyObservation | null;
  saveVerification(ver: VerificationResult): VerificationResult;
}
