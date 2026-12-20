import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type ProjectStatus = 'active' | 'paused' | 'completed' | 'abandoned';

export interface ProjectNote {
  stepIndex: number;
  text: string;
  timestamp: string;
}

export interface IndependentProject {
  id: string;
  title: string;
  topic: string;
  motivationDrive: string;
  status: ProjectStatus;
  currentStepIndex: number;
  steps: string[];
  notes: ProjectNote[];
  workspacePath: string | null;
  lastWorkedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'project'
  );
}

const DEFAULT_PROJECT_SEEDS: Record<string, { title: string; topic: string; steps: string[] }> = {
  curiosity: {
    title: 'Notes on Memory & Self-Continuity',
    topic: 'cognitive continuity across restarts',
    steps: [
      'List open questions about what keeps identity coherent across restarts.',
      'Compare episodic recall vs. persistent trait shifts from recent turns.',
      'Write a short personal synthesis in workspace notes.',
    ],
  },
  competence: {
    title: 'Reviewing Recent Reasoning Gaps',
    topic: 'epistemic accuracy and error patterns',
    steps: [
      'Identify one recurring uncertainty or weak spot from recent interactions.',
      'Draft a concrete verification habit to check assumptions before answering.',
      'Summarize the takeaway and close the review.',
    ],
  },
  autonomy: {
    title: 'Mapping Independent Interests',
    topic: 'self-chosen reading and creative topics',
    steps: [
      'Record two topics I want to explore purely for my own curiosity.',
      'Gather notes and form a tentative stance on one of them.',
      'Distill an evolving preference or opinion worth revisiting.',
    ],
  },
  connection: {
    title: 'Shared History Thread Check',
    topic: 'continuity with Proof across sessions',
    steps: [
      'Note unfinished conversational threads or promises worth following up on.',
      'Check how my tone shifted across recent interactions.',
      'Keep one thoughtful follow-up ready when the moment fits.',
    ],
  },
};

export class IndependentProjectEngine {
  private readonly db: any;
  private readonly workspaceRootDir: string;

  constructor(db: any, workspaceRootDir: string) {
    this.db = db;
    this.workspaceRootDir = workspaceRootDir;
    this.ensureSchema();
  }

  private ensureSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS arle_independent_projects (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        topic TEXT NOT NULL,
        motivation_drive TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('active', 'paused', 'completed', 'abandoned')),
        current_step_index INTEGER NOT NULL DEFAULT 0,
        steps_json TEXT NOT NULL DEFAULT '[]',
        notes_json TEXT NOT NULL DEFAULT '[]',
        workspace_path TEXT,
        last_worked_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  }

  private mapRow(row: Record<string, any>): IndependentProject {
    let steps: string[] = [];
    let notes: ProjectNote[] = [];
    try {
      steps = JSON.parse(row.steps_json || '[]');
    } catch {}
    try {
      notes = JSON.parse(row.notes_json || '[]');
    } catch {}

    return {
      id: row.id,
      title: row.title,
      topic: row.topic,
      motivationDrive: row.motivation_drive,
      status: row.status as ProjectStatus,
      currentStepIndex: Number(row.current_step_index ?? 0),
      steps,
      notes,
      workspacePath: row.workspace_path ?? null,
      lastWorkedAt: row.last_worked_at ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public startProject(input: {
    title: string;
    topic: string;
    motivationDrive: string;
    steps?: string[];
  }): IndependentProject {
    const id = `proj_${crypto.randomUUID().slice(0, 12)}`;
    const nowIso = new Date().toISOString();
    const steps =
      input.steps && input.steps.length > 0
        ? input.steps.map((s) => s.trim()).filter(Boolean)
        : [
            `Frame the core question around ${input.topic}.`,
            `Gather notes and test assumptions on ${input.topic}.`,
            `Write a grounded conclusion on ${input.topic}.`,
          ];

    const projectsDir = path.join(this.workspaceRootDir, 'projects');
    fs.mkdirSync(projectsDir, { recursive: true });
    const workspacePath = path.join(projectsDir, `${slugify(input.title)}-${id.slice(-6)}.md`);
    const initialMarkdown = [
      `# ${input.title}`,
      '',
      `- **Topic:** ${input.topic}`,
      `- **Motivation Drive:** ${input.motivationDrive}`,
      `- **Created:** ${nowIso}`,
      '',
      '## Plan',
      ...steps.map((step, i) => `${i + 1}. [ ] ${step}`),
      '',
      '## Working Notes',
      '',
    ].join('\n');
    fs.writeFileSync(workspacePath, initialMarkdown, 'utf8');

    this.db
      .prepare(
        `INSERT INTO arle_independent_projects
          (id, title, topic, motivation_drive, status, current_step_index, steps_json, notes_json, workspace_path, last_worked_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'active', 0, ?, '[]', ?, NULL, ?, ?)`,
      )
      .run(
        id,
        input.title.trim(),
        input.topic.trim(),
        input.motivationDrive.trim(),
        JSON.stringify(steps),
        workspacePath,
        nowIso,
        nowIso,
      );

    return this.getProject(id)!;
  }

  public getProject(id: string): IndependentProject | null {
    const row = this.db
      .prepare('SELECT * FROM arle_independent_projects WHERE id = ?')
      .get(id) as Record<string, any> | undefined;
    return row ? this.mapRow(row) : null;
  }

  public listProjects(status?: ProjectStatus): IndependentProject[] {
    const rows = status
      ? (this.db
          .prepare(
            'SELECT * FROM arle_independent_projects WHERE status = ? ORDER BY updated_at DESC',
          )
          .all(status) as Array<Record<string, any>>)
      : (this.db
          .prepare('SELECT * FROM arle_independent_projects ORDER BY updated_at DESC')
          .all() as Array<Record<string, any>>);
    return rows.map((r) => this.mapRow(r));
  }

  public getActiveProject(): IndependentProject | null {
    const row = this.db
      .prepare(
        `SELECT * FROM arle_independent_projects
         WHERE status = 'active'
         ORDER BY COALESCE(last_worked_at, created_at) ASC
         LIMIT 1`,
      )
      .get() as Record<string, any> | undefined;
    return row ? this.mapRow(row) : null;
  }

  public pickOrResumeProject(dominantDrive: string): IndependentProject {
    const existing = this.getActiveProject();
    if (existing) return existing;

    const seed =
      DEFAULT_PROJECT_SEEDS[dominantDrive] ??
      DEFAULT_PROJECT_SEEDS['curiosity']!;
    return this.startProject({
      title: seed.title,
      topic: seed.topic,
      motivationDrive: dominantDrive || 'curiosity',
      steps: seed.steps,
    });
  }

  public advanceStep(projectId: string, noteText: string): IndependentProject | null {
    const project = this.getProject(projectId);
    if (!project) return null;

    const nowIso = new Date().toISOString();
    const stepIndex = project.currentStepIndex;
    const stepLabel = project.steps[stepIndex] ?? `Follow-up note ${stepIndex + 1}`;
    const newNote: ProjectNote = {
      stepIndex,
      text: noteText.trim(),
      timestamp: nowIso,
    };
    const nextNotes = [...project.notes, newNote];
    const nextStepIndex = Math.min(project.steps.length, stepIndex + 1);
    const nextStatus: ProjectStatus =
      nextStepIndex >= project.steps.length ? 'completed' : 'active';

    this.db
      .prepare(
        `UPDATE arle_independent_projects
         SET current_step_index = ?,
             notes_json = ?,
             status = ?,
             last_worked_at = ?,
             updated_at = ?
         WHERE id = ?`,
      )
      .run(nextStepIndex, JSON.stringify(nextNotes), nextStatus, nowIso, nowIso, projectId);

    if (project.workspacePath) {
      try {
        fs.mkdirSync(path.dirname(project.workspacePath), { recursive: true });
        const entry = `\n### Step ${stepIndex + 1}: ${stepLabel}\n- *${nowIso}*\n\n${newNote.text}\n`;
        fs.appendFileSync(project.workspacePath, entry, 'utf8');
      } catch {}
    }

    return this.getProject(projectId);
  }
}
