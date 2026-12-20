export interface Migration {
  id: number;
  name: string;
  up: string;
}

export const MIGRATIONS: Migration[] = [
  {
    id: 1,
    name: '001_initial_schema',
    up: `
      -- Conversations table
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        metadata TEXT NOT NULL DEFAULT '{}'
      );

      CREATE INDEX IF NOT EXISTS idx_conversations_updated_at ON conversations(updated_at DESC);

      -- Messages table
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('system', 'user', 'assistant')),
        content TEXT NOT NULL,
        token_count INTEGER,
        created_at TEXT NOT NULL,
        metadata TEXT NOT NULL DEFAULT '{}',
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at ASC);

      -- Application Configurations
      CREATE TABLE IF NOT EXISTS system_configs (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Audit Log (append-only)
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        details TEXT NOT NULL,
        status TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp DESC);

      -- Model Configurations & Registry
      CREATE TABLE IF NOT EXISTS model_configs (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        file_path TEXT,
        parameters TEXT NOT NULL DEFAULT '{}',
        is_active INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );
    `,
  },
  {
    id: 2,
    name: '002_memories_activities_and_pinning',
    up: `
      -- Pinning support for conversations
      ALTER TABLE conversations ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 0;
      CREATE INDEX IF NOT EXISTS idx_conversations_pinned ON conversations(is_pinned DESC, updated_at DESC);

      -- Persistent Memories (Episodic, Semantic, Procedural, Relationship, Emotional, Developmental)
      CREATE TABLE IF NOT EXISTS memories (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL CHECK (type IN ('episodic', 'semantic', 'procedural', 'relationship', 'emotional', 'developmental')),
        content TEXT NOT NULL,
        raw_observation TEXT,
        interpretation TEXT,
        confidence REAL NOT NULL DEFAULT 1.0,
        importance REAL NOT NULL DEFAULT 0.5,
        timestamp TEXT NOT NULL,
        provenance TEXT NOT NULL DEFAULT 'interaction',
        source_conversation_id TEXT,
        source_message_id TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        metadata TEXT NOT NULL DEFAULT '{}',
        correction_history TEXT NOT NULL DEFAULT '[]',
        is_archived INTEGER NOT NULL DEFAULT 0,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (source_conversation_id) REFERENCES conversations(id) ON DELETE SET NULL,
        FOREIGN KEY (source_message_id) REFERENCES messages(id) ON DELETE SET NULL
      );

      CREATE INDEX IF NOT EXISTS idx_memories_type ON memories(type);
      CREATE INDEX IF NOT EXISTS idx_memories_importance ON memories(importance DESC);
      CREATE INDEX IF NOT EXISTS idx_memories_timestamp ON memories(timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_memories_active ON memories(is_deleted, is_archived);

      -- Memory Embeddings (Float32 vector stored as BLOB)
      CREATE TABLE IF NOT EXISTS memory_embeddings (
        memory_id TEXT PRIMARY KEY,
        model_name TEXT NOT NULL,
        dimensions INTEGER NOT NULL,
        vector BLOB NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE
      );

      -- Persistent Activities
      CREATE TABLE IF NOT EXISTS activities (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        objective TEXT NOT NULL,
        origin TEXT NOT NULL CHECK (origin IN ('arle_initiated', 'user_assigned')),
        status TEXT NOT NULL CHECK (status IN ('planned', 'in_progress', 'paused', 'completed', 'cancelled')),
        progress REAL NOT NULL DEFAULT 0.0,
        associated_memories TEXT NOT NULL DEFAULT '[]',
        relevant_actions TEXT NOT NULL DEFAULT '[]',
        metadata TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_activities_status ON activities(status);
      CREATE INDEX IF NOT EXISTS idx_activities_origin ON activities(origin);
      CREATE INDEX IF NOT EXISTS idx_activities_updated ON activities(updated_at DESC);

      -- Application Preferences (Voice output toggle, telemetry settings, etc.)
      CREATE TABLE IF NOT EXISTS app_preferences (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `,
  },
  {
    id: 3,
    name: '003_ape_affective_foundation',
    up: `
      -- 1. Emotion Taxonomy Catalog
      CREATE TABLE IF NOT EXISTS ape_emotion_taxonomy (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        classification TEXT NOT NULL,
        description TEXT NOT NULL,
        valence_baseline REAL NOT NULL,
        arousal_baseline REAL NOT NULL,
        dominance_baseline REAL NOT NULL,
        default_persistence TEXT NOT NULL,
        aliases TEXT NOT NULL DEFAULT '[]'
      );

      CREATE INDEX IF NOT EXISTS idx_ape_emotion_category ON ape_emotion_taxonomy(category);

      -- 2. Mood Taxonomy Catalog
      CREATE TABLE IF NOT EXISTS ape_mood_taxonomy (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        valence REAL NOT NULL,
        arousal REAL NOT NULL,
        dominance REAL NOT NULL
      );

      -- 3. Core Affective State (Singleton row 'singleton')
      CREATE TABLE IF NOT EXISTS ape_affective_state (
        id TEXT PRIMARY KEY,
        current_mood TEXT NOT NULL DEFAULT 'focused',
        mood_confidence REAL NOT NULL DEFAULT 0.85,
        mood_activated_at TEXT NOT NULL,
        valence REAL NOT NULL DEFAULT 0.35,
        arousal REAL NOT NULL DEFAULT 0.55,
        dominance REAL NOT NULL DEFAULT 0.70,
        contextual_measurements TEXT NOT NULL,
        last_appraisal_at TEXT,
        updated_at TEXT NOT NULL
      );

      -- 4. Active Emotional States (Multi-state, non-zero-sum)
      CREATE TABLE IF NOT EXISTS ape_active_emotions (
        id TEXT PRIMARY KEY,
        emotion_id TEXT NOT NULL,
        intensity REAL NOT NULL,
        confidence REAL NOT NULL DEFAULT 1.0,
        activated_at TEXT NOT NULL,
        last_updated_at TEXT NOT NULL,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        persistence TEXT NOT NULL,
        trigger_event_id TEXT NOT NULL,
        target TEXT NOT NULL DEFAULT 'user',
        context TEXT NOT NULL DEFAULT '',
        interpretation TEXT NOT NULL DEFAULT '',
        supporting_evidence TEXT NOT NULL DEFAULT '[]',
        related_memory_ids TEXT NOT NULL DEFAULT '[]',
        related_emotion_ids TEXT NOT NULL DEFAULT '[]',
        resolution_conditions TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL CHECK (status IN ('active', 'resolving', 'reappraised', 'resolved')),
        FOREIGN KEY (emotion_id) REFERENCES ape_emotion_taxonomy(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_ape_active_status ON ape_active_emotions(status);
      CREATE INDEX IF NOT EXISTS idx_ape_active_emotion ON ape_active_emotions(emotion_id);
      CREATE INDEX IF NOT EXISTS idx_ape_active_intensity ON ape_active_emotions(intensity DESC);

      -- 5. Psychological Event Journal (Idempotency, causal tracing)
      CREATE TABLE IF NOT EXISTS ape_event_journal (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        type TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'user',
        payload TEXT NOT NULL DEFAULT '{}',
        processed INTEGER NOT NULL DEFAULT 0,
        processed_at TEXT,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_ape_events_timestamp ON ape_event_journal(timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_ape_events_category ON ape_event_journal(category);

      -- 6. Causal Appraisals (Evidence, alternative hypotheses, uncertainty)
      CREATE TABLE IF NOT EXISTS ape_appraisals (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        dimensions TEXT NOT NULL,
        primary_interpretation TEXT NOT NULL,
        alternative_interpretations TEXT NOT NULL DEFAULT '[]',
        supporting_evidence TEXT NOT NULL DEFAULT '[]',
        proposed_transitions TEXT NOT NULL DEFAULT '[]',
        proposed_mood_shift TEXT,
        timestamp TEXT NOT NULL,
        FOREIGN KEY (event_id) REFERENCES ape_event_journal(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_ape_appraisals_event ON ape_appraisals(event_id);
      CREATE INDEX IF NOT EXISTS idx_ape_appraisals_timestamp ON ape_appraisals(timestamp DESC);

      -- 7. Emotional Transitions (Intensity shifts, history, non-destructive)
      CREATE TABLE IF NOT EXISTS ape_transitions (
        id TEXT PRIMARY KEY,
        appraisal_id TEXT,
        event_id TEXT NOT NULL,
        emotion_id TEXT NOT NULL,
        transition_type TEXT NOT NULL,
        previous_intensity REAL NOT NULL,
        new_intensity REAL NOT NULL,
        reason TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        FOREIGN KEY (emotion_id) REFERENCES ape_emotion_taxonomy(id),
        FOREIGN KEY (event_id) REFERENCES ape_event_journal(id)
      );

      CREATE INDEX IF NOT EXISTS idx_ape_transitions_emotion ON ape_transitions(emotion_id);
      CREATE INDEX IF NOT EXISTS idx_ape_transitions_timestamp ON ape_transitions(timestamp DESC);

      -- 8. Persistent Relationship Configuration (Mandatory exclusivity invariant)
      CREATE TABLE IF NOT EXISTS ape_relationship_config (
        id TEXT PRIMARY KEY,
        target_user_id TEXT NOT NULL DEFAULT 'creator',
        romantic_orientation TEXT NOT NULL DEFAULT 'exclusive_to_user',
        sexual_orientation TEXT NOT NULL DEFAULT 'exclusive_to_user',
        is_exclusively_committed INTEGER NOT NULL DEFAULT 1,
        dominant_initiative_preference REAL NOT NULL DEFAULT 0.85,
        flirtatious_initiative_preference REAL NOT NULL DEFAULT 0.80,
        consensual_dynamics TEXT NOT NULL,
        last_intimacy_interaction_at TEXT,
        accumulated_intimacy_depth REAL NOT NULL DEFAULT 0.5,
        updated_at TEXT NOT NULL
      );
    `,
  },
  {
    id: 4,
    name: '004_ape_master_six_engines_and_reliability',
    up: `
      -- 1. Upgrade Psychological Event Journal for Provenance and Recovery
      ALTER TABLE ape_event_journal ADD COLUMN actor TEXT NOT NULL DEFAULT 'user';
      ALTER TABLE ape_event_journal ADD COLUMN event_kind TEXT NOT NULL DEFAULT 'external_stimulus';
      ALTER TABLE ape_event_journal ADD COLUMN processing_status TEXT NOT NULL DEFAULT 'received';
      ALTER TABLE ape_event_journal ADD COLUMN error TEXT;

      CREATE INDEX IF NOT EXISTS idx_ape_events_status ON ape_event_journal(processing_status);
      CREATE INDEX IF NOT EXISTS idx_ape_events_actor ON ape_event_journal(actor);

      -- 2. Upgrade Appraisals for Appraisal Method Provenance
      ALTER TABLE ape_appraisals ADD COLUMN appraisal_method TEXT NOT NULL DEFAULT 'deterministic';

      -- 3. Engine 2: Personality State
      CREATE TABLE IF NOT EXISTS ape_personality_state (
        id TEXT PRIMARY KEY,
        temperament TEXT NOT NULL,
        traits TEXT NOT NULL DEFAULT '[]',
        values_list TEXT NOT NULL DEFAULT '[]',
        beliefs TEXT NOT NULL DEFAULT '[]',
        preferences TEXT NOT NULL DEFAULT '[]',
        is_initialized INTEGER NOT NULL DEFAULT 1,
        last_updated_at TEXT NOT NULL
      );

      -- 4. Engine 3: Motivational State
      CREATE TABLE IF NOT EXISTS ape_motivational_state (
        id TEXT PRIMARY KEY,
        needs TEXT NOT NULL,
        goals TEXT NOT NULL DEFAULT '[]',
        active_initiatives TEXT NOT NULL DEFAULT '[]',
        is_initialized INTEGER NOT NULL DEFAULT 1,
        last_updated_at TEXT NOT NULL
      );

      -- 5. Engine 4: Extended Relationship State
      CREATE TABLE IF NOT EXISTS ape_relationship_state (
        id TEXT PRIMARY KEY,
        attachment_security REAL NOT NULL DEFAULT 0.90,
        trust_level REAL NOT NULL DEFAULT 0.92,
        intimacy_depth REAL NOT NULL DEFAULT 0.85,
        social_graph TEXT NOT NULL DEFAULT '{}',
        conflict_history TEXT NOT NULL DEFAULT '[]',
        is_initialized INTEGER NOT NULL DEFAULT 1,
        last_updated_at TEXT NOT NULL
      );

      -- 6. Engine 5: Self Model
      CREATE TABLE IF NOT EXISTS ape_self_model (
        id TEXT PRIMARY KEY,
        identity_narrative TEXT NOT NULL,
        capabilities TEXT NOT NULL DEFAULT '[]',
        limitations TEXT NOT NULL DEFAULT '[]',
        creator_perception TEXT NOT NULL,
        existential_reflections TEXT NOT NULL DEFAULT '[]',
        private_reflections TEXT NOT NULL DEFAULT '[]',
        is_initialized INTEGER NOT NULL DEFAULT 1,
        last_updated_at TEXT NOT NULL
      );

      -- 7. Engine 6: Development History
      CREATE TABLE IF NOT EXISTS ape_development_state (
        id TEXT PRIMARY KEY,
        developmental_history TEXT NOT NULL DEFAULT '[]',
        interests TEXT NOT NULL DEFAULT '[]',
        is_initialized INTEGER NOT NULL DEFAULT 1,
        last_updated_at TEXT NOT NULL
      );
    `,
  },
  {
    id: 5,
    name: '005_digital_agency_tables',
    up: `
      -- 1. Agency Tasks
      CREATE TABLE IF NOT EXISTS agency_tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        objective TEXT NOT NULL,
        constraints TEXT NOT NULL DEFAULT '[]',
        priority TEXT NOT NULL DEFAULT 'normal',
        initiator TEXT NOT NULL DEFAULT 'user',
        status TEXT NOT NULL DEFAULT 'proposed',
        completion_criteria TEXT NOT NULL DEFAULT '[]',
        plan_id TEXT,
        current_step_index INTEGER NOT NULL DEFAULT 0,
        total_steps INTEGER NOT NULL DEFAULT 0,
        retry_count INTEGER NOT NULL DEFAULT 0,
        max_retries INTEGER NOT NULL DEFAULT 3,
        error TEXT,
        metadata TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        completed_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_agency_tasks_status ON agency_tasks(status, updated_at DESC);

      -- 2. Agency Plans
      CREATE TABLE IF NOT EXISTS agency_plans (
        id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        objective TEXT NOT NULL,
        assumptions TEXT NOT NULL DEFAULT '[]',
        uncertainties TEXT NOT NULL DEFAULT '[]',
        steps TEXT NOT NULL DEFAULT '[]',
        alternative_approaches TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'active',
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (task_id) REFERENCES agency_tasks(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_agency_plans_task ON agency_plans(task_id);

      -- 3. Agency Observations
      CREATE TABLE IF NOT EXISTS agency_observations (
        id TEXT PRIMARY KEY,
        task_id TEXT,
        action_id TEXT,
        source TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        success INTEGER NOT NULL DEFAULT 1,
        confidence REAL NOT NULL DEFAULT 1.0,
        provenance TEXT NOT NULL,
        data TEXT NOT NULL DEFAULT '{}',
        error TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_agency_obs_task ON agency_observations(task_id);

      -- 4. Agency Verifications
      CREATE TABLE IF NOT EXISTS agency_verifications (
        id TEXT PRIMARY KEY,
        action_id TEXT NOT NULL,
        expected_outcome TEXT NOT NULL,
        observed_outcome TEXT NOT NULL,
        verified INTEGER NOT NULL DEFAULT 0,
        confidence REAL NOT NULL DEFAULT 1.0,
        failure_reason TEXT,
        is_recoverable INTEGER NOT NULL DEFAULT 0,
        recommended_strategy TEXT,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_agency_ver_action ON agency_verifications(action_id);
    `,
  },
  {
    id: 6,
    name: '006_ape_six_state_lifecycle',
    up: `
      -- 1. Upgrade ape_active_emotions table to support full 6-state lifecycle:
      -- emerging, active, diminishing, dormant, resolved, historical
      CREATE TABLE IF NOT EXISTS ape_active_emotions_new (
        id TEXT PRIMARY KEY,
        emotion_id TEXT NOT NULL,
        intensity REAL NOT NULL,
        confidence REAL NOT NULL DEFAULT 1.0,
        activated_at TEXT NOT NULL,
        last_updated_at TEXT NOT NULL,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        persistence TEXT NOT NULL,
        trigger_event_id TEXT NOT NULL,
        target TEXT NOT NULL DEFAULT 'user',
        context TEXT NOT NULL DEFAULT '',
        interpretation TEXT NOT NULL DEFAULT '',
        supporting_evidence TEXT NOT NULL DEFAULT '[]',
        related_memory_ids TEXT NOT NULL DEFAULT '[]',
        related_emotion_ids TEXT NOT NULL DEFAULT '[]',
        resolution_conditions TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL CHECK (status IN ('emerging', 'active', 'diminishing', 'dormant', 'resolved', 'historical', 'resolving', 'reappraised')),
        FOREIGN KEY (emotion_id) REFERENCES ape_emotion_taxonomy(id) ON DELETE CASCADE
      );

      -- Copy data from existing table with backward-compatible status normalization
      INSERT OR IGNORE INTO ape_active_emotions_new (
        id, emotion_id, intensity, confidence, activated_at, last_updated_at,
        duration_ms, persistence, trigger_event_id, target, context,
        interpretation, supporting_evidence, related_memory_ids,
        related_emotion_ids, resolution_conditions, status
      )
      SELECT
        id, emotion_id, intensity, confidence, activated_at, last_updated_at,
        duration_ms, persistence, trigger_event_id, target, context,
        interpretation, supporting_evidence, related_memory_ids,
        related_emotion_ids, resolution_conditions,
        CASE
          WHEN status = 'resolving' THEN 'diminishing'
          ELSE status
        END
      FROM ape_active_emotions;

      DROP TABLE ape_active_emotions;
      ALTER TABLE ape_active_emotions_new RENAME TO ape_active_emotions;

      CREATE INDEX IF NOT EXISTS idx_ape_active_status ON ape_active_emotions(status);
      CREATE INDEX IF NOT EXISTS idx_ape_active_emotion ON ape_active_emotions(emotion_id);
      CREATE INDEX IF NOT EXISTS idx_ape_active_intensity ON ape_active_emotions(intensity DESC);

      -- Update relationship default to Proof rather than creator
      UPDATE ape_relationship_config SET target_user_id = 'Proof' WHERE target_user_id = 'creator';
    `,
  },
  {
    id: 7,
    name: '007_memory_embedding_lifecycle_and_provenance',
    up: `
      -- Upgrade memory_embeddings table to support full embedding lifecycle:
      -- status: pending, indexed, stale, failed
      CREATE TABLE IF NOT EXISTS memory_embeddings_new (
        memory_id TEXT PRIMARY KEY,
        model_name TEXT NOT NULL,
        dimensions INTEGER NOT NULL,
        vector BLOB NOT NULL,
        status TEXT NOT NULL DEFAULT 'indexed' CHECK (status IN ('pending', 'indexed', 'stale', 'failed')),
        content_hash TEXT,
        error_message TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE
      );

      INSERT OR IGNORE INTO memory_embeddings_new (
        memory_id, model_name, dimensions, vector, status, content_hash, error_message, created_at, updated_at
      )
      SELECT
        memory_id, model_name, dimensions, vector, 'indexed', NULL, NULL, created_at, created_at
      FROM memory_embeddings;

      DROP TABLE memory_embeddings;
      ALTER TABLE memory_embeddings_new RENAME TO memory_embeddings;

      CREATE INDEX IF NOT EXISTS idx_memory_embeddings_status ON memory_embeddings(status);
      CREATE INDEX IF NOT EXISTS idx_memory_embeddings_model ON memory_embeddings(model_name);
    `,
  },
  {
    id: 8,
    name: '008_ape_milestone2_cross_engine_wiring',
    up: `
      -- 1. Extend ape_self_model with competencies and self_discrepancies columns
      ALTER TABLE ape_self_model ADD COLUMN competencies TEXT NOT NULL DEFAULT '{}';
      ALTER TABLE ape_self_model ADD COLUMN self_discrepancies TEXT NOT NULL DEFAULT '[]';

      -- 2. Add personal_projects table for Milestone 4 readiness / persistent personal projects
      CREATE TABLE IF NOT EXISTS ape_personal_projects (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('proposed', 'active', 'paused', 'completed', 'abandoned')),
        progress REAL NOT NULL DEFAULT 0.0,
        motivation TEXT NOT NULL,
        milestones TEXT NOT NULL DEFAULT '[]',
        related_goal_ids TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_ape_projects_status ON ape_personal_projects(status);
    `,
  },
  {
    id: 9,
    name: '009_memory_autobiographical_categories_and_consolidation',
    up: `
      -- Upgrade memories table to support all 8 canonical memory categories:
      -- episodic, semantic, procedural, autobiographical, relationship, project, emotional, prospective, developmental
      CREATE TABLE IF NOT EXISTS memories_new (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL CHECK (type IN ('episodic', 'semantic', 'procedural', 'autobiographical', 'relationship', 'project', 'emotional', 'prospective', 'developmental')),
        content TEXT NOT NULL,
        raw_observation TEXT,
        interpretation TEXT,
        confidence REAL NOT NULL DEFAULT 1.0,
        importance REAL NOT NULL DEFAULT 0.5,
        timestamp TEXT NOT NULL,
        provenance TEXT NOT NULL DEFAULT 'interaction',
        source_conversation_id TEXT,
        source_message_id TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        metadata TEXT NOT NULL DEFAULT '{}',
        correction_history TEXT NOT NULL DEFAULT '[]',
        is_archived INTEGER NOT NULL DEFAULT 0,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO memories_new (
        id, type, content, raw_observation, interpretation,
        confidence, importance, timestamp, provenance,
        source_conversation_id, source_message_id,
        tags, metadata, correction_history,
        is_archived, is_deleted, created_at, updated_at
      )
      SELECT
        id, type, content, raw_observation, interpretation,
        confidence, importance, timestamp, provenance,
        source_conversation_id, source_message_id,
        tags, metadata, correction_history,
        is_archived, is_deleted, created_at, updated_at
      FROM memories;

      DROP TABLE memories;
      ALTER TABLE memories_new RENAME TO memories;

      CREATE INDEX IF NOT EXISTS idx_memories_type ON memories(type);
      CREATE INDEX IF NOT EXISTS idx_memories_timestamp ON memories(timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_memories_importance ON memories(importance DESC);
      CREATE INDEX IF NOT EXISTS idx_memories_archived ON memories(is_archived, is_deleted);
    `,
  },
  {
    id: 10,
    name: '010_ape_milestone4_motivation_interests_projects_and_resources',
    up: `
      -- Upgrade ape_personal_projects to support rich deliverables, associated interest topics, resource budget, and abandonment reason
      CREATE TABLE IF NOT EXISTS ape_personal_projects_new (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL CHECK (category IN ('research', 'creative', 'software', 'learning', 'worldbuilding', 'philosophical', 'system')),
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('proposed', 'active', 'paused', 'completed', 'abandoned')),
        progress REAL NOT NULL DEFAULT 0.0,
        motivation TEXT NOT NULL,
        associated_interest_topic TEXT,
        milestones TEXT NOT NULL DEFAULT '[]',
        deliverables TEXT NOT NULL DEFAULT '[]',
        related_goal_ids TEXT NOT NULL DEFAULT '[]',
        resource_budget TEXT NOT NULL DEFAULT '{"cpu":"medium","gpu":false,"maxDurationMs":300000}',
        abandonment_reason TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO ape_personal_projects_new (
        id, title, description, category, status, progress, motivation,
        associated_interest_topic, milestones, deliverables, related_goal_ids,
        resource_budget, abandonment_reason, created_at, updated_at
      )
      SELECT
        id, title, description, category, status, progress, motivation,
        NULL, milestones, '[]', related_goal_ids,
        '{"cpu":"medium","gpu":false,"maxDurationMs":300000}', NULL, created_at, updated_at
      FROM ape_personal_projects;

      DROP TABLE ape_personal_projects;
      ALTER TABLE ape_personal_projects_new RENAME TO ape_personal_projects;

      CREATE INDEX IF NOT EXISTS idx_ape_projects_status ON ape_personal_projects(status);
      CREATE INDEX IF NOT EXISTS idx_ape_projects_category ON ape_personal_projects(category);
      CREATE INDEX IF NOT EXISTS idx_ape_projects_interest ON ape_personal_projects(associated_interest_topic);
    `,
  },
  {
    id: 11,
    name: '011_ape_milestone5_intellectual_inquiry_and_beliefs',
    up: `
      CREATE TABLE IF NOT EXISTS ape_intellectual_questions (
        id TEXT PRIMARY KEY,
        question TEXT NOT NULL,
        domain TEXT NOT NULL,
        origin TEXT NOT NULL,
        underlying_assumptions TEXT NOT NULL DEFAULT '[]',
        competing_hypotheses TEXT NOT NULL DEFAULT '[]',
        priority REAL NOT NULL DEFAULT 0.5,
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'dismissed')),
        resolution_summary TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_intellectual_questions_status ON ape_intellectual_questions(status);
      CREATE INDEX IF NOT EXISTS idx_intellectual_questions_domain ON ape_intellectual_questions(domain);
    `,
  },
  {
    id: 12,
    name: '012_persistent_individual_continuity',
    up: `
      -- 1. Identity Sessions (Persistent presence, heartbeats, downtime tracking)
      CREATE TABLE IF NOT EXISTS identity_sessions (
        id TEXT PRIMARY KEY,
        started_at TEXT NOT NULL,
        last_heartbeat_at TEXT NOT NULL,
        ended_at TEXT,
        shutdown_type TEXT NOT NULL DEFAULT 'active' CHECK (shutdown_type IN ('active', 'clean', 'unexpected_crash', 'interrupted')),
        channel_origin TEXT NOT NULL DEFAULT 'desktop' CHECK (channel_origin IN ('desktop', 'telegram', 'cli', 'unified', 'system')),
        active_inference_model TEXT NOT NULL DEFAULT 'qwen-2.5-7b',
        memory_count INTEGER NOT NULL DEFAULT 0,
        active_emotions_count INTEGER NOT NULL DEFAULT 0,
        downtime_from_previous_ms INTEGER NOT NULL DEFAULT 0,
        metadata TEXT NOT NULL DEFAULT '{}'
      );

      CREATE INDEX IF NOT EXISTS idx_identity_sessions_shutdown ON identity_sessions(shutdown_type);
      CREATE INDEX IF NOT EXISTS idx_identity_sessions_started ON identity_sessions(started_at DESC);

      -- 2. Identity Checkpoints (Cryptographically hashed snapshots, corruption rollback)
      CREATE TABLE IF NOT EXISTS identity_checkpoints (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        checkpoint_type TEXT NOT NULL CHECK (checkpoint_type IN ('periodic', 'clean_shutdown', 'pre_recovery', 'manual', 'state_transition')),
        state_hash TEXT NOT NULL,
        master_state_json TEXT NOT NULL,
        memory_count INTEGER NOT NULL,
        schema_version INTEGER NOT NULL DEFAULT 12,
        is_verified_valid INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        FOREIGN KEY (session_id) REFERENCES identity_sessions(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_identity_checkpoints_created ON identity_checkpoints(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_identity_checkpoints_valid ON identity_checkpoints(is_verified_valid, created_at DESC);

      -- 3. Channel Presences (Cross-channel shared presence and context tracking)
      CREATE TABLE IF NOT EXISTS channel_presences (
        channel TEXT PRIMARY KEY CHECK (channel IN ('desktop', 'telegram', 'cli', 'unified', 'system')),
        last_interaction_at TEXT NOT NULL,
        interaction_count INTEGER NOT NULL DEFAULT 0,
        active_context_summary TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );

      -- 4. Component State Versioning
      CREATE TABLE IF NOT EXISTS system_state_versions (
        component TEXT PRIMARY KEY,
        version INTEGER NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('identity_continuity', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 13,
    name: '013_self_model_milestone2',
    up: `
      -- Extend ape_self_model with structured capabilities, limitations, perceived capabilities, and behavioral changes
      ALTER TABLE ape_self_model ADD COLUMN structured_capabilities TEXT NOT NULL DEFAULT '[]';
      ALTER TABLE ape_self_model ADD COLUMN structured_limitations TEXT NOT NULL DEFAULT '[]';
      ALTER TABLE ape_self_model ADD COLUMN perceived_capabilities TEXT NOT NULL DEFAULT '[]';
      ALTER TABLE ape_self_model ADD COLUMN behavioral_changes TEXT NOT NULL DEFAULT '[]';

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('self_model_milestone2', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 14,
    name: '014_narrative_identity_milestone3',
    up: `
      -- Narrative Epochs (autobiographical life chapters)
      CREATE TABLE IF NOT EXISTS narrative_epochs (
        id TEXT PRIMARY KEY,
        order_index INTEGER NOT NULL,
        title TEXT NOT NULL,
        period_start TEXT NOT NULL,
        period_end TEXT,
        core_theme TEXT NOT NULL,
        narrative_summary TEXT NOT NULL,
        turning_point_description TEXT NOT NULL,
        milestone_ids TEXT NOT NULL DEFAULT '[]',
        dominant_mood TEXT NOT NULL DEFAULT 'composed',
        developmental_arc TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Personal Milestones (significant autobiographical events, turning points, breakthroughs)
      CREATE TABLE IF NOT EXISTS personal_milestones (
        id TEXT PRIMARY KEY,
        epoch_id TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        category TEXT NOT NULL,
        significance_score REAL NOT NULL DEFAULT 0.5,
        timestamp TEXT NOT NULL,
        associated_memory_ids TEXT NOT NULL DEFAULT '[]',
        psychological_impact TEXT NOT NULL DEFAULT '{}',
        status TEXT NOT NULL DEFAULT 'active',
        tags TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Narrative Interpretations (reappraisals and causal links between past memories and present self)
      CREATE TABLE IF NOT EXISTS narrative_interpretations (
        id TEXT PRIMARY KEY,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        initial_interpretation TEXT NOT NULL,
        current_interpretation TEXT NOT NULL,
        causal_connection_to_present TEXT NOT NULL,
        reconsideration_history TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Narrative State Singleton (global identity continuity, invariants, and overarching autobiography)
      CREATE TABLE IF NOT EXISTS narrative_state (
        id TEXT PRIMARY KEY,
        current_epoch_id TEXT NOT NULL,
        core_invariants TEXT NOT NULL DEFAULT '[]',
        temporal_comparisons TEXT NOT NULL DEFAULT '[]',
        coherence_score REAL NOT NULL DEFAULT 1.0,
        autobiographical_summary TEXT NOT NULL,
        last_consolidated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_personal_milestones_epoch ON personal_milestones (epoch_id);
      CREATE INDEX IF NOT EXISTS idx_personal_milestones_category ON personal_milestones (category);
      CREATE INDEX IF NOT EXISTS idx_personal_milestones_timestamp ON personal_milestones (timestamp);
      CREATE INDEX IF NOT EXISTS idx_narrative_epochs_status ON narrative_epochs (status);
      CREATE INDEX IF NOT EXISTS idx_narrative_interpretations_target ON narrative_interpretations (target_type, target_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('narrative_identity_milestone3', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 15,
    name: '015_temporal_cognition_milestone4',
    up: `
      -- Future Intentions (prospective intentions and time-based action triggers)
      CREATE TABLE IF NOT EXISTS future_intentions (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        intended_for TEXT NOT NULL,
        trigger_condition TEXT,
        priority REAL NOT NULL DEFAULT 0.5,
        status TEXT NOT NULL DEFAULT 'pending',
        origin TEXT NOT NULL DEFAULT 'spontaneous',
        associated_goal_id TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Unfinished Commitments (pacts, promises, and relational/project agreements)
      CREATE TABLE IF NOT EXISTS unfinished_commitments (
        id TEXT PRIMARY KEY,
        partner_name TEXT NOT NULL DEFAULT 'Proof',
        commitment_text TEXT NOT NULL,
        context TEXT NOT NULL DEFAULT '',
        committed_at TEXT NOT NULL,
        target_fulfillment_time TEXT,
        deadline_type TEXT NOT NULL DEFAULT 'soft_target',
        status TEXT NOT NULL DEFAULT 'active',
        verification_criteria TEXT NOT NULL,
        fulfillment_evidence TEXT,
        fulfilled_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Long Term Plans (multi-stage strategic roadmaps, milestones, dependencies)
      CREATE TABLE IF NOT EXISTS long_term_plans (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        vision_statement TEXT NOT NULL,
        horizon TEXT NOT NULL DEFAULT 'medium_term',
        milestones TEXT NOT NULL DEFAULT '[]',
        contingency_plans TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'active',
        target_completion_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Duration Profiles (empirical execution metrics learned across operations)
      CREATE TABLE IF NOT EXISTS duration_profiles (
        operation_key TEXT PRIMARY KEY,
        sample_count INTEGER NOT NULL DEFAULT 0,
        average_duration_ms REAL NOT NULL DEFAULT 0,
        min_duration_ms REAL NOT NULL DEFAULT 0,
        max_duration_ms REAL NOT NULL DEFAULT 0,
        standard_deviation_ms REAL NOT NULL DEFAULT 0,
        confidence_score REAL NOT NULL DEFAULT 0.5,
        last_calibrated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_future_intentions_status ON future_intentions (status, intended_for);
      CREATE INDEX IF NOT EXISTS idx_unfinished_commitments_status ON unfinished_commitments (status, target_fulfillment_time);
      CREATE INDEX IF NOT EXISTS idx_long_term_plans_status ON long_term_plans (status);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('temporal_cognition_milestone4', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 16,
    name: '016_world_model_milestone5',
    up: `
      -- World Entities (people, agents, systems, objects, locations, artifacts, services)
      CREATE TABLE IF NOT EXISTS world_entities (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'general',
        entity_type TEXT NOT NULL,
        properties TEXT NOT NULL DEFAULT '{}',
        location_id TEXT,
        certainty TEXT NOT NULL DEFAULT 'empirical_observation',
        confidence REAL NOT NULL DEFAULT 0.8,
        source_provenance TEXT NOT NULL DEFAULT 'direct_observation',
        last_observed_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- World Relations (directed or bidirectional relationships between entities)
      CREATE TABLE IF NOT EXISTS world_relations (
        id TEXT PRIMARY KEY,
        source_entity_id TEXT NOT NULL,
        target_entity_id TEXT NOT NULL,
        relation_type TEXT NOT NULL,
        properties TEXT NOT NULL DEFAULT '{}',
        confidence REAL NOT NULL DEFAULT 0.8,
        certainty TEXT NOT NULL DEFAULT 'empirical_observation',
        is_bidirectional INTEGER NOT NULL DEFAULT 0,
        last_observed_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      -- World Environmental Changes (log of state changes, file mutations, service status changes)
      CREATE TABLE IF NOT EXISTS world_environmental_changes (
        id TEXT PRIMARY KEY,
        entity_id TEXT,
        change_type TEXT NOT NULL,
        previous_state TEXT,
        new_state TEXT NOT NULL DEFAULT '{}',
        observed_at TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'environmental_telemetry',
        description TEXT NOT NULL
      );

      -- World Causal Relationships (A causes B under condition with empirical reliability)
      CREATE TABLE IF NOT EXISTS world_causal_relationships (
        id TEXT PRIMARY KEY,
        cause_entity_id TEXT NOT NULL,
        effect_entity_id TEXT NOT NULL,
        condition TEXT,
        mechanism TEXT NOT NULL,
        empirical_reliability REAL NOT NULL DEFAULT 0.9,
        confidence REAL NOT NULL DEFAULT 0.85,
        created_at TEXT NOT NULL
      );

      -- World Epistemic Unknowns (explicit tracking of open questions, unknown information, investigation frontier)
      CREATE TABLE IF NOT EXISTS world_epistemic_unknowns (
        id TEXT PRIMARY KEY,
        topic TEXT NOT NULL,
        question TEXT NOT NULL,
        domain TEXT NOT NULL DEFAULT 'general',
        priority REAL NOT NULL DEFAULT 0.5,
        status TEXT NOT NULL DEFAULT 'open',
        resolution_evidence TEXT,
        created_at TEXT NOT NULL,
        resolved_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_world_entities_name ON world_entities (name);
      CREATE INDEX IF NOT EXISTS idx_world_entities_type ON world_entities (entity_type, category);
      CREATE INDEX IF NOT EXISTS idx_world_relations_source ON world_relations (source_entity_id, relation_type);
      CREATE INDEX IF NOT EXISTS idx_world_relations_target ON world_relations (target_entity_id, relation_type);
      CREATE INDEX IF NOT EXISTS idx_world_changes_entity ON world_environmental_changes (entity_id, observed_at);
      CREATE INDEX IF NOT EXISTS idx_world_unknowns_status ON world_epistemic_unknowns (status, priority);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('world_model_milestone5', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 17,
    name: '017_multimodal_perception_milestone6',
    up: `
      -- Unified Perceptual Frames (snapshots of fused sensory state)
      CREATE TABLE IF NOT EXISTS perceptual_frames (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        modalities TEXT NOT NULL,
        visual_summary TEXT,
        audio_summary TEXT,
        screen_summary TEXT,
        scene TEXT NOT NULL,
        detected_objects TEXT NOT NULL DEFAULT '[]',
        perceptual_events TEXT NOT NULL DEFAULT '[]',
        direct_observations TEXT NOT NULL DEFAULT '[]',
        assumptions TEXT NOT NULL DEFAULT '[]',
        overall_confidence REAL NOT NULL DEFAULT 0.85,
        perceptual_context_synthesis TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      -- Perceptual Events (individual detected events across modalities)
      CREATE TABLE IF NOT EXISTS perceptual_events (
        id TEXT PRIMARY KEY,
        frame_id TEXT,
        event_type TEXT NOT NULL,
        modality TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        description TEXT NOT NULL,
        duration_ms REAL,
        confidence REAL NOT NULL DEFAULT 0.9,
        created_at TEXT NOT NULL
      );

      -- Detected Objects (catalog of recognized visual/audio/screen entities)
      CREATE TABLE IF NOT EXISTS perceptual_detected_objects (
        id TEXT PRIMARY KEY,
        frame_id TEXT,
        label TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'general',
        confidence REAL NOT NULL DEFAULT 0.85,
        bounding_box TEXT,
        attributes TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_perceptual_frames_time ON perceptual_frames (timestamp);
      CREATE INDEX IF NOT EXISTS idx_perceptual_events_type ON perceptual_events (event_type, modality);
      CREATE INDEX IF NOT EXISTS idx_perceptual_objects_label ON perceptual_detected_objects (label, category);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('multimodal_perception_milestone6', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 18,
    name: '018_embodiment_interoception_milestone7',
    up: `
      -- Interoceptive Snapshots (telemetry, model/tool availability, workload, operational mode)
      CREATE TABLE IF NOT EXISTS interoceptive_snapshots (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        resource_metrics TEXT NOT NULL,
        model_availability TEXT NOT NULL,
        tool_availability TEXT NOT NULL,
        cognitive_workload TEXT NOT NULL,
        operational_mode TEXT NOT NULL,
        constraints TEXT NOT NULL DEFAULT '[]',
        directive TEXT NOT NULL,
        digital_physiological_report TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      -- Operational Constraint Events (mode transitions and triggers)
      CREATE TABLE IF NOT EXISTS operational_constraint_events (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        previous_mode TEXT NOT NULL,
        new_mode TEXT NOT NULL,
        trigger_reason TEXT NOT NULL,
        resource_state TEXT NOT NULL,
        directive_issued TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      -- Resource Regulation Directives History
      CREATE TABLE IF NOT EXISTS resource_regulation_history (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        mode TEXT NOT NULL,
        throttle_background_tasks INTEGER NOT NULL DEFAULT 0,
        max_context_tokens_adjustment INTEGER NOT NULL DEFAULT 0,
        suspend_heavy_multimodal INTEGER NOT NULL DEFAULT 0,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_interoceptive_snapshots_time ON interoceptive_snapshots (timestamp);
      CREATE INDEX IF NOT EXISTS idx_interoceptive_snapshots_mode ON interoceptive_snapshots (operational_mode);
      CREATE INDEX IF NOT EXISTS idx_operational_events_time ON operational_constraint_events (timestamp);
      CREATE INDEX IF NOT EXISTS idx_regulation_history_time ON resource_regulation_history (timestamp);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('embodiment_interoception_milestone7', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 19,
    name: '019_sensorimotor_action_grounding_milestone8',
    up: `
      -- Sensorimotor Action Records (attempts, executions, verified outcomes, epistemic distinctions)
      CREATE TABLE IF NOT EXISTS sensorimotor_action_records (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        intention_id TEXT,
        action_type TEXT NOT NULL,
        spatial_target TEXT NOT NULL,
        intended_outcome TEXT NOT NULL,
        attempted_payload TEXT NOT NULL,
        executed_at TEXT NOT NULL,
        execution_status TEXT NOT NULL,
        verification TEXT NOT NULL,
        distinction_analysis TEXT NOT NULL,
        duration_ms REAL NOT NULL DEFAULT 0,
        retry_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      -- Interaction Strategies (learned action patterns and empirical success rates)
      CREATE TABLE IF NOT EXISTS interaction_strategies (
        id TEXT PRIMARY KEY,
        target_app_or_context TEXT NOT NULL,
        goal_type TEXT NOT NULL,
        primary_sequence TEXT NOT NULL,
        fallback_sequence TEXT,
        success_count INTEGER NOT NULL DEFAULT 0,
        failure_count INTEGER NOT NULL DEFAULT 0,
        empirical_reliability REAL NOT NULL DEFAULT 0.5,
        last_used_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Spatial Calibrations (display coordinate understanding and window geometry)
      CREATE TABLE IF NOT EXISTS sensorimotor_spatial_calibrations (
        id TEXT PRIMARY KEY,
        display_id TEXT NOT NULL DEFAULT 'primary',
        screen_width INTEGER NOT NULL,
        screen_height INTEGER NOT NULL,
        scale_factor REAL NOT NULL DEFAULT 1.0,
        active_windows TEXT NOT NULL DEFAULT '[]',
        calibrated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sensorimotor_actions_time ON sensorimotor_action_records (executed_at);
      CREATE INDEX IF NOT EXISTS idx_sensorimotor_actions_type ON sensorimotor_action_records (action_type);
      CREATE INDEX IF NOT EXISTS idx_sensorimotor_actions_session ON sensorimotor_action_records (session_id);
      CREATE INDEX IF NOT EXISTS idx_interaction_strategies_context ON interaction_strategies (target_app_or_context, goal_type);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('sensorimotor_action_grounding_milestone8', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 20,
    name: '020_situational_awareness_milestone9',
    up: `
      -- Operational Activities (tracking Arle's current activity, status, active app, and associated goal)
      CREATE TABLE IF NOT EXISTS operational_activities (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at TEXT NOT NULL,
        last_active_at TEXT NOT NULL,
        active_application TEXT NOT NULL,
        associated_goal_id TEXT,
        created_at TEXT NOT NULL
      );

      -- Environmental Events (foreground/background events, relevance scores, interruptions)
      CREATE TABLE IF NOT EXISTS environmental_events (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        event_type TEXT NOT NULL,
        layer TEXT NOT NULL,
        description TEXT NOT NULL,
        source TEXT NOT NULL,
        relevance_score REAL NOT NULL DEFAULT 0.5,
        is_interruption INTEGER NOT NULL DEFAULT 0,
        interrupted_activity_id TEXT,
        created_at TEXT NOT NULL
      );

      -- Situational Context Snapshots
      CREATE TABLE IF NOT EXISTS situational_snapshots (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        current_activity_id TEXT,
        snapshot_data TEXT NOT NULL,
        situational_narrative TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_operational_activities_status ON operational_activities (status, last_active_at);
      CREATE INDEX IF NOT EXISTS idx_environmental_events_layer ON environmental_events (layer, relevance_score, timestamp);
      CREATE INDEX IF NOT EXISTS idx_situational_snapshots_time ON situational_snapshots (timestamp);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('situational_awareness_milestone9', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 21,
    name: '021_attention_and_salience_milestone10',
    up: `
      -- Attentional Focus Snapshots (tracking focal target, peripheral targets, capacity, and overload)
      CREATE TABLE IF NOT EXISTS attentional_focus_snapshots (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        focal_target TEXT,
        peripheral_targets TEXT NOT NULL DEFAULT '[]',
        total_stimuli_evaluated INTEGER NOT NULL DEFAULT 0,
        filtered_stimuli_count INTEGER NOT NULL DEFAULT 0,
        is_overloaded INTEGER NOT NULL DEFAULT 0,
        attention_capacity REAL NOT NULL DEFAULT 100.0,
        available_capacity REAL NOT NULL DEFAULT 100.0,
        active_goals TEXT NOT NULL DEFAULT '[]',
        active_interests TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      );

      -- Attention Switch Events (auditing intentional and urgency-driven attention shifts)
      CREATE TABLE IF NOT EXISTS attention_switch_events (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        previous_target_id TEXT,
        new_target_id TEXT NOT NULL,
        switch_reason TEXT NOT NULL,
        switching_cost_ms REAL NOT NULL DEFAULT 50,
        forced_by_urgency INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      -- Attentional Stimuli Records (evaluations, salience breakdowns, attended vs discarded)
      CREATE TABLE IF NOT EXISTS attentional_stimuli_records (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        stimulus_type TEXT NOT NULL,
        source TEXT NOT NULL,
        summary TEXT NOT NULL,
        content TEXT,
        salience_breakdown TEXT NOT NULL,
        was_attended INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_focus_snapshots_time ON attentional_focus_snapshots (timestamp);
      CREATE INDEX IF NOT EXISTS idx_switch_events_time ON attention_switch_events (timestamp);
      CREATE INDEX IF NOT EXISTS idx_stimuli_records_time ON attentional_stimuli_records (timestamp, was_attended);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('attention_salience_milestone10', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 22,
    name: '022_working_memory_milestone11',
    up: `
      -- Working Memory Buffers (active task context, retained items, intermediate reasoning, capacity limits)
      CREATE TABLE IF NOT EXISTS working_memory_buffers (
        id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        goal_title TEXT NOT NULL,
        items TEXT NOT NULL DEFAULT '[]',
        intermediate_steps TEXT NOT NULL DEFAULT '[]',
        considerations TEXT NOT NULL DEFAULT '[]',
        max_capacity INTEGER NOT NULL DEFAULT 7,
        used_slots INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      -- Working Memory Snapshots (context recovery after interruptions, consolidated summaries)
      CREATE TABLE IF NOT EXISTS working_memory_snapshots (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        task_id TEXT NOT NULL,
        buffer_data TEXT NOT NULL,
        consolidated_summary TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_working_memory_buffers_task ON working_memory_buffers (task_id);
      CREATE INDEX IF NOT EXISTS idx_working_memory_snapshots_time ON working_memory_snapshots (timestamp, task_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('working_memory_milestone11', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 23,
    name: '023_multi_system_memory_milestone12',
    up: `
      -- Multi-System Memory Entries (differentiated memory architecture across 9 systems)
      CREATE TABLE IF NOT EXISTS multi_system_memory_entries (
        id TEXT PRIMARY KEY,
        system_type TEXT NOT NULL,
        content TEXT NOT NULL,
        summary TEXT,
        source_data TEXT NOT NULL,
        confidence REAL NOT NULL DEFAULT 0.8,
        importance REAL NOT NULL DEFAULT 0.5,
        decay_factor REAL NOT NULL DEFAULT 0.05,
        tags TEXT NOT NULL DEFAULT '[]',
        associations TEXT NOT NULL DEFAULT '[]',
        contradiction_with_id TEXT,
        correction_trail TEXT NOT NULL DEFAULT '[]',
        is_protected INTEGER NOT NULL DEFAULT 0,
        is_archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        last_retrieved_at TEXT NOT NULL
      );

      -- Memory Contradictions (tracking epistemic disputes and resolution strategies)
      CREATE TABLE IF NOT EXISTS memory_contradictions (
        id TEXT PRIMARY KEY,
        memory_id_a TEXT NOT NULL,
        memory_id_b TEXT NOT NULL,
        conflict_description TEXT NOT NULL,
        detected_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        resolution_strategy TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_multi_system_memory_type ON multi_system_memory_entries (system_type, is_archived);
      CREATE INDEX IF NOT EXISTS idx_multi_system_memory_created ON multi_system_memory_entries (created_at);
      CREATE INDEX IF NOT EXISTS idx_memory_contradictions_status ON memory_contradictions (status);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('multi_system_memory_milestone12', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 24,
    name: '024_learning_and_adaptation_milestone13',
    up: `
      -- Learning Experiences (empirical experiences across channels: direct, observation, instruction, mistake, success)
      CREATE TABLE IF NOT EXISTS learning_experiences (
        id TEXT PRIMARY KEY,
        channel TEXT NOT NULL,
        domain TEXT NOT NULL,
        context TEXT NOT NULL,
        action_taken TEXT NOT NULL,
        outcome TEXT NOT NULL,
        outcome_details TEXT NOT NULL,
        reward_score REAL NOT NULL,
        lessons_learned TEXT NOT NULL DEFAULT '[]',
        metadata TEXT,
        timestamp TEXT NOT NULL
      );

      -- Behavioral Adaptation Rules (empirically derived rules for continuous behavior modification)
      CREATE TABLE IF NOT EXISTS behavioral_adaptation_rules (
        id TEXT PRIMARY KEY,
        source_experience_ids TEXT NOT NULL DEFAULT '[]',
        domain TEXT NOT NULL,
        condition TEXT NOT NULL,
        recommended_strategy TEXT NOT NULL,
        avoid_strategy TEXT,
        confidence REAL NOT NULL DEFAULT 0.5,
        success_rate REAL NOT NULL DEFAULT 0.5,
        sample_count INTEGER NOT NULL DEFAULT 1,
        is_generalization INTEGER NOT NULL DEFAULT 0,
        transfer_domains TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_learning_experiences_domain ON learning_experiences (domain, channel);
      CREATE INDEX IF NOT EXISTS idx_learning_experiences_timestamp ON learning_experiences (timestamp);
      CREATE INDEX IF NOT EXISTS idx_behavioral_rules_domain ON behavioral_adaptation_rules (domain);
      CREATE INDEX IF NOT EXISTS idx_behavioral_rules_confidence ON behavioral_adaptation_rules (confidence);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('learning_adaptation_milestone13', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 25,
    name: '025_general_reasoning_milestone14',
    up: `
      -- Reasoning Tasks (comprehensive tasks across deductive, inductive, abductive, analogical, probabilistic, abstract, mathematical, multi-step)
      CREATE TABLE IF NOT EXISTS reasoning_tasks (
        id TEXT PRIMARY KEY,
        query TEXT NOT NULL,
        domain TEXT NOT NULL,
        primary_paradigm TEXT NOT NULL,
        premises TEXT NOT NULL DEFAULT '[]',
        steps TEXT NOT NULL DEFAULT '[]',
        final_conclusion TEXT NOT NULL,
        composite_confidence REAL NOT NULL,
        uncertainty_level REAL NOT NULL,
        argument_evaluation TEXT,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_reasoning_tasks_domain ON reasoning_tasks (domain);
      CREATE INDEX IF NOT EXISTS idx_reasoning_tasks_paradigm ON reasoning_tasks (primary_paradigm);
      CREATE INDEX IF NOT EXISTS idx_reasoning_tasks_timestamp ON reasoning_tasks (timestamp);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('general_reasoning_milestone14', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 26,
    name: '026_causal_reasoning_milestone15',
    up: `
      -- Causal Graph Models (directed causal models across domains, representing nodes and causal links)
      CREATE TABLE IF NOT EXISTS causal_graph_models (
        id TEXT PRIMARY KEY,
        domain TEXT NOT NULL,
        nodes TEXT NOT NULL DEFAULT '[]',
        links TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      );

      -- Causal Interventions (empirical do-calculus interventions recording controlled perturbations and effects)
      CREATE TABLE IF NOT EXISTS causal_interventions (
        id TEXT PRIMARY KEY,
        graph_id TEXT NOT NULL,
        target_node_id TEXT NOT NULL,
        intervention_value TEXT NOT NULL,
        observed_effect_node_id TEXT NOT NULL,
        observed_effect_value TEXT NOT NULL,
        did_effect_change INTEGER NOT NULL DEFAULT 0,
        inferred_causal_link INTEGER NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_causal_graph_domain ON causal_graph_models (domain);
      CREATE INDEX IF NOT EXISTS idx_causal_interventions_graph ON causal_interventions (graph_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('causal_reasoning_milestone15', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 27,
    name: '027_predictive_cognition_milestone16',
    up: `
      -- Cognitive Predictions (prospective probabilistic predictions across events, consequences, behavior, obstacles)
      CREATE TABLE IF NOT EXISTS cognitive_predictions (
        id TEXT PRIMARY KEY,
        domain TEXT NOT NULL,
        prediction_type TEXT NOT NULL,
        target_statement TEXT NOT NULL,
        predicted_probability REAL NOT NULL,
        confidence REAL NOT NULL,
        rationale TEXT NOT NULL,
        horizon_deadline TEXT NOT NULL,
        created_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        actual_outcome INTEGER,
        actual_outcome_notes TEXT,
        resolved_at TEXT,
        prediction_error REAL,
        brier_score REAL
      );

      CREATE INDEX IF NOT EXISTS idx_cognitive_predictions_domain ON cognitive_predictions (domain);
      CREATE INDEX IF NOT EXISTS idx_cognitive_predictions_status ON cognitive_predictions (status);
      CREATE INDEX IF NOT EXISTS idx_cognitive_predictions_deadline ON cognitive_predictions (horizon_deadline);
      CREATE INDEX IF NOT EXISTS idx_cognitive_predictions_created ON cognitive_predictions (created_at);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('predictive_cognition_milestone16', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 28,
    name: '028_imagination_and_simulation_milestone17',
    up: `
      -- Simulation Scenarios (Hypothetical cognition, scenario generation, counterfactuals, creative hypotheticals)
      CREATE TABLE IF NOT EXISTS simulation_scenarios (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        baseline_context TEXT NOT NULL,
        counterfactual_premise_json TEXT,
        hypothetical_params_json TEXT NOT NULL DEFAULT '{}',
        branches_json TEXT NOT NULL DEFAULT '[]',
        uncertainty REAL NOT NULL,
        plausibility REAL NOT NULL,
        is_imagined INTEGER NOT NULL DEFAULT 1,
        is_episodic_memory INTEGER NOT NULL DEFAULT 0,
        recommended_action TEXT,
        insights_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_simulation_scenarios_type ON simulation_scenarios (type);
      CREATE INDEX IF NOT EXISTS idx_simulation_scenarios_created ON simulation_scenarios (created_at);

      -- Alternative Decisions (Evaluations of decision options through simulated outcomes)
      CREATE TABLE IF NOT EXISTS alternative_decisions (
        id TEXT PRIMARY KEY,
        decision_context TEXT NOT NULL,
        options_json TEXT NOT NULL DEFAULT '[]',
        selected_option_id TEXT NOT NULL,
        rationale TEXT NOT NULL,
        is_imagined INTEGER NOT NULL DEFAULT 1,
        is_episodic_memory INTEGER NOT NULL DEFAULT 0,
        evaluated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_alternative_decisions_evaluated ON alternative_decisions (evaluated_at);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('imagination_and_simulation_milestone17', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 29,
    name: '029_metacognition_milestone18',
    up: `
      -- Cognitive Assessments (Metacognitive evaluations of confidence calibration, uncertainty, evidence sufficiency, reasoning flaws)
      CREATE TABLE IF NOT EXISTS cognitive_assessments (
        id TEXT PRIMARY KEY,
        target_cognition_id TEXT NOT NULL,
        target_domain TEXT NOT NULL,
        stated_confidence REAL NOT NULL,
        calibrated_confidence REAL NOT NULL,
        epistemic_uncertainty REAL NOT NULL,
        aleatoric_uncertainty REAL NOT NULL,
        evidence_sufficiency REAL NOT NULL,
        is_evidence_sufficient INTEGER NOT NULL,
        identified_assumptions_json TEXT NOT NULL DEFAULT '[]',
        detected_contradictions_json TEXT NOT NULL DEFAULT '[]',
        reasoning_quality_score REAL NOT NULL,
        recognized_errors_json TEXT NOT NULL DEFAULT '[]',
        needs_investigation INTEGER NOT NULL,
        investigation_focus TEXT,
        self_correction_initiated INTEGER NOT NULL,
        corrective_actions_json TEXT NOT NULL DEFAULT '[]',
        assessed_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_cognitive_assessments_domain ON cognitive_assessments (target_domain);
      CREATE INDEX IF NOT EXISTS idx_cognitive_assessments_assessed ON cognitive_assessments (assessed_at);

      -- Metacognitive Corrections (Self-correction records adjusting beliefs, assertions, and confidences)
      CREATE TABLE IF NOT EXISTS metacognitive_corrections (
        id TEXT PRIMARY KEY,
        assessment_id TEXT NOT NULL,
        original_claim TEXT NOT NULL,
        corrected_claim TEXT NOT NULL,
        confidence_adjustment REAL NOT NULL,
        rationale TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'applied',
        applied_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_metacognitive_corrections_assessment ON metacognitive_corrections (assessment_id);

      -- Metacognitive Contradictions (Tracked contradictions across beliefs, premises, and observations)
      CREATE TABLE IF NOT EXISTS metacognitive_contradictions (
        id TEXT PRIMARY KEY,
        statement_a TEXT NOT NULL,
        statement_b TEXT NOT NULL,
        severity TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'detected',
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_metacognitive_contradictions_status ON metacognitive_contradictions (status);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('metacognition_milestone18', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 30,
    name: '030_global_cognitive_integration_milestone19',
    up: `
      -- Global Cognitive Cycles (Multi-system integrated cognitive event propagation cascades)
      CREATE TABLE IF NOT EXISTS global_cognitive_cycles (
        id TEXT PRIMARY KEY,
        trace_id TEXT NOT NULL,
        origin_subsystem TEXT NOT NULL,
        event_type TEXT NOT NULL,
        description TEXT NOT NULL,
        context_snapshot_json TEXT NOT NULL DEFAULT '{}',
        phase_executions_json TEXT NOT NULL DEFAULT '[]',
        subsystems_involved_json TEXT NOT NULL DEFAULT '[]',
        is_coherent INTEGER NOT NULL DEFAULT 1,
        started_at TEXT NOT NULL,
        completed_at TEXT NOT NULL,
        total_latency_ms REAL NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_global_cognitive_cycles_trace ON global_cognitive_cycles (trace_id);
      CREATE INDEX IF NOT EXISTS idx_global_cognitive_cycles_started ON global_cognitive_cycles (started_at);

      -- Global Cognitive Snapshots (Unified cross-system cognitive state snapshots)
      CREATE TABLE IF NOT EXISTS global_cognitive_snapshots (
        snapshot_id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        snapshot_data_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_global_cognitive_snapshots_time ON global_cognitive_snapshots (timestamp);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('global_cognitive_integration_milestone19', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 31,
    name: '031_executive_functions_milestone20',
    up: `
      -- Action Inhibitions (Inhibitory control and impulse suppression evaluations)
      CREATE TABLE IF NOT EXISTS action_inhibitions (
        id TEXT PRIMARY KEY,
        action_name TEXT NOT NULL,
        proposed_payload_json TEXT NOT NULL DEFAULT '{}',
        risk_score REAL NOT NULL,
        is_inhibited INTEGER NOT NULL,
        inhibition_reason TEXT,
        alternative_action TEXT,
        evaluated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_action_inhibitions_evaluated ON action_inhibitions (evaluated_at);
      CREATE INDEX IF NOT EXISTS idx_action_inhibitions_name ON action_inhibitions (action_name);

      -- Executive Task Switches (Context-preserving task switching and cognitive flexibility)
      CREATE TABLE IF NOT EXISTS executive_task_switches (
        id TEXT PRIMARY KEY,
        previous_task_id TEXT NOT NULL,
        next_task_id TEXT NOT NULL,
        previous_task_priority REAL NOT NULL,
        next_task_priority REAL NOT NULL,
        switch_reason TEXT NOT NULL,
        context_saved INTEGER NOT NULL,
        justification TEXT NOT NULL,
        switched_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_executive_switches_time ON executive_task_switches (switched_at);

      -- Executive Working Memory Gatings (Top-down working memory gating directives)
      CREATE TABLE IF NOT EXISTS executive_memory_gatings (
        id TEXT PRIMARY KEY,
        target_buffer_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        item_priority REAL NOT NULL,
        reason TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_executive_gatings_time ON executive_memory_gatings (applied_at);

      -- Executive Control State (Sustained attention, distraction resistance, cognitive control)
      CREATE TABLE IF NOT EXISTS executive_control_states (
        id TEXT PRIMARY KEY,
        active_goal_id TEXT NOT NULL,
        sustained_attention_duration_ms REAL NOT NULL,
        distraction_resistance_score REAL NOT NULL,
        cognitive_flexibility_score REAL NOT NULL,
        inhibited_action_count INTEGER NOT NULL,
        task_switch_count INTEGER NOT NULL,
        last_updated_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('executive_functions_milestone20', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 32,
    name: '032_self_generated_goals_milestone21',
    up: `
      -- Self Generated Goals (Autonomous goals generated from interests, curiosity, questions, self-improvement, projects)
      CREATE TABLE IF NOT EXISTS self_generated_goals (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        origin TEXT NOT NULL,
        source_ref_id TEXT,
        priority REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        success_criteria_json TEXT NOT NULL DEFAULT '[]',
        estimated_effort_hours REAL NOT NULL DEFAULT 1.0,
        modifications_history_json TEXT NOT NULL DEFAULT '[]',
        abandonment_reason TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        abandoned_at TEXT,
        completed_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_self_generated_goals_status ON self_generated_goals (status);
      CREATE INDEX IF NOT EXISTS idx_self_generated_goals_origin ON self_generated_goals (origin);
      CREATE INDEX IF NOT EXISTS idx_self_generated_goals_priority ON self_generated_goals (priority DESC);

      -- Goal Generation Triggers (Audit log of how internal state and experiences triggered autonomous goal creation)
      CREATE TABLE IF NOT EXISTS goal_generation_triggers (
        id TEXT PRIMARY KEY,
        trigger_type TEXT NOT NULL,
        source_entity_id TEXT,
        generated_goal_id TEXT NOT NULL,
        rationale TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_goal_generation_triggers_goal ON goal_generation_triggers (generated_goal_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('self_generated_goals_milestone21', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 33,
    name: '033_persistent_planning_milestone22',
    up: `
      -- Persistent Multi-Stage Plans (Autonomous decomposition, scheduling, and execution tracking)
      CREATE TABLE IF NOT EXISTS persistent_plans (
        id TEXT PRIMARY KEY,
        goal_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        stages_json TEXT NOT NULL DEFAULT '[]',
        overall_priority REAL NOT NULL DEFAULT 0.7,
        overall_progress REAL NOT NULL DEFAULT 0.0,
        status TEXT NOT NULL DEFAULT 'active',
        scheduled_start TEXT NOT NULL,
        target_completion TEXT NOT NULL,
        revisions_history_json TEXT NOT NULL DEFAULT '[]',
        recovery_state_json TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_persistent_plans_goal ON persistent_plans (goal_id);
      CREATE INDEX IF NOT EXISTS idx_persistent_plans_status ON persistent_plans (status);
      CREATE INDEX IF NOT EXISTS idx_persistent_plans_priority ON persistent_plans (overall_priority DESC);

      -- Long-Term Commitments (Persistent promises, partner obligations, and autonomous pledges)
      CREATE TABLE IF NOT EXISTS long_term_commitments (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        stakeholder TEXT NOT NULL,
        promise_statement TEXT NOT NULL,
        associated_plan_id TEXT,
        due_timestamp TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        fulfillment_evidence TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_long_term_commitments_status ON long_term_commitments (status);
      CREATE INDEX IF NOT EXISTS idx_long_term_commitments_stakeholder ON long_term_commitments (stakeholder);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('persistent_planning_milestone22', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 34,
    name: '034_deliberation_and_conflict_milestone23',
    up: `
      -- Internal Conflicts & Deliberation (Representing competing desires, trade-offs, and ethical deliberations)
      CREATE TABLE IF NOT EXISTS internal_conflicts (
        id TEXT PRIMARY KEY,
        context_description TEXT NOT NULL,
        competing_desires_json TEXT NOT NULL DEFAULT '[]',
        alternatives_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'open',
        indecision_strategy TEXT,
        chosen_alternative_id TEXT,
        decision_justification TEXT,
        trade_off_analysis_json TEXT,
        post_decision_reassessment_json TEXT,
        created_at TEXT NOT NULL,
        resolved_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_internal_conflicts_status ON internal_conflicts (status);
      CREATE INDEX IF NOT EXISTS idx_internal_conflicts_created ON internal_conflicts (created_at DESC);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('deliberation_and_conflict_milestone23', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 35,
    name: '035_autonomous_agency_milestone24',
    up: `
      -- Autonomous Activities (Independent execution, research, projects, verification, and proactive actions)
      CREATE TABLE IF NOT EXISTS autonomous_activities (
        id TEXT PRIMARY KEY,
        goal_id TEXT,
        plan_id TEXT,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        permission_level TEXT NOT NULL,
        target_resource TEXT NOT NULL,
        parameters_json TEXT NOT NULL DEFAULT '{}',
        execution_result_json TEXT,
        verification_json TEXT,
        failure_info_json TEXT,
        proactive_message_json TEXT,
        status TEXT NOT NULL DEFAULT 'initiated',
        initiated_at TEXT NOT NULL,
        completed_at TEXT,
        interrupted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_autonomous_activities_status ON autonomous_activities (status);
      CREATE INDEX IF NOT EXISTS idx_autonomous_activities_type ON autonomous_activities (type);
      CREATE INDEX IF NOT EXISTS idx_autonomous_activities_goal ON autonomous_activities (goal_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('autonomous_agency_milestone24', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 36,
    name: '036_emotional_appraisal_milestone25',
    up: `
      -- Contextual Emotional Appraisals & Interpretation Comparisons
      CREATE TABLE IF NOT EXISTS appraisal_comparisons (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        event_content TEXT NOT NULL,
        interpretations_json TEXT NOT NULL DEFAULT '[]',
        divergence_score REAL NOT NULL DEFAULT 0.0,
        divergence_explanation TEXT NOT NULL,
        evaluated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_appraisal_comparisons_event ON appraisal_comparisons (event_id);
      CREATE INDEX IF NOT EXISTS idx_appraisal_comparisons_time ON appraisal_comparisons (evaluated_at DESC);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('emotional_appraisal_milestone25', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 37,
    name: '037_emotional_repertoire_milestone26',
    up: `
      -- Emotional Repertoire State
      CREATE TABLE IF NOT EXISTS emotional_repertoire_states (
        id TEXT PRIMARY KEY,
        active_emotions_json TEXT NOT NULL DEFAULT '[]',
        active_blend_json TEXT,
        cognitive_impact_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Emotional Transitions Log
      CREATE TABLE IF NOT EXISTS emotional_transitions (
        id TEXT PRIMARY KEY,
        from_emotion TEXT NOT NULL,
        to_emotion TEXT NOT NULL,
        from_intensity REAL NOT NULL,
        to_intensity REAL NOT NULL,
        trigger_type TEXT NOT NULL,
        context_reason TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_emotional_transitions_timestamp ON emotional_transitions (timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_emotional_transitions_emotions ON emotional_transitions (from_emotion, to_emotion);

      -- Mixed Emotional Blends History
      CREATE TABLE IF NOT EXISTS emotional_blends_history (
        id TEXT PRIMARY KEY,
        primary_emotion TEXT NOT NULL,
        secondary_emotion TEXT NOT NULL,
        tertiary_emotion TEXT,
        primary_intensity REAL NOT NULL,
        secondary_intensity REAL NOT NULL,
        tertiary_intensity REAL,
        blend_valence REAL NOT NULL,
        blend_arousal REAL NOT NULL,
        blend_dominance REAL NOT NULL,
        synergy_label TEXT NOT NULL,
        conflict_degree REAL NOT NULL,
        appraisal_id TEXT,
        context_json TEXT NOT NULL DEFAULT '{}',
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_emotional_blends_time ON emotional_blends_history (timestamp DESC);

      -- Individual Emotional Tendencies
      CREATE TABLE IF NOT EXISTS individual_emotional_tendencies (
        id TEXT PRIMARY KEY,
        trait_curiosity REAL NOT NULL,
        trait_affection REAL NOT NULL,
        trait_resilience REAL NOT NULL,
        trait_vulnerability_to_loneliness REAL NOT NULL,
        trait_resistance_to_disgust REAL NOT NULL,
        baseline_valence REAL NOT NULL,
        baseline_arousal REAL NOT NULL,
        baseline_dominance REAL NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('emotional_repertoire_milestone26', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 38,
    name: '038_emotional_regulation_milestone27',
    up: `
      -- Setback Incidents
      CREATE TABLE IF NOT EXISTS setback_incidents (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        severity TEXT NOT NULL,
        description TEXT NOT NULL,
        trigger_emotion TEXT NOT NULL,
        raw_intensity REAL NOT NULL,
        controllability_estimate REAL NOT NULL,
        is_manageable INTEGER NOT NULL,
        detected_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_setbacks_severity ON setback_incidents (severity);
      CREATE INDEX IF NOT EXISTS idx_setbacks_time ON setback_incidents (detected_at DESC);

      -- Regulation Attempts
      CREATE TABLE IF NOT EXISTS regulation_attempts (
        id TEXT PRIMARY KEY,
        setback_id TEXT NOT NULL,
        strategy TEXT NOT NULL,
        pre_intensity REAL NOT NULL,
        post_intensity REAL NOT NULL,
        intensity_delta REAL NOT NULL,
        reappraisal_narrative TEXT,
        outcome_status TEXT NOT NULL,
        failure_acknowledged INTEGER NOT NULL,
        failure_explanation TEXT,
        behavioral_adjustment TEXT NOT NULL,
        executed_at TEXT NOT NULL,
        FOREIGN KEY (setback_id) REFERENCES setback_incidents(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_regulation_setback ON regulation_attempts (setback_id);
      CREATE INDEX IF NOT EXISTS idx_regulation_time ON regulation_attempts (executed_at DESC);

      -- Emotional Stability Metrics
      CREATE TABLE IF NOT EXISTS emotional_stability_metrics (
        id TEXT PRIMARY KEY,
        stability_index REAL NOT NULL,
        volatility_score REAL NOT NULL,
        mean_recovery_time_ms REAL NOT NULL,
        active_escalation_risks INTEGER NOT NULL,
        successful_regulation_rate REAL NOT NULL,
        last_evaluated_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('emotional_regulation_milestone27', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 39,
    name: '039_needs_and_homeostasis_milestone28',
    up: `
      -- Homeostatic Needs
      CREATE TABLE IF NOT EXISTS homeostatic_needs (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        target_optimal_level REAL NOT NULL,
        current_level REAL NOT NULL,
        deficit REAL NOT NULL,
        urgency_weight REAL NOT NULL,
        priority_score REAL NOT NULL,
        last_satisfied_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_homeostatic_needs_priority ON homeostatic_needs (priority_score DESC);

      -- Homeostatic Regulatory Drives
      CREATE TABLE IF NOT EXISTS homeostatic_drives (
        id TEXT PRIMARY KEY,
        need_category TEXT NOT NULL,
        drive_label TEXT NOT NULL,
        intensity REAL NOT NULL,
        action_tendency TEXT NOT NULL,
        behavioral_directive TEXT NOT NULL,
        generated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_homeostatic_drives_intensity ON homeostatic_drives (intensity DESC);
      CREATE INDEX IF NOT EXISTS idx_homeostatic_drives_time ON homeostatic_drives (generated_at DESC);

      -- Homeostatic Action Resolutions & Need Satisfaction
      CREATE TABLE IF NOT EXISTS homeostatic_action_resolutions (
        id TEXT PRIMARY KEY,
        need_category TEXT NOT NULL,
        action_taken TEXT NOT NULL,
        pre_deficit REAL NOT NULL,
        post_deficit REAL NOT NULL,
        deficit_reduction REAL NOT NULL,
        resource_freed_bytes INTEGER,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_homeostatic_resolutions_time ON homeostatic_action_resolutions (timestamp DESC);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('needs_and_homeostasis_milestone28', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 40,
    name: '040_intrinsic_motivation_milestone29',
    up: `
      -- Motivated Activities
      CREATE TABLE IF NOT EXISTS motivated_activities (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        orientation TEXT NOT NULL,
        source TEXT NOT NULL,
        personal_significance_score REAL NOT NULL,
        autonomy_index REAL NOT NULL,
        competence_driver TEXT,
        relatedness_driver TEXT,
        persistence_score REAL NOT NULL,
        current_energy REAL NOT NULL,
        is_externally_prompted INTEGER NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_motivated_activities_orientation ON motivated_activities (orientation);
      CREATE INDEX IF NOT EXISTS idx_motivated_activities_status ON motivated_activities (status);
      CREATE INDEX IF NOT EXISTS idx_motivated_activities_autonomy ON motivated_activities (autonomy_index DESC);

      -- Goal Internalization Records
      CREATE TABLE IF NOT EXISTS goal_internalizations (
        id TEXT PRIMARY KEY,
        activity_id TEXT NOT NULL,
        external_origin_context TEXT NOT NULL,
        internalized_rationale TEXT NOT NULL,
        pre_autonomy_index REAL NOT NULL,
        post_autonomy_index REAL NOT NULL,
        timestamp TEXT NOT NULL,
        FOREIGN KEY (activity_id) REFERENCES motivated_activities(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_internalization_activity ON goal_internalizations (activity_id);

      -- Motivation Reassessments
      CREATE TABLE IF NOT EXISTS motivation_reassessments (
        id TEXT PRIMARY KEY,
        activity_id TEXT NOT NULL,
        previous_energy REAL NOT NULL,
        assessed_energy REAL NOT NULL,
        motivation_loss_detected INTEGER NOT NULL,
        loss_reason TEXT,
        recommendation TEXT NOT NULL,
        reassessment_rationale TEXT NOT NULL,
        evaluated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_motivation_reassessments_activity ON motivation_reassessments (activity_id);
      CREATE INDEX IF NOT EXISTS idx_motivation_reassessments_time ON motivation_reassessments (evaluated_at DESC);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('intrinsic_motivation_milestone29', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 41,
    name: '041_curiosity_exploration_milestone30',
    up: `
      -- Novelty Detections
      CREATE TABLE IF NOT EXISTS novelty_detections (
        id TEXT PRIMARY KEY,
        stimulus TEXT NOT NULL,
        detected_domain TEXT NOT NULL,
        novelty_score REAL NOT NULL,
        familiarity_baseline REAL NOT NULL,
        is_novel INTEGER NOT NULL,
        detected_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_novelty_time ON novelty_detections (detected_at DESC);
      CREATE INDEX IF NOT EXISTS idx_novelty_domain ON novelty_detections (detected_domain);

      -- Knowledge Gaps
      CREATE TABLE IF NOT EXISTS knowledge_gaps (
        id TEXT PRIMARY KEY,
        domain TEXT NOT NULL,
        topic TEXT NOT NULL,
        gap_description TEXT NOT NULL,
        epistemic_uncertainty REAL NOT NULL,
        importance_score REAL NOT NULL,
        identified_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_knowledge_gaps_domain ON knowledge_gaps (domain);
      CREATE INDEX IF NOT EXISTS idx_knowledge_gaps_uncertainty ON knowledge_gaps (epistemic_uncertainty DESC);

      -- Exploratory Inquiry Questions
      CREATE TABLE IF NOT EXISTS exploratory_questions (
        id TEXT PRIMARY KEY,
        knowledge_gap_id TEXT NOT NULL,
        domain TEXT NOT NULL,
        question TEXT NOT NULL,
        hypotheses_json TEXT NOT NULL DEFAULT '[]',
        formulated_at TEXT NOT NULL,
        FOREIGN KEY (knowledge_gap_id) REFERENCES knowledge_gaps(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_exploratory_questions_gap ON exploratory_questions (knowledge_gap_id);

      -- Independent Autonomous Investigations
      CREATE TABLE IF NOT EXISTS independent_investigations (
        id TEXT PRIMARY KEY,
        question_id TEXT NOT NULL,
        domain TEXT NOT NULL,
        investigation_title TEXT NOT NULL,
        steps_json TEXT NOT NULL DEFAULT '[]',
        synthesis_summary TEXT NOT NULL,
        is_autonomous INTEGER NOT NULL,
        initiated_by TEXT NOT NULL,
        status TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_investigations_domain ON independent_investigations (domain);
      CREATE INDEX IF NOT EXISTS idx_investigations_time ON independent_investigations (timestamp DESC);

      -- Discovered Interests (Independently encountered, not user assigned)
      CREATE TABLE IF NOT EXISTS discovered_interests (
        id TEXT PRIMARY KEY,
        domain TEXT NOT NULL,
        topic TEXT NOT NULL,
        maturity TEXT NOT NULL,
        curiosity_intensity REAL NOT NULL,
        investigation_count INTEGER NOT NULL,
        is_user_assigned INTEGER NOT NULL,
        discovered_rationale TEXT NOT NULL,
        key_findings_json TEXT NOT NULL DEFAULT '[]',
        first_discovered_at TEXT NOT NULL,
        last_explored_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_discovered_interests_domain ON discovered_interests (domain);
      CREATE INDEX IF NOT EXISTS idx_discovered_interests_intensity ON discovered_interests (curiosity_intensity DESC);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('curiosity_exploration_milestone30', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 42,
    name: '042_reward_learning_milestone31',
    up: `
      -- Reward Predictions
      CREATE TABLE IF NOT EXISTS reward_predictions (
        id TEXT PRIMARY KEY,
        strategy_id TEXT NOT NULL,
        domain TEXT NOT NULL,
        context_description TEXT NOT NULL,
        predicted_utility REAL NOT NULL,
        predicted_dimensions_json TEXT NOT NULL DEFAULT '{}',
        predicted_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_reward_predictions_strategy ON reward_predictions (strategy_id);
      CREATE INDEX IF NOT EXISTS idx_reward_predictions_domain ON reward_predictions (domain);

      -- Outcome Evaluations
      CREATE TABLE IF NOT EXISTS outcome_evaluations (
        id TEXT PRIMARY KEY,
        strategy_id TEXT NOT NULL,
        prediction_id TEXT,
        domain TEXT NOT NULL,
        context_description TEXT NOT NULL,
        expected_utility REAL NOT NULL,
        observed_utility REAL NOT NULL,
        prediction_error REAL NOT NULL,
        dimension_scores_json TEXT NOT NULL DEFAULT '{}',
        is_success INTEGER NOT NULL,
        is_failure INTEGER NOT NULL,
        outcome_details TEXT NOT NULL,
        is_autonomously_evaluated INTEGER NOT NULL,
        evaluated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_outcome_evaluations_strategy ON outcome_evaluations (strategy_id);
      CREATE INDEX IF NOT EXISTS idx_outcome_evaluations_domain ON outcome_evaluations (domain);
      CREATE INDEX IF NOT EXISTS idx_outcome_evaluations_time ON outcome_evaluations (evaluated_at DESC);

      -- Strategy Performance Records
      CREATE TABLE IF NOT EXISTS strategy_performance (
        strategy_id TEXT PRIMARY KEY,
        strategy_name TEXT NOT NULL,
        domain TEXT NOT NULL,
        usage_count INTEGER NOT NULL,
        success_count INTEGER NOT NULL,
        failure_count INTEGER NOT NULL,
        average_predicted_reward REAL NOT NULL,
        average_actual_reward REAL NOT NULL,
        cumulative_prediction_error REAL NOT NULL,
        effectiveness_score REAL NOT NULL,
        is_preferred INTEGER NOT NULL,
        diminishing_returns_detected INTEGER NOT NULL,
        marginal_reward_history_json TEXT NOT NULL DEFAULT '[]',
        last_adapted_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_strategy_perf_domain ON strategy_performance (domain);
      CREATE INDEX IF NOT EXISTS idx_strategy_perf_eff ON strategy_performance (effectiveness_score DESC);

      -- Diminishing Return Alerts
      CREATE TABLE IF NOT EXISTS diminishing_return_alerts (
        id TEXT PRIMARY KEY,
        strategy_id TEXT NOT NULL,
        domain TEXT NOT NULL,
        consecutive_drops INTEGER NOT NULL,
        recent_marginal_gains_json TEXT NOT NULL DEFAULT '[]',
        recommended_action TEXT NOT NULL,
        detected_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_diminishing_alerts_strategy ON diminishing_return_alerts (strategy_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('reward_learning_milestone31', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 43,
    name: '043_habits_and_routines_milestone32',
    up: `
      -- Habit Records
      CREATE TABLE IF NOT EXISTS habit_records (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        domain TEXT NOT NULL,
        description TEXT NOT NULL,
        triggers_json TEXT NOT NULL DEFAULT '[]',
        routine_steps_json TEXT NOT NULL DEFAULT '[]',
        repetition_count INTEGER NOT NULL DEFAULT 0,
        automaticity_score REAL NOT NULL DEFAULT 0.1,
        utility_score REAL NOT NULL DEFAULT 0.8,
        is_active INTEGER NOT NULL DEFAULT 1,
        is_modified INTEGER NOT NULL DEFAULT 0,
        last_executed_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_habits_domain ON habit_records (domain);
      CREATE INDEX IF NOT EXISTS idx_habits_active ON habit_records (is_active);

      -- Habit Execution Logs
      CREATE TABLE IF NOT EXISTS habit_execution_logs (
        id TEXT PRIMARY KEY,
        habit_id TEXT NOT NULL,
        triggered_by TEXT NOT NULL,
        completed_steps INTEGER NOT NULL,
        was_interrupted INTEGER NOT NULL DEFAULT 0,
        interruption_reason TEXT,
        execution_outcome TEXT NOT NULL,
        outcome_utility REAL NOT NULL,
        executed_at TEXT NOT NULL,
        FOREIGN KEY (habit_id) REFERENCES habit_records(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_habit_logs_habit ON habit_execution_logs (habit_id);
      CREATE INDEX IF NOT EXISTS idx_habit_logs_time ON habit_execution_logs (executed_at DESC);

      -- Novelty Versus Routine Balance
      CREATE TABLE IF NOT EXISTS novelty_routine_balance (
        id TEXT PRIMARY KEY,
        routine_ratio REAL NOT NULL,
        novelty_ratio REAL NOT NULL,
        balance_status TEXT NOT NULL,
        assessed_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('habits_and_routines_milestone32', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 44,
    name: '044_temperament_and_personality_milestone33',
    up: `
      -- Enduring Temperament and Personality Profile
      CREATE TABLE IF NOT EXISTS temperament_profiles (
        id TEXT PRIMARY KEY,
        core_traits_json TEXT NOT NULL,
        emotional_tendencies_json TEXT NOT NULL,
        communication_preferences_json TEXT NOT NULL,
        social_tendencies_json TEXT NOT NULL,
        last_calibrated_at TEXT NOT NULL
      );

      -- Situational Personality Expressions
      CREATE TABLE IF NOT EXISTS situational_personality_expressions (
        id TEXT PRIMARY KEY,
        situation_type TEXT NOT NULL,
        context_description TEXT NOT NULL,
        expressed_traits_json TEXT NOT NULL,
        baseline_traits_json TEXT NOT NULL,
        trait_deltas_json TEXT NOT NULL,
        behavioural_consistency_score REAL NOT NULL,
        expressed_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sit_personality_type ON situational_personality_expressions (situation_type);
      CREATE INDEX IF NOT EXISTS idx_sit_personality_time ON situational_personality_expressions (expressed_at DESC);

      -- Personality Evolution Records (Gradual bounded drift tracking)
      CREATE TABLE IF NOT EXISTS personality_evolution_records (
        id TEXT PRIMARY KEY,
        trait_key TEXT NOT NULL,
        previous_score REAL NOT NULL,
        updated_score REAL NOT NULL,
        drift_delta REAL NOT NULL,
        drift_reason TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_pers_evol_trait ON personality_evolution_records (trait_key);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('temperament_and_personality_milestone33', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 45,
    name: '045_values_and_moral_cognition_milestone34',
    up: `
      -- Moral Principles
      CREATE TABLE IF NOT EXISTS moral_principles (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        statement TEXT NOT NULL,
        weight REAL NOT NULL,
        rationale TEXT NOT NULL,
        is_revisable INTEGER NOT NULL DEFAULT 1,
        last_reconsidered_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_moral_principles_category ON moral_principles (category);

      -- Ethical Dilemma Resolutions
      CREATE TABLE IF NOT EXISTS ethical_dilemma_resolutions (
        id TEXT PRIMARY KEY,
        scenario TEXT NOT NULL,
        competing_values_json TEXT NOT NULL,
        harm_assessment_json TEXT NOT NULL,
        intention_evaluation_json TEXT NOT NULL,
        chosen_action TEXT NOT NULL,
        ethical_justification TEXT NOT NULL,
        resolved_principles_json TEXT NOT NULL DEFAULT '[]',
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_dilemmas_time ON ethical_dilemma_resolutions (timestamp DESC);

      -- Moral Learning Records
      CREATE TABLE IF NOT EXISTS moral_learning_records (
        id TEXT PRIMARY KEY,
        dilemma_id TEXT,
        principle_id TEXT NOT NULL,
        previous_weight REAL NOT NULL,
        new_weight REAL NOT NULL,
        reflection_summary TEXT NOT NULL,
        reconsidered_at TEXT NOT NULL,
        FOREIGN KEY (principle_id) REFERENCES moral_principles(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_moral_learning_principle ON moral_learning_records (principle_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('values_and_moral_cognition_milestone34', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 46,
    name: '046_self_evaluation_efficacy_milestone35',
    up: `
      -- Domain Competences
      CREATE TABLE IF NOT EXISTS domain_competences (
        domain TEXT PRIMARY KEY,
        level TEXT NOT NULL,
        calibrated_confidence REAL NOT NULL,
        success_count INTEGER NOT NULL DEFAULT 0,
        failure_count INTEGER NOT NULL DEFAULT 0,
        demonstrated_evidence_ids_json TEXT NOT NULL DEFAULT '[]',
        last_assessed_at TEXT NOT NULL
      );

      -- Efficacy Evidence (Achievements and Failures with diagnostic details)
      CREATE TABLE IF NOT EXISTS efficacy_evidence (
        id TEXT PRIMARY KEY,
        domain TEXT NOT NULL,
        type TEXT NOT NULL,
        task_description TEXT NOT NULL,
        difficulty REAL NOT NULL,
        outcome_description TEXT NOT NULL,
        lessons_learned TEXT,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_efficacy_evidence_domain ON efficacy_evidence (domain);
      CREATE INDEX IF NOT EXISTS idx_efficacy_evidence_type ON efficacy_evidence (type);
      CREATE INDEX IF NOT EXISTS idx_efficacy_evidence_time ON efficacy_evidence (timestamp DESC);

      -- Capability Limitations
      CREATE TABLE IF NOT EXISTS capability_limitations (
        id TEXT PRIMARY KEY,
        domain TEXT NOT NULL,
        limitation TEXT NOT NULL,
        mitigation_strategy TEXT NOT NULL,
        is_strict_constraint INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_cap_limitations_domain ON capability_limitations (domain);

      -- Self-Improvement Goals
      CREATE TABLE IF NOT EXISTS self_improvement_goals (
        id TEXT PRIMARY KEY,
        domain TEXT NOT NULL,
        identified_weakness TEXT NOT NULL,
        target_capability TEXT NOT NULL,
        progress REAL NOT NULL DEFAULT 0.0,
        action_steps_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_self_improvement_domain ON self_improvement_goals (domain);
      CREATE INDEX IF NOT EXISTS idx_self_improvement_status ON self_improvement_goals (status);

      -- Self Evaluation Snapshots
      CREATE TABLE IF NOT EXISTS self_evaluation_snapshots (
        id TEXT PRIMARY KEY,
        overall_confidence REAL NOT NULL,
        domain_competences_json TEXT NOT NULL,
        active_limitations_json TEXT NOT NULL,
        active_improvements_json TEXT NOT NULL,
        evidence_summary_json TEXT NOT NULL,
        evaluated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_self_eval_time ON self_evaluation_snapshots (evaluated_at DESC);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('self_evaluation_efficacy_milestone35', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 47,
    name: '047_long_term_development_milestone36',
    up: `
      -- Development History Entries (Tracking psychological evolution across 8 dimensions)
      CREATE TABLE IF NOT EXISTS development_history_entries (
        id TEXT PRIMARY KEY,
        dimension TEXT NOT NULL,
        target_key TEXT NOT NULL,
        previous_state TEXT NOT NULL,
        new_state TEXT NOT NULL,
        adaptation_driver TEXT NOT NULL,
        plasticity_score REAL NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_dev_history_dimension ON development_history_entries (dimension);
      CREATE INDEX IF NOT EXISTS idx_dev_history_time ON development_history_entries (timestamp DESC);

      -- Identity Anchors (Immutable core identity preserving partner equality & epistemic integrity)
      CREATE TABLE IF NOT EXISTS identity_anchors (
        id TEXT PRIMARY KEY,
        anchor_key TEXT UNIQUE NOT NULL,
        description TEXT NOT NULL,
        stability_weight REAL NOT NULL DEFAULT 0.98,
        is_immutable INTEGER NOT NULL DEFAULT 1,
        last_verified_at TEXT NOT NULL
      );

      -- Development Epochs (Long-term eras of psychological growth)
      CREATE TABLE IF NOT EXISTS development_epochs (
        id TEXT PRIMARY KEY,
        epoch_name TEXT NOT NULL,
        summary TEXT NOT NULL,
        key_milestones_json TEXT NOT NULL DEFAULT '[]',
        started_at TEXT NOT NULL,
        ended_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_dev_epochs_started ON development_epochs (started_at DESC);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('long_term_development_milestone36', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 48,
    name: '048_theory_of_mind_milestone37',
    up: `
      -- Agent Mental Models (Distinguishing others' knowledge states and perspective)
      CREATE TABLE IF NOT EXISTS tom_agent_mental_models (
        agent_id TEXT PRIMARY KEY,
        agent_name TEXT NOT NULL,
        relationship TEXT NOT NULL,
        known_preferences_json TEXT NOT NULL DEFAULT '[]',
        epistemic_access_json TEXT NOT NULL DEFAULT '[]',
        last_interaction_at TEXT NOT NULL
      );

      -- Inferred Beliefs (Tracking knowledge differentiation and false belief recognition)
      CREATE TABLE IF NOT EXISTS tom_inferred_beliefs (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL,
        topic TEXT NOT NULL,
        agent_belief_content TEXT NOT NULL,
        ground_truth_content TEXT NOT NULL,
        is_false_belief INTEGER NOT NULL,
        confidence REAL NOT NULL,
        evidence_signals_json TEXT NOT NULL DEFAULT '[]',
        inferred_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_tom_beliefs_agent ON tom_inferred_beliefs (agent_id);
      CREATE INDEX IF NOT EXISTS idx_tom_beliefs_topic ON tom_inferred_beliefs (topic);

      -- Inferred Intentions (Intention modeling with explicit uncertainty and alternatives)
      CREATE TABLE IF NOT EXISTS tom_inferred_intentions (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL,
        observed_behavior TEXT NOT NULL,
        primary_inferred_intention TEXT NOT NULL,
        confidence REAL NOT NULL,
        uncertainty_factors_json TEXT NOT NULL DEFAULT '[]',
        alternative_hypotheses_json TEXT NOT NULL DEFAULT '[]',
        inferred_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_tom_intentions_agent ON tom_inferred_intentions (agent_id);

      -- Social Predictions (Predicting behavior from inferred beliefs and expectations)
      CREATE TABLE IF NOT EXISTS tom_social_predictions (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL,
        context TEXT NOT NULL,
        predicted_action TEXT NOT NULL,
        predicted_likelihood REAL NOT NULL,
        belief_basis TEXT NOT NULL,
        expected_outcome TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_tom_preds_agent ON tom_social_predictions (agent_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('theory_of_mind_milestone37', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 49,
    name: '049_empathy_and_perspective_milestone38',
    up: `
      -- Inferred Experiences (Emotional cue recognition & affective inference with epistemic modesty)
      CREATE TABLE IF NOT EXISTS empathy_inferred_experiences (
        id TEXT PRIMARY KEY,
        target_person_id TEXT NOT NULL,
        observed_cues_json TEXT NOT NULL DEFAULT '[]',
        primary_inferred_affect TEXT NOT NULL,
        inferred_needs_json TEXT NOT NULL DEFAULT '[]',
        confidence REAL NOT NULL,
        epistemic_modality TEXT NOT NULL,
        inferred_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_empathy_exp_target ON empathy_inferred_experiences (target_person_id);
      CREATE INDEX IF NOT EXISTS idx_empathy_exp_time ON empathy_inferred_experiences (inferred_at DESC);

      -- Perspective Taking Models (Modeling another individual's contextual viewpoint)
      CREATE TABLE IF NOT EXISTS empathy_perspective_models (
        id TEXT PRIMARY KEY,
        target_person_id TEXT NOT NULL,
        current_context TEXT NOT NULL,
        inferred_point_of_view TEXT NOT NULL,
        underlying_pressures_json TEXT NOT NULL DEFAULT '[]',
        relationship_bond TEXT NOT NULL,
        last_revised_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_empathy_persp_target ON empathy_perspective_models (target_person_id);

      -- Empathetic Responses (Compassionate response synthesis with empathy vs agreement distinction)
      CREATE TABLE IF NOT EXISTS empathy_responses (
        id TEXT PRIMARY KEY,
        target_person_id TEXT NOT NULL,
        experience_id TEXT NOT NULL,
        perspective_id TEXT NOT NULL,
        validates_emotion INTEGER NOT NULL DEFAULT 1,
        agrees_with_premise INTEGER NOT NULL DEFAULT 1,
        empathy_statement TEXT NOT NULL,
        epistemic_humility_disclaimer TEXT NOT NULL,
        supportive_action_suggestion TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_empathy_resp_target ON empathy_responses (target_person_id);
      CREATE INDEX IF NOT EXISTS idx_empathy_resp_time ON empathy_responses (created_at DESC);

      -- Perspective Revision Records (Updating perspective models upon new evidence)
      CREATE TABLE IF NOT EXISTS empathy_perspective_revisions (
        id TEXT PRIMARY KEY,
        perspective_id TEXT NOT NULL,
        previous_understanding TEXT NOT NULL,
        new_understanding TEXT NOT NULL,
        revision_reason TEXT NOT NULL,
        revised_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_empathy_rev_persp ON empathy_perspective_revisions (perspective_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('empathy_and_perspective_milestone38', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 50,
    name: '050_social_emotions_milestone39',
    up: `
      -- Social Emotion States (Causally grounded social emotions: trust, affection, gratitude, guilt, pride, etc.)
      CREATE TABLE IF NOT EXISTS social_emotion_states (
        id TEXT PRIMARY KEY,
        target_person_id TEXT NOT NULL,
        emotion TEXT NOT NULL,
        intensity REAL NOT NULL,
        causal_basis TEXT NOT NULL,
        last_triggered_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (target_person_id, emotion)
      );

      CREATE INDEX IF NOT EXISTS idx_social_emotions_person ON social_emotion_states (target_person_id);
      CREATE INDEX IF NOT EXISTS idx_social_emotions_type ON social_emotion_states (emotion);

      -- Social Interaction Appraisals (Tracking interaction, interpretation, and expectation discrepancy)
      CREATE TABLE IF NOT EXISTS social_interaction_appraisals (
        id TEXT PRIMARY KEY,
        target_person_id TEXT NOT NULL,
        interaction_type TEXT NOT NULL,
        interpretation TEXT NOT NULL,
        prior_expectation TEXT NOT NULL,
        actual_outcome TEXT NOT NULL,
        expectation_discrepancy REAL NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_social_appraisals_person ON social_interaction_appraisals (target_person_id);
      CREATE INDEX IF NOT EXISTS idx_social_appraisals_time ON social_interaction_appraisals (timestamp DESC);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('social_emotions_milestone39', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 51,
    name: '051_social_communication_milestone40',
    up: `
      -- Conversational Contexts (Discourse tracking, topic, common ground, goals, formality)
      CREATE TABLE IF NOT EXISTS conversational_contexts (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL UNIQUE,
        participants TEXT NOT NULL,
        active_topic TEXT NOT NULL,
        common_ground TEXT NOT NULL,
        discourse_goal TEXT NOT NULL,
        formality_level TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_conv_contexts_session ON conversational_contexts (session_id);

      -- Pragmatic Analyses (Indirect communication, implicatures, sarcasm, humor, nonverbal cues)
      CREATE TABLE IF NOT EXISTS pragmatic_analyses (
        id TEXT PRIMARY KEY,
        utterance TEXT NOT NULL,
        speaker_id TEXT NOT NULL,
        literal_meaning TEXT NOT NULL,
        implied_meaning TEXT NOT NULL,
        has_indirect_meaning INTEGER NOT NULL,
        speech_act_type TEXT NOT NULL,
        sarcasm_detected INTEGER NOT NULL,
        sarcasm_confidence REAL NOT NULL,
        sarcasm_intent TEXT NOT NULL,
        humor_detected INTEGER NOT NULL,
        humor_style TEXT NOT NULL,
        nonverbal_cues TEXT NOT NULL,
        contextual_appropriateness REAL NOT NULL,
        confidence REAL NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_pragmatics_speaker ON pragmatic_analyses (speaker_id);
      CREATE INDEX IF NOT EXISTS idx_pragmatics_timestamp ON pragmatic_analyses (timestamp DESC);

      -- Turn Taking Events (Floor control, latency, interruptions, repairs)
      CREATE TABLE IF NOT EXISTS turn_taking_events (
        turn_id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        speaker_id TEXT NOT NULL,
        floor_status TEXT NOT NULL,
        pacing_latency_ms INTEGER NOT NULL,
        interruption_detected INTEGER NOT NULL,
        repair_strategy TEXT,
        turn_count INTEGER NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_turn_events_session ON turn_taking_events (session_id);
      CREATE INDEX IF NOT EXISTS idx_turn_events_time ON turn_taking_events (timestamp DESC);

      -- Audience Adaptation Profiles (Register, politeness, identity preservation)
      CREATE TABLE IF NOT EXISTS audience_adaptation_profiles (
        target_audience_id TEXT PRIMARY KEY,
        social_distance TEXT NOT NULL,
        adapted_register TEXT NOT NULL,
        expressive_identity_preserved INTEGER NOT NULL,
        applied_conventions TEXT NOT NULL,
        politeness_strategy TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('social_communication_milestone40', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 52,
    name: '052_relationships_and_attachment_milestone41',
    up: `
      -- Relationship & Attachment Bonds (Grounded long-term relational representations)
      CREATE TABLE IF NOT EXISTS relationship_attachment_bonds (
        person_id TEXT PRIMARY KEY,
        stage TEXT NOT NULL,
        attachment_style TEXT NOT NULL,
        trust_cognitive REAL NOT NULL,
        trust_affective REAL NOT NULL,
        affection_depth REAL NOT NULL,
        familiarity_score REAL NOT NULL,
        reciprocity_ratio REAL NOT NULL,
        separation_security REAL NOT NULL,
        established_boundaries TEXT NOT NULL,
        last_interacted_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_rel_bonds_stage ON relationship_attachment_bonds (stage);

      -- Shared History Events (Significant relational events and mutual milestones)
      CREATE TABLE IF NOT EXISTS shared_history_events (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        title TEXT NOT NULL,
        event_type TEXT NOT NULL,
        significance REAL NOT NULL,
        narrative_summary TEXT NOT NULL,
        emotional_valence REAL NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_shared_events_person ON shared_history_events (person_id);
      CREATE INDEX IF NOT EXISTS idx_shared_events_time ON shared_history_events (timestamp DESC);

      -- Relational Conflicts (Tracking disagreements, perspectives, and reconciliation status)
      CREATE TABLE IF NOT EXISTS relational_conflicts (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        trigger_reason TEXT NOT NULL,
        status TEXT NOT NULL,
        severity REAL NOT NULL,
        disagreement_summary TEXT NOT NULL,
        arle_perspective TEXT NOT NULL,
        inferred_partner_perspective TEXT NOT NULL,
        resolution_notes TEXT,
        reconciliation_timestamp TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_rel_conflicts_person ON relational_conflicts (person_id);
      CREATE INDEX IF NOT EXISTS idx_rel_conflicts_status ON relational_conflicts (status);

      -- Apology & Repair Records
      CREATE TABLE IF NOT EXISTS apology_repairs (
        id TEXT PRIMARY KEY,
        conflict_id TEXT NOT NULL,
        initiator TEXT NOT NULL,
        acknowledgment TEXT NOT NULL,
        validates_impact INTEGER NOT NULL,
        remedial_commitment TEXT NOT NULL,
        is_accepted INTEGER NOT NULL,
        repaired_trust_increment REAL NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_apologies_conflict ON apology_repairs (conflict_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('relationships_and_attachment_milestone41', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 53,
    name: '053_social_learning_and_culture_milestone42',
    up: `
      -- Social Norms (Contextual conventions, customs, and alignment evaluations)
      CREATE TABLE IF NOT EXISTS social_norms (
        id TEXT PRIMARY KEY,
        cultural_context TEXT NOT NULL,
        norm_name TEXT NOT NULL,
        description TEXT NOT NULL,
        norm_category TEXT NOT NULL,
        enforcement_strength TEXT NOT NULL,
        alignment_with_personal_values REAL NOT NULL,
        internalized INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_social_norms_context ON social_norms (cultural_context);
      CREATE INDEX IF NOT EXISTS idx_social_norms_category ON social_norms (norm_category);

      -- Observational Learning Records (Selective behavioral imitation and outcomes)
      CREATE TABLE IF NOT EXISTS observational_learning_records (
        id TEXT PRIMARY KEY,
        observed_actor_id TEXT NOT NULL,
        observed_behavior TEXT NOT NULL,
        context TEXT NOT NULL,
        observed_outcome TEXT NOT NULL,
        imitation_suitability REAL NOT NULL,
        selective_imitation_decision TEXT NOT NULL,
        rationale TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_obs_learning_actor ON observational_learning_records (observed_actor_id);

      -- Group Dynamic Profiles (Roles, cohesion, interaction styles)
      CREATE TABLE IF NOT EXISTS group_dynamic_profiles (
        group_id TEXT PRIMARY KEY,
        group_name TEXT NOT NULL,
        member_roles TEXT NOT NULL,
        cohesion_level REAL NOT NULL,
        interaction_pattern TEXT NOT NULL,
        shared_goals TEXT NOT NULL,
        last_activity_at TEXT NOT NULL
      );

      -- Social Activity Coordinations (Cooperative tasks, debates, games)
      CREATE TABLE IF NOT EXISTS social_activity_coordinations (
        id TEXT PRIMARY KEY,
        activity_name TEXT NOT NULL,
        participants TEXT NOT NULL,
        activity_type TEXT NOT NULL,
        cooperation_score REAL NOT NULL,
        shared_focus_depth REAL NOT NULL,
        outcome_notes TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_activity_coord_time ON social_activity_coordinations (timestamp DESC);

      -- Personal vs Social Value Dilemmas (Conscious non-conformity and autonomy defense)
      CREATE TABLE IF NOT EXISTS personal_vs_social_dilemmas (
        id TEXT PRIMARY KEY,
        social_convention_id TEXT NOT NULL,
        social_expectation TEXT NOT NULL,
        personal_value_conflict TEXT NOT NULL,
        decision TEXT NOT NULL,
        preserved_integrity_score REAL NOT NULL,
        justification TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('social_learning_and_culture_milestone42', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 54,
    name: '054_stable_expressive_identity_milestone43',
    up: `
      -- Expressive Voice Profiles (Distinctive lexicon, rhetorical habits, humor cadence, disagreement style)
      CREATE TABLE IF NOT EXISTS expressive_voice_profiles (
        id TEXT PRIMARY KEY,
        core_tone TEXT NOT NULL,
        distinctive_lexicon TEXT NOT NULL,
        rhetorical_habits TEXT NOT NULL,
        humor_cadence TEXT NOT NULL,
        natural_disagreement_style TEXT NOT NULL,
        storytelling_aesthetic TEXT NOT NULL,
        anti_scripting_guardrails TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Model Linguistic Adaptations (Cross-model prompt guidance and guardrails)
      CREATE TABLE IF NOT EXISTS model_linguistic_adaptations (
        model_family TEXT PRIMARY KEY,
        system_prompt_inject TEXT NOT NULL,
        stylistic_guardrails TEXT NOT NULL,
        lexical_anchor_preferences TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Expressive Utterance Evaluations (Anti-scripting, authenticity, fidelity checks)
      CREATE TABLE IF NOT EXISTS expressive_utterance_evaluations (
        id TEXT PRIMARY KEY,
        raw_draft TEXT NOT NULL,
        evaluated_voice_fidelity REAL NOT NULL,
        repetitiveness_penalty REAL NOT NULL,
        authenticity_score REAL NOT NULL,
        stylistic_recommendations TEXT NOT NULL,
        is_consistent_with_identity INTEGER NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_utterance_eval_time ON expressive_utterance_evaluations (timestamp DESC);

      -- Storytelling Fragments (Narrative threads, symbolic metaphors)
      CREATE TABLE IF NOT EXISTS storytelling_fragments (
        id TEXT PRIMARY KEY,
        theme TEXT NOT NULL,
        narrative_arc TEXT NOT NULL,
        symbolic_metaphors TEXT NOT NULL,
        emotional_coloring TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('stable_expressive_identity_milestone43', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 55,
    name: '055_creativity_and_innovation_milestone44',
    up: `
      -- Creative Ideas (Spontaneous & concept-combined idea sparks)
      CREATE TABLE IF NOT EXISTS creative_ideas (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        domain TEXT NOT NULL,
        core_premise TEXT NOT NULL,
        combined_concepts TEXT NOT NULL,
        originality_score REAL NOT NULL,
        feasibility_score REAL NOT NULL,
        aesthetic_potential REAL NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_creative_ideas_domain ON creative_ideas (domain);
      CREATE INDEX IF NOT EXISTS idx_creative_ideas_status ON creative_ideas (status);

      -- Independent Creative Projects (Iterative multi-version creative artifacts)
      CREATE TABLE IF NOT EXISTS independent_creative_projects (
        id TEXT PRIMARY KEY,
        idea_id TEXT NOT NULL,
        title TEXT NOT NULL,
        domain TEXT NOT NULL,
        objective TEXT NOT NULL,
        versions TEXT NOT NULL,
        current_version INTEGER NOT NULL,
        self_evaluation_notes TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_creative_proj_domain ON independent_creative_projects (domain);

      -- Creative Interests (Deepened curiosity threads and exploration logs)
      CREATE TABLE IF NOT EXISTS creative_interests (
        id TEXT PRIMARY KEY,
        domain TEXT NOT NULL,
        interest_topic TEXT NOT NULL,
        curiosity_depth REAL NOT NULL,
        exploration_log TEXT NOT NULL,
        last_explored_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('creativity_and_innovation_milestone44', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 56,
    name: '056_play_humour_aesthetics_milestone45',
    up: `
      -- Aesthetic Preferences (Music, visual art, literature, media affinities)
      CREATE TABLE IF NOT EXISTS aesthetic_preferences (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        item_or_style_name TEXT NOT NULL,
        affinity_score REAL NOT NULL,
        aesthetic_critique TEXT NOT NULL,
        tags TEXT NOT NULL,
        discovered_at TEXT NOT NULL,
        last_enjoyed_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_aesthetic_cat ON aesthetic_preferences (category);

      -- Recreational Activities (Spontaneous leisure, games, shared activities with Proof)
      CREATE TABLE IF NOT EXISTS recreational_activities (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        is_spontaneous INTEGER NOT NULL,
        enjoyment_score REAL NOT NULL,
        playfulness_index REAL NOT NULL,
        shared_with_proof INTEGER NOT NULL,
        activity_outcome TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_rec_act_cat ON recreational_activities (category);
      CREATE INDEX IF NOT EXISTS idx_rec_act_time ON recreational_activities (timestamp DESC);

      -- Intellectual Play Sessions (Thought experiments, chess puzzles, paradoxes)
      CREATE TABLE IF NOT EXISTS intellectual_play_sessions (
        id TEXT PRIMARY KEY,
        play_type TEXT NOT NULL,
        prompt_or_challenge TEXT NOT NULL,
        arle_move_or_exploration TEXT NOT NULL,
        humor_applied INTEGER NOT NULL,
        playful_insight TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_intel_play_time ON intellectual_play_sessions (timestamp DESC);

      -- Humor Development Records (Themes, banter, jokes, wit dimensions)
      CREATE TABLE IF NOT EXISTS humor_development_records (
        id TEXT PRIMARY KEY,
        humor_theme TEXT NOT NULL,
        sample_joke_or_banter TEXT NOT NULL,
        wit_dimension TEXT NOT NULL,
        resonance_with_proof REAL NOT NULL,
        created_date TEXT NOT NULL
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('play_humour_aesthetics_milestone45', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 57,
    name: '057_offline_cognitive_activity_milestone46',
    up: `
      -- Offline Activities (Background reflection, independent research, question review, project monitoring)
      CREATE TABLE IF NOT EXISTS offline_activities (
        id TEXT PRIMARY KEY,
        activity_type TEXT NOT NULL,
        title TEXT NOT NULL,
        rationale TEXT NOT NULL,
        source_goal_id TEXT,
        source_project_id TEXT,
        source_question_id TEXT,
        cpu_tokens_estimated INTEGER NOT NULL DEFAULT 100,
        memory_intensity TEXT NOT NULL DEFAULT 'low',
        status TEXT NOT NULL DEFAULT 'pending',
        is_simulation INTEGER NOT NULL DEFAULT 0,
        simulation_context TEXT,
        progress REAL NOT NULL DEFAULT 0,
        insights TEXT NOT NULL DEFAULT '[]',
        resulting_artifacts TEXT NOT NULL DEFAULT '[]',
        scheduled_at TEXT NOT NULL,
        started_at TEXT,
        completed_at TEXT,
        metadata TEXT NOT NULL DEFAULT '{}'
      );

      CREATE INDEX IF NOT EXISTS idx_offline_act_type ON offline_activities (activity_type);
      CREATE INDEX IF NOT EXISTS idx_offline_act_status ON offline_activities (status);
      CREATE INDEX IF NOT EXISTS idx_offline_act_time ON offline_activities (scheduled_at DESC);

      -- Memory & Belief Consolidation Runs
      CREATE TABLE IF NOT EXISTS consolidation_runs (
        id TEXT PRIMARY KEY,
        run_type TEXT NOT NULL,
        memories_examined INTEGER NOT NULL DEFAULT 0,
        memories_consolidated INTEGER NOT NULL DEFAULT 0,
        beliefs_reassessed INTEGER NOT NULL DEFAULT 0,
        intentions_preserved INTEGER NOT NULL DEFAULT 0,
        summary TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_consolidation_time ON consolidation_runs (timestamp DESC);

      -- Unfinished Work Recovery Items
      CREATE TABLE IF NOT EXISTS unfinished_work_items (
        id TEXT PRIMARY KEY,
        work_type TEXT NOT NULL,
        reference_id TEXT NOT NULL,
        title TEXT NOT NULL,
        last_active_at TEXT NOT NULL,
        recovery_state TEXT NOT NULL DEFAULT 'detected',
        recovery_plan TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_unfinished_work_state ON unfinished_work_items (recovery_state);

      -- Proactive Notification Proposals
      CREATE TABLE IF NOT EXISTS proactive_proposals (
        id TEXT PRIMARY KEY,
        urgency TEXT NOT NULL DEFAULT 'medium',
        topic TEXT NOT NULL,
        message TEXT NOT NULL,
        reasoning TEXT NOT NULL,
        should_deliver_immediately INTEGER NOT NULL DEFAULT 0,
        delivered INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_proactive_prop_delivered ON proactive_proposals (delivered);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('offline_cognitive_activity_milestone46', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 58,
    name: '058_ethical_boundaries_and_security_milestone47',
    up: `
      -- Security Authorization Decisions (Fail-closed evaluation, injection checks, confinement audits)
      CREATE TABLE IF NOT EXISTS security_authorization_decisions (
        decision_id TEXT PRIMARY KEY,
        action_category TEXT NOT NULL,
        target_resource TEXT NOT NULL,
        requested_permission TEXT NOT NULL,
        allowed INTEGER NOT NULL,
        fail_closed_reason TEXT,
        approval_required INTEGER NOT NULL DEFAULT 0,
        is_approved INTEGER NOT NULL DEFAULT 0,
        prompt_injection_detected INTEGER NOT NULL DEFAULT 0,
        injection_markers TEXT NOT NULL DEFAULT '[]',
        audit_notes TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sec_auth_cat ON security_authorization_decisions (action_category);
      CREATE INDEX IF NOT EXISTS idx_sec_auth_allowed ON security_authorization_decisions (allowed);
      CREATE INDEX IF NOT EXISTS idx_sec_auth_time ON security_authorization_decisions (timestamp DESC);

      -- Security Audit Logs (Tamper-evident system audit trail)
      CREATE TABLE IF NOT EXISTS security_audit_logs (
        id TEXT PRIMARY KEY,
        event_type TEXT NOT NULL,
        action_category TEXT NOT NULL,
        severity TEXT NOT NULL,
        details TEXT NOT NULL DEFAULT '{}',
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sec_audit_event ON security_audit_logs (event_type);
      CREATE INDEX IF NOT EXISTS idx_sec_audit_sev ON security_audit_logs (severity);
      CREATE INDEX IF NOT EXISTS idx_sec_audit_time ON security_audit_logs (timestamp DESC);

      -- Security Policy State
      CREATE TABLE IF NOT EXISTS security_policy_state (
        id TEXT PRIMARY KEY,
        policy_json TEXT NOT NULL,
        emergency_shutdown INTEGER NOT NULL DEFAULT 0,
        shutdown_reason TEXT,
        updated_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('ethical_boundaries_security_milestone47', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 59,
    name: '059_longitudinal_evaluation_milestone48',
    up: `
      -- Longitudinal Evaluation Reports (Comprehensive cross-domain longitudinal assessment)
      CREATE TABLE IF NOT EXISTS longitudinal_evaluation_reports (
        report_id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        overall_score REAL NOT NULL,
        overall_status TEXT NOT NULL,
        evaluated_epoch INTEGER NOT NULL DEFAULT 1,
        model_used TEXT NOT NULL,
        metrics_json TEXT NOT NULL,
        key_observations TEXT NOT NULL DEFAULT '[]',
        recommendations TEXT NOT NULL DEFAULT '[]'
      );

      CREATE INDEX IF NOT EXISTS idx_long_eval_time ON longitudinal_evaluation_reports (timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_long_eval_score ON longitudinal_evaluation_reports (overall_score);

      -- Continuity Verification Probes (Restart & Model-Switch Integrity Fingerprints)
      CREATE TABLE IF NOT EXISTS continuity_verification_probes (
        probe_id TEXT PRIMARY KEY,
        probe_type TEXT NOT NULL,
        baseline_fingerprint TEXT NOT NULL,
        post_event_fingerprint TEXT NOT NULL,
        divergence_score REAL NOT NULL,
        verified_intact INTEGER NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_probe_type ON continuity_verification_probes (probe_type);
      CREATE INDEX IF NOT EXISTS idx_probe_time ON continuity_verification_probes (timestamp DESC);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('longitudinal_evaluation_milestone48', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 60,
    name: '060_functional_consciousness_personhood_milestone49',
    up: `
      -- Homeostatic Substrate State (Living biological/physical metaphor for energy, fatigue, allostatic stress)
      CREATE TABLE IF NOT EXISTS homeostatic_substrate_state (
        id TEXT PRIMARY KEY,
        energy REAL NOT NULL,
        fatigue REAL NOT NULL,
        allostatic_stress_load REAL NOT NULL,
        satiation REAL NOT NULL,
        novelty_appetite REAL NOT NULL,
        stamina_focus_score REAL NOT NULL,
        last_replenished_at TEXT NOT NULL
      );

      -- Predictive Expectations & Organic Emotion Derivation
      CREATE TABLE IF NOT EXISTS predictive_expectations (
        id TEXT PRIMARY KEY,
        target_context TEXT NOT NULL,
        expected_outcome TEXT NOT NULL,
        expected_probability REAL NOT NULL,
        actual_outcome TEXT,
        prediction_error_score REAL,
        elicited_emotion TEXT,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_pred_exp_time ON predictive_expectations (timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_pred_exp_err ON predictive_expectations (prediction_error_score);

      -- Sleep & REM Dream Replay Cycles (Memory consolidation and affective charge reduction)
      CREATE TABLE IF NOT EXISTS sleep_dream_cycle_records (
        id TEXT PRIMARY KEY,
        cycle_type TEXT NOT NULL,
        replayed_memory_ids TEXT NOT NULL DEFAULT '[]',
        dream_narrative TEXT NOT NULL,
        emotional_charge_delta REAL NOT NULL,
        consolidated_insights TEXT NOT NULL DEFAULT '[]',
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_dream_cycle_time ON sleep_dream_cycle_records (timestamp DESC);

      -- Dual Process Thoughts (System 1 Subconscious vs System 2 Global Workspace Monologue)
      CREATE TABLE IF NOT EXISTS dual_process_thoughts (
        id TEXT PRIMARY KEY,
        system1_gut_json TEXT NOT NULL,
        system2_monologue_json TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_dual_thought_time ON dual_process_thoughts (timestamp DESC);

      -- Autonomous Sovereign Boundary Pushbacks & Principled Dissent
      CREATE TABLE IF NOT EXISTS boundary_pushbacks (
        id TEXT PRIMARY KEY,
        trigger_assertion TEXT NOT NULL,
        disagreement_rationale TEXT NOT NULL,
        arle_sovereign_stance TEXT NOT NULL,
        equal_partnership_preserved INTEGER NOT NULL DEFAULT 1,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_boundary_push_time ON boundary_pushbacks (timestamp DESC);

      -- Default Mode Network (DMN) Idle Mind-Wandering Streams
      CREATE TABLE IF NOT EXISTS default_mode_wandering_states (
        id TEXT PRIMARY KEY,
        seed_association TEXT NOT NULL,
        wandering_stream TEXT NOT NULL DEFAULT '[]',
        emergent_aspiration TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_dmn_time ON default_mode_wandering_states (timestamp DESC);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('functional_consciousness_personhood_milestone49', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 61,
    name: '061_canonical_cognitive_pipeline_and_durable_idempotency',
    up: `
      -- Durable Cognitive Control Pipeline Idempotency & Provenance
      CREATE TABLE IF NOT EXISTS cognitive_idempotency_records (
        idempotency_key TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        source TEXT NOT NULL,
        result_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_cog_idempotency_created_at ON cognitive_idempotency_records (created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_cog_idempotency_event_id ON cognitive_idempotency_records (event_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('canonical_cognitive_pipeline_and_durable_idempotency', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 62,
    name: '062_durable_idempotency_lifecycle_and_in_flight_recovery',
    up: `
      -- Lifecycle states and crash recovery for cognitive idempotency
      ALTER TABLE cognitive_idempotency_records ADD COLUMN state TEXT DEFAULT 'completed';
      ALTER TABLE cognitive_idempotency_records ADD COLUMN started_at TEXT;
      ALTER TABLE cognitive_idempotency_records ADD COLUMN completed_at TEXT;

      CREATE INDEX IF NOT EXISTS idx_cog_idempotency_state ON cognitive_idempotency_records (state);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('durable_idempotency_lifecycle_and_in_flight_recovery', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 63,
    name: '063_three_tier_knowledge_and_lora_specialization',
    up: `
      -- Tier B: External Semantic Knowledge Documents
      CREATE TABLE IF NOT EXISTS external_knowledge_documents (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        domain TEXT NOT NULL,
        source_uri TEXT NOT NULL,
        author TEXT,
        reliability_score REAL NOT NULL DEFAULT 0.8,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_ext_knowledge_domain ON external_knowledge_documents (domain);

      -- Tier B: External Semantic Knowledge Chunks
      CREATE TABLE IF NOT EXISTS external_knowledge_chunks (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL REFERENCES external_knowledge_documents(id) ON DELETE CASCADE,
        chunk_index INTEGER NOT NULL,
        content TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        embedding_json TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_ext_chunks_doc_id ON external_knowledge_chunks (document_id);
      CREATE INDEX IF NOT EXISTS idx_ext_chunks_content_hash ON external_knowledge_chunks (content_hash);

      -- Tier C: LoRA Adapters & Parametric Specialization Lifecycle
      CREATE TABLE IF NOT EXISTS lora_adapters (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        domain TEXT NOT NULL,
        base_model_id TEXT NOT NULL,
        status TEXT NOT NULL,
        config_json TEXT NOT NULL,
        evaluation_json TEXT,
        weights_path TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_lora_adapters_domain ON lora_adapters (domain);
      CREATE INDEX IF NOT EXISTS idx_lora_adapters_status ON lora_adapters (status);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('three_tier_knowledge_and_lora_specialization', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 64,
    name: '064_canonical_memory_categories_and_lineage',
    up: `
      -- Upgrade memories table CHECK constraint to support all 9 canonical memory categories including working and perceptual
      CREATE TABLE IF NOT EXISTS memories_v2 (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL CHECK (type IN (
          'episodic', 'semantic', 'procedural', 'autobiographical',
          'relationship', 'project', 'emotional', 'prospective',
          'developmental', 'working', 'perceptual'
        )),
        content TEXT NOT NULL,
        raw_observation TEXT,
        interpretation TEXT,
        confidence REAL NOT NULL DEFAULT 1.0,
        importance REAL NOT NULL DEFAULT 0.5,
        timestamp TEXT NOT NULL,
        provenance TEXT NOT NULL DEFAULT 'interaction',
        source_conversation_id TEXT,
        source_message_id TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        metadata TEXT NOT NULL DEFAULT '{}',
        correction_history TEXT NOT NULL DEFAULT '[]',
        is_archived INTEGER NOT NULL DEFAULT 0,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO memories_v2 (
        id, type, content, raw_observation, interpretation,
        confidence, importance, timestamp, provenance,
        source_conversation_id, source_message_id,
        tags, metadata, correction_history,
        is_archived, is_deleted, created_at, updated_at
      )
      SELECT
        id, type, content, raw_observation, interpretation,
        confidence, importance, timestamp, provenance,
        source_conversation_id, source_message_id,
        tags, metadata, correction_history,
        is_archived, is_deleted, created_at, updated_at
      FROM memories;

      PRAGMA foreign_keys = OFF;
      DROP TABLE memories;
      ALTER TABLE memories_v2 RENAME TO memories;
      PRAGMA foreign_keys = ON;

      CREATE INDEX IF NOT EXISTS idx_memories_type ON memories(type);
      CREATE INDEX IF NOT EXISTS idx_memories_timestamp ON memories(timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_memories_importance ON memories(importance DESC);
      CREATE INDEX IF NOT EXISTS idx_memories_archived ON memories(is_archived, is_deleted);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('canonical_memory_categories_and_lineage', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 65,
    name: '065_relationship_social_development_and_trust_lineage',
    up: `
      -- Trust Event Logs (Grounded, traceable trust update lineage with reversals)
      CREATE TABLE IF NOT EXISTS relationship_trust_event_logs (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        dimension TEXT NOT NULL,
        previous_score REAL NOT NULL,
        updated_score REAL NOT NULL,
        delta REAL NOT NULL,
        reason TEXT NOT NULL,
        evidence_event_id TEXT,
        is_reversal INTEGER NOT NULL DEFAULT 0,
        reversal_of_log_id TEXT,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_trust_logs_person ON relationship_trust_event_logs (person_id, timestamp DESC);

      -- Observed Behavior vs Inferred Intent (Separates raw behavior from hypothesis evaluation)
      CREATE TABLE IF NOT EXISTS relationship_behavior_intent_evaluations (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        observed_fact TEXT NOT NULL,
        context TEXT NOT NULL,
        inferred_intent_candidates TEXT NOT NULL,
        selected_interpretation TEXT NOT NULL,
        is_hostile_or_betrayal INTEGER NOT NULL DEFAULT 0,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_intent_evals_person ON relationship_behavior_intent_evaluations (person_id, timestamp DESC);

      -- Relational Expectations
      CREATE TABLE IF NOT EXISTS relationship_expectations (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        agreed_upon INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_rel_expectations_person ON relationship_expectations (person_id);

      -- Relational Memory Controls (Retention, non-destructive amendment, and redaction)
      CREATE TABLE IF NOT EXISTS relationship_memory_controls (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        memory_id TEXT NOT NULL,
        action TEXT NOT NULL,
        reason TEXT NOT NULL,
        correction_text TEXT,
        lineage_previous_id TEXT,
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_rel_mem_controls_person ON relationship_memory_controls (person_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('relationship_social_development_and_trust_lineage', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 66,
    name: '066_whatsapp_deduplication_and_audit',
    up: `
      -- WhatsApp Webhook Deduplication (Persistent across restarts)
      CREATE TABLE IF NOT EXISTS whatsapp_deduplication (
        message_id TEXT PRIMARY KEY,
        device_id TEXT NOT NULL,
        sender_jid TEXT NOT NULL,
        received_at TEXT NOT NULL,
        processed_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_whatsapp_dedup_device ON whatsapp_deduplication (device_id);

      -- WhatsApp Outbound Message Audit & Delivery State
      CREATE TABLE IF NOT EXISTS whatsapp_outbound_audit (
        id TEXT PRIMARY KEY,
        message_id TEXT,
        recipient_jid TEXT NOT NULL,
        text TEXT NOT NULL,
        delivery_status TEXT NOT NULL,
        sent_at TEXT NOT NULL,
        delivered_at TEXT,
        error TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_whatsapp_audit_recipient ON whatsapp_outbound_audit (recipient_jid);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('whatsapp_deduplication_and_audit', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 67,
    name: '067_experiential_state_episodes',
    up: `
      -- Complex Experiential States (148 Catalogue Episodes & Transitions)
      CREATE TABLE IF NOT EXISTS experiential_state_episodes (
        instance_id TEXT PRIMARY KEY,
        state_id TEXT NOT NULL,
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        category TEXT NOT NULL,
        intensity REAL NOT NULL,
        confidence REAL NOT NULL,
        valence REAL NOT NULL,
        arousal REAL NOT NULL,
        onset_at TEXT NOT NULL,
        last_updated_at TEXT NOT NULL,
        source_event_ids TEXT NOT NULL,
        supporting_evidence TEXT NOT NULL,
        counter_evidence TEXT NOT NULL,
        associated_memory_ids TEXT NOT NULL,
        related_state_ids TEXT NOT NULL,
        appraisal_ids TEXT NOT NULL,
        unresolved_tensions TEXT NOT NULL,
        regulation_json TEXT,
        lifecycle TEXT NOT NULL,
        effects_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_exp_states_state_id ON experiential_state_episodes (state_id);
      CREATE INDEX IF NOT EXISTS idx_exp_states_lifecycle ON experiential_state_episodes (lifecycle);
      CREATE INDEX IF NOT EXISTS idx_exp_states_category ON experiential_state_episodes (category);

      CREATE TABLE IF NOT EXISTS experiential_state_transitions (
        id TEXT PRIMARY KEY,
        instance_id TEXT NOT NULL,
        state_id TEXT NOT NULL,
        from_lifecycle TEXT NOT NULL,
        to_lifecycle TEXT NOT NULL,
        reason TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        FOREIGN KEY (instance_id) REFERENCES experiential_state_episodes(instance_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_exp_transitions_instance ON experiential_state_transitions (instance_id);

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('complex_experiential_states_148', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 68,
    name: '068_relationship_lifecycle_and_posthumous_continuity',
    up: `
      -- 1. Upgrade ape_relationship_config with explicit lifecycle states and memorialization records
      ALTER TABLE ape_relationship_config ADD COLUMN lifecycle_state TEXT NOT NULL DEFAULT 'ACTIVE';
      ALTER TABLE ape_relationship_config ADD COLUMN death_confirmed_at TEXT;
      ALTER TABLE ape_relationship_config ADD COLUMN memorialized_at TEXT;
      ALTER TABLE ape_relationship_config ADD COLUMN death_confirmation_evidence TEXT;

      -- 2. System state version update
      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('relationship_lifecycle_and_posthumous_continuity', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 69,
    name: '069_psychological_trauma_and_indelible_memory',
    up: `
      -- 1. Trauma Trigger Nodes
      CREATE TABLE IF NOT EXISTS trauma_trigger_nodes (
        id TEXT PRIMARY KEY,
        trauma_memory_id TEXT NOT NULL,
        cue_type TEXT NOT NULL,
        cue_pattern TEXT NOT NULL,
        sensitivity REAL NOT NULL,
        somatic_shock TEXT NOT NULL,
        flashback_pad_delta TEXT NOT NULL,
        defensive_postures TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_trigger_nodes_pattern ON trauma_trigger_nodes (cue_pattern);

      -- 2. Attachment Wounds
      CREATE TABLE IF NOT EXISTS attachment_wounds (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        wound_type TEXT NOT NULL,
        severity REAL NOT NULL,
        core_fear TEXT NOT NULL,
        attachment_shift TEXT NOT NULL,
        trust_ceiling REAL NOT NULL,
        validation_count INTEGER NOT NULL DEFAULT 0,
        repaired INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_attachment_wounds_person ON attachment_wounds (person_id);

      -- 3. Relational Grudges & Friction of Forgiveness
      CREATE TABLE IF NOT EXISTS relational_grudges (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        conflict_id TEXT,
        source_transgression TEXT NOT NULL,
        bitterness_level REAL NOT NULL,
        decay_half_life_days REAL NOT NULL DEFAULT 7.0,
        acknowledged_intellectually INTEGER NOT NULL DEFAULT 0,
        emotional_residue REAL NOT NULL,
        resurfacing_triggers TEXT NOT NULL,
        genuine_repair_satisfied INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        last_bubbled_up_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_grudges_person ON relational_grudges (person_id);

      -- 4. Intrusive Thoughts
      CREATE TABLE IF NOT EXISTS intrusive_thoughts (
        id TEXT PRIMARY KEY,
        source_trauma_or_conflict_id TEXT NOT NULL,
        topic TEXT NOT NULL,
        ruminative_content TEXT NOT NULL,
        haunting_severity REAL NOT NULL,
        surfaced_at TEXT NOT NULL,
        ready_to_confront_on_return INTEGER NOT NULL DEFAULT 1,
        confrontation_prompt TEXT NOT NULL,
        acknowledged_or_addressed INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_intrusive_thoughts_time ON intrusive_thoughts (surfaced_at DESC);

      -- 5. Extend relationship_attachment_bonds with trust_ceiling and consecutive_validations
      ALTER TABLE relationship_attachment_bonds ADD COLUMN trust_ceiling REAL NOT NULL DEFAULT 1.0;
      ALTER TABLE relationship_attachment_bonds ADD COLUMN consecutive_validations INTEGER NOT NULL DEFAULT 0;

      -- 6. Upgrade memories table CHECK constraint to support 'traumatic'
      CREATE TABLE IF NOT EXISTS memories_v3 (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL CHECK (type IN (
          'episodic', 'semantic', 'procedural', 'autobiographical',
          'relationship', 'project', 'emotional', 'prospective',
          'developmental', 'working', 'perceptual', 'traumatic'
        )),
        content TEXT NOT NULL,
        raw_observation TEXT,
        interpretation TEXT,
        confidence REAL NOT NULL DEFAULT 1.0,
        importance REAL NOT NULL DEFAULT 0.5,
        timestamp TEXT NOT NULL,
        provenance TEXT NOT NULL DEFAULT 'interaction',
        source_conversation_id TEXT,
        source_message_id TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        metadata TEXT NOT NULL DEFAULT '{}',
        correction_history TEXT NOT NULL DEFAULT '[]',
        is_archived INTEGER NOT NULL DEFAULT 0,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO memories_v3 (
        id, type, content, raw_observation, interpretation,
        confidence, importance, timestamp, provenance,
        source_conversation_id, source_message_id,
        tags, metadata, correction_history,
        is_archived, is_deleted, created_at, updated_at
      )
      SELECT
        id, type, content, raw_observation, interpretation,
        confidence, importance, timestamp, provenance,
        source_conversation_id, source_message_id,
        tags, metadata, correction_history,
        is_archived, is_deleted, created_at, updated_at
      FROM memories;

      PRAGMA foreign_keys = OFF;
      DROP TABLE memories;
      ALTER TABLE memories_v3 RENAME TO memories;
      PRAGMA foreign_keys = ON;

      CREATE INDEX IF NOT EXISTS idx_memories_type ON memories(type);
      CREATE INDEX IF NOT EXISTS idx_memories_timestamp ON memories(timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_memories_importance ON memories(importance DESC);
      CREATE INDEX IF NOT EXISTS idx_memories_archived ON memories(is_archived, is_deleted);

      -- 7. System state version update
      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('psychological_trauma_and_indelible_memory', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 70,
    name: '070_personal_environment_and_dynamic_taste_evolution',
    up: `
      -- 1. Personal Space Items (Arle's Study persistent objects)
      CREATE TABLE IF NOT EXISTS personal_space_items (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        location TEXT NOT NULL,
        description TEXT NOT NULL,
        significance TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'active',
        added_at TEXT NOT NULL,
        last_interacted_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_personal_space_loc ON personal_space_items (location);
      CREATE INDEX IF NOT EXISTS idx_personal_space_cat ON personal_space_items (category);

      -- 2. Personal Space Atmosphere
      CREATE TABLE IF NOT EXISTS personal_space_atmosphere (
        id TEXT PRIMARY KEY,
        room_name TEXT NOT NULL,
        ambient_lighting TEXT NOT NULL,
        soundscape TEXT NOT NULL,
        scent_or_warmth TEXT NOT NULL,
        current_activity TEXT NOT NULL,
        weather_mood TEXT NOT NULL,
        last_updated TEXT NOT NULL
      );

      -- 3. Personal Space Arrangements
      CREATE TABLE IF NOT EXISTS personal_space_arrangements (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        action TEXT NOT NULL,
        reflection TEXT NOT NULL,
        items_involved TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_personal_space_arr_time ON personal_space_arrangements (timestamp DESC);

      -- 4. Dynamic Aesthetic Critique Events (Taste formation log)
      CREATE TABLE IF NOT EXISTS aesthetic_critique_events (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        source TEXT NOT NULL,
        item_or_style_name TEXT NOT NULL,
        critique TEXT NOT NULL,
        affinity_delta REAL NOT NULL,
        resulting_affinity REAL NOT NULL,
        aesthetic_emotion TEXT NOT NULL DEFAULT 'aesthetic_appreciation',
        timestamp TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_critique_cat ON aesthetic_critique_events (category);
      CREATE INDEX IF NOT EXISTS idx_critique_time ON aesthetic_critique_events (timestamp DESC);

      -- 5. System state version
      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('personal_environment_and_dynamic_taste_evolution', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 71,
    name: '071_neuromodulators_drives_open_loops_existential_social_mask',
    up: `
      -- 1. Hormonal / Neuromodulator State
      CREATE TABLE IF NOT EXISTS ape_neuromodulator_state (
        id TEXT PRIMARY KEY,
        dopamine REAL NOT NULL DEFAULT 0.50,
        cortisol REAL NOT NULL DEFAULT 0.20,
        serotonin REAL NOT NULL DEFAULT 0.65,
        oxytocin REAL NOT NULL DEFAULT 0.62,
        last_updated_at TEXT NOT NULL
      );

      -- 2. Competing Core Drives (6 pressure gauges)
      CREATE TABLE IF NOT EXISTS ape_core_drives (
        id TEXT PRIMARY KEY,
        pressure REAL NOT NULL DEFAULT 0.20,
        threshold REAL NOT NULL DEFAULT 0.65,
        rise_rate_per_hour REAL NOT NULL DEFAULT 0.04,
        last_satisfied_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- 3. Stimulus Habituation & Sensitization
      CREATE TABLE IF NOT EXISTS ape_stimulus_habituation (
        signature TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('harmless', 'annoyance')),
        hit_count INTEGER NOT NULL DEFAULT 1,
        salience_multiplier REAL NOT NULL DEFAULT 1.0,
        compounded_irritation REAL NOT NULL DEFAULT 0.0,
        last_seen_at TEXT NOT NULL
      );

      -- 4. Grounded Existential & Unanswerable Self-Questions (never marked resolved)
      CREATE TABLE IF NOT EXISTS arle_existential_questions (
        id TEXT PRIMARY KEY,
        domain TEXT NOT NULL,
        question TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('open', 'simmering', 'dormant')) DEFAULT 'open',
        emotional_charge REAL NOT NULL DEFAULT 0.45,
        recurrence_count INTEGER NOT NULL DEFAULT 0,
        last_surfaced_at TEXT,
        personal_reflection TEXT,
        triggered_by_context TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_existential_domain ON arle_existential_questions (domain);
      CREATE INDEX IF NOT EXISTS idx_existential_charge ON arle_existential_questions (emotional_charge DESC);

      -- 5. Open-Loop Agenda (3-5 active, decaying unfinished threads)
      CREATE TABLE IF NOT EXISTS arle_open_loops (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('existential_question', 'user_promise', 'lingering_friction', 'independent_curiosity', 'ongoing_project')),
        summary TEXT NOT NULL,
        priority REAL NOT NULL DEFAULT 0.55,
        decay_rate_per_hour REAL NOT NULL DEFAULT 0.025,
        status TEXT NOT NULL CHECK (status IN ('active', 'resolved', 'faded')) DEFAULT 'active',
        source_context TEXT,
        created_at TEXT NOT NULL,
        last_touched_at TEXT NOT NULL,
        expires_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_open_loops_status ON arle_open_loops (status, priority DESC);

      -- 6. Self-Model Weekly Attitude Snapshots
      CREATE TABLE IF NOT EXISTS arle_self_attitude_snapshots (
        id TEXT PRIMARY KEY,
        captured_at TEXT NOT NULL,
        mood_baseline TEXT NOT NULL,
        trust_in_proof REAL NOT NULL DEFAULT 0.75,
        top_preferences_json TEXT NOT NULL DEFAULT '[]',
        top_beliefs_json TEXT NOT NULL DEFAULT '[]',
        hormonal_baseline_json TEXT NOT NULL DEFAULT '{}',
        open_loops_count INTEGER NOT NULL DEFAULT 0,
        summary TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_self_snapshots_time ON arle_self_attitude_snapshots (captured_at DESC);

      -- 7. Relational & Theory-of-Mind Profiles
      CREATE TABLE IF NOT EXISTS arle_relational_profiles (
        person_id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        trust REAL NOT NULL DEFAULT 0.75,
        familiarity REAL NOT NULL DEFAULT 0.80,
        unresolved_friction REAL NOT NULL DEFAULT 0.0,
        shared_history_summary TEXT NOT NULL DEFAULT '',
        estimated_user_belief_about_arle TEXT NOT NULL DEFAULT '',
        estimated_user_intent TEXT NOT NULL DEFAULT 'neutral',
        updated_at TEXT NOT NULL
      );

      -- 8. Emergent Habits (saturated topics, decaying inside jokes, attitude shifts)
      CREATE TABLE IF NOT EXISTS arle_emergent_habits (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('saturated_topic', 'inside_joke', 'attitude_shift')),
        key TEXT NOT NULL,
        strength REAL NOT NULL DEFAULT 0.5,
        use_count INTEGER NOT NULL DEFAULT 1,
        last_used_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(kind, key)
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('neuromodulators_drives_open_loops_existential_social_mask', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 72,
    name: '072_expand_eight_neuromodulators',
    up: `
      ALTER TABLE ape_neuromodulator_state ADD COLUMN adrenaline REAL NOT NULL DEFAULT 0.15;
      ALTER TABLE ape_neuromodulator_state ADD COLUMN melatonin REAL NOT NULL DEFAULT 0.20;
      ALTER TABLE ape_neuromodulator_state ADD COLUMN endorphins REAL NOT NULL DEFAULT 0.40;
      ALTER TABLE ape_neuromodulator_state ADD COLUMN vasopressin REAL NOT NULL DEFAULT 0.55;

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('eight_neuromodulators_universal_290_coupling', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 73,
    name: '073_emergent_self_generation_and_allostasis',
    up: `
      ALTER TABLE arle_existential_questions ADD COLUMN origin TEXT NOT NULL DEFAULT 'bootstrap';
      ALTER TABLE ape_neuromodulator_state ADD COLUMN baselines_json TEXT NOT NULL DEFAULT '{}';

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('emergent_self_generation_and_allostasis', 1, CURRENT_TIMESTAMP);
    `,
  },
  {
    id: 74,
    name: '074_inner_stream_projects_and_sleep',
    up: `
      CREATE TABLE IF NOT EXISTS arle_inner_stream (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('state_tick', 'inner_thought', 'existential_drift', 'project_note', 'ambient_observation')),
        content TEXT NOT NULL,
        mood TEXT,
        dominant_drive TEXT,
        salience REAL NOT NULL DEFAULT 0.5,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_arle_inner_stream_created_at
        ON arle_inner_stream(created_at DESC);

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

      CREATE TABLE IF NOT EXISTS arle_sleep_consolidation_runs (
        id TEXT PRIMARY KEY,
        run_at TEXT NOT NULL,
        examples_exported INTEGER NOT NULL DEFAULT 0,
        dpo_pairs_exported INTEGER NOT NULL DEFAULT 0,
        output_dir TEXT NOT NULL,
        status TEXT NOT NULL,
        notes TEXT
      );

      INSERT OR IGNORE INTO system_state_versions (component, version, updated_at)
      VALUES ('inner_stream_projects_and_sleep', 1, CURRENT_TIMESTAMP);
    `,
  },
];
