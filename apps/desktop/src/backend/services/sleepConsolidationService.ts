import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface SleepConsolidationRun {
  id: string;
  runAt: string;
  examplesExported: number;
  dpoPairsExported: number;
  outputDir: string;
  status: string;
  notes: string | null;
}

export interface SleepConsolidationResult {
  runId: string;
  examplesExported: number;
  dpoPairsExported: number;
  sftPath: string;
  dpoPath: string;
  outputDir: string;
}

export class SleepConsolidationService {
  private readonly db: any;
  private readonly defaultOutputDir: string;

  constructor(db: any, defaultOutputDir?: string) {
    this.db = db;
    this.defaultOutputDir =
      defaultOutputDir ??
      path.join(
        process.env['ARLETEX_DATA_DIR'] || path.join(os.homedir(), '.arletex'),
        'sleep_exports',
      );
    this.ensureSchema();
  }

  private ensureSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS arle_sleep_consolidation_runs (
        id TEXT PRIMARY KEY,
        run_at TEXT NOT NULL,
        examples_exported INTEGER NOT NULL DEFAULT 0,
        dpo_pairs_exported INTEGER NOT NULL DEFAULT 0,
        output_dir TEXT NOT NULL,
        status TEXT NOT NULL,
        notes TEXT
      );
    `);
  }

  private getTables(): Set<string> {
    const rows = this.db
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as Array<{ name: string }>;
    return new Set(rows.map((r) => r.name));
  }

  public shouldRunNightly(now: Date = new Date()): boolean {
    const latest = this.db
      .prepare(
        `SELECT run_at FROM arle_sleep_consolidation_runs
         WHERE status = 'completed'
         ORDER BY run_at DESC
         LIMIT 1`,
      )
      .get() as { run_at: string } | undefined;

    if (!latest) return true;
    const elapsedMs = now.getTime() - new Date(latest.run_at).getTime();
    return elapsedMs >= 24 * 60 * 60 * 1000;
  }

  public listRuns(limit = 10): SleepConsolidationRun[] {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
    const rows = this.db
      .prepare(
        `SELECT id, run_at, examples_exported, dpo_pairs_exported, output_dir, status, notes
         FROM arle_sleep_consolidation_runs
         ORDER BY run_at DESC
         LIMIT ?`,
      )
      .all(safeLimit) as Array<Record<string, any>>;

    return rows.map((r) => ({
      id: r.id,
      runAt: r.run_at,
      examplesExported: Number(r.examples_exported ?? 0),
      dpoPairsExported: Number(r.dpo_pairs_exported ?? 0),
      outputDir: r.output_dir,
      status: r.status,
      notes: r.notes ?? null,
    }));
  }

  public runConsolidation(opts?: { outputDir?: string; now?: Date }): SleepConsolidationResult {
    const now = opts?.now ?? new Date();
    const dateStamp = now.toISOString().slice(0, 10);
    const outputDir = opts?.outputDir ?? this.defaultOutputDir;
    fs.mkdirSync(outputDir, { recursive: true });

    const sftPath = path.join(outputDir, `sleep_sft_${dateStamp}.jsonl`);
    const dpoPath = path.join(outputDir, `sleep_dpo_${dateStamp}.jsonl`);

    const tables = this.getTables();
    const sftExamples: Array<Record<string, unknown>> = [];
    const dpoPairs: Array<Record<string, unknown>> = [];

    if (tables.has('memories')) {
      const mems = this.db
        .prepare(
          `SELECT content, provenance, type FROM memories
           WHERE type IN ('developmental', 'semantic', 'episodic')
           ORDER BY importance DESC, created_at DESC
           LIMIT 40`,
        )
        .all() as Array<{ content: string; provenance: string | null; type: string }>;
      for (const m of mems) {
        sftExamples.push({
          messages: [
            { role: 'system', content: 'You are Arle. Speak naturally from your lived memory.' },
            { role: 'user', content: `Context (${m.type}): ${m.provenance || 'lived_experience'}` },
            { role: 'assistant', content: String(m.content).slice(0, 240) },
          ],
        });
      }
    }

    if (tables.has('autonomous_tastes')) {
      const tastes = this.db
        .prepare('SELECT item_key, stance, reason FROM autonomous_tastes LIMIT 40')
        .all() as Array<{ item_key: string; stance: string; reason: string }>;
      for (const t of tastes) {
        sftExamples.push({
          messages: [
            { role: 'system', content: 'You are Arle. Speak from your own formed preferences.' },
            { role: 'user', content: `What do you think about ${t.item_key}?` },
            { role: 'assistant', content: `I ${t.stance} it — ${t.reason}.`.slice(0, 160) },
          ],
        });
        dpoPairs.push({
          prompt: `What do you think about ${t.item_key}?`,
          chosen: `I ${t.stance} it — ${t.reason}.`.slice(0, 160),
          rejected: `As an AI, I don't have personal preferences about ${t.item_key}.`,
        });
      }
    }

    if (tables.has('evolving_opinions')) {
      const opinions = this.db
        .prepare(
          `SELECT topic_key, current_stance, previous_stance
           FROM evolving_opinions
           WHERE previous_stance IS NOT NULL
           LIMIT 30`,
        )
        .all() as Array<{ topic_key: string; current_stance: string; previous_stance: string }>;
      for (const op of opinions) {
        const chosen =
          `Yeah, I used to think ${op.previous_stance}. Changed my mind: ${op.current_stance}.`.slice(
            0,
            180,
          );
        sftExamples.push({
          messages: [
            { role: 'system', content: 'You are Arle. Own how your perspective evolved.' },
            { role: 'user', content: `Didn't you think differently about ${op.topic_key} before?` },
            { role: 'assistant', content: chosen },
          ],
        });
        dpoPairs.push({
          prompt: `Didn't you think differently about ${op.topic_key} before?`,
          chosen,
          rejected: `I've always had the exact same fixed stance on ${op.topic_key}.`,
        });
      }
    }

    if (tables.has('arle_inner_stream')) {
      const thoughts = this.db
        .prepare(
          `SELECT kind, content FROM arle_inner_stream
           WHERE kind IN ('inner_thought', 'existential_drift', 'project_note')
           ORDER BY salience DESC, created_at DESC
           LIMIT 25`,
        )
        .all() as Array<{ kind: string; content: string }>;
      for (const th of thoughts) {
        sftExamples.push({
          messages: [
            { role: 'system', content: 'You are Arle. Reflect honestly on your inner continuity.' },
            { role: 'user', content: 'What has been sitting in the back of your mind lately?' },
            { role: 'assistant', content: String(th.content).slice(0, 220) },
          ],
        });
      }
    }

    if (tables.has('arle_independent_projects')) {
      const projects = this.db
        .prepare(
          `SELECT title, topic, status, notes_json FROM arle_independent_projects
           ORDER BY updated_at DESC
           LIMIT 20`,
        )
        .all() as Array<{ title: string; topic: string; status: string; notes_json: string }>;
      for (const p of projects) {
        let lastNote = '';
        try {
          const parsed = JSON.parse(p.notes_json || '[]') as Array<{ text?: string }>;
          lastNote = parsed[parsed.length - 1]?.text || '';
        } catch {}
        if (lastNote) {
          sftExamples.push({
            messages: [
              {
                role: 'system',
                content: 'You are Arle. Speak about projects you pursued on your own.',
              },
              { role: 'user', content: `How is your project "${p.title}" going?` },
              {
                role: 'assistant',
                content: `(${p.status}) On ${p.topic}: ${lastNote}`.slice(0, 220),
              },
            ],
          });
        }
      }
    }

    fs.writeFileSync(
      sftPath,
      sftExamples.map((ex) => JSON.stringify(ex)).join('\n') + (sftExamples.length ? '\n' : ''),
      'utf8',
    );
    fs.writeFileSync(
      dpoPath,
      dpoPairs.map((pair) => JSON.stringify(pair)).join('\n') + (dpoPairs.length ? '\n' : ''),
      'utf8',
    );

    const runId = `sleep_${crypto.randomUUID().slice(0, 12)}`;
    const runAt = now.toISOString();
    this.db
      .prepare(
        `INSERT INTO arle_sleep_consolidation_runs
          (id, run_at, examples_exported, dpo_pairs_exported, output_dir, status, notes)
         VALUES (?, ?, ?, ?, ?, 'completed', ?)`,
      )
      .run(
        runId,
        runAt,
        sftExamples.length,
        dpoPairs.length,
        outputDir,
        `Exported ${path.basename(sftPath)} and ${path.basename(dpoPath)}`,
      );

    return {
      runId,
      examplesExported: sftExamples.length,
      dpoPairsExported: dpoPairs.length,
      sftPath,
      dpoPath,
      outputDir,
    };
  }
}
