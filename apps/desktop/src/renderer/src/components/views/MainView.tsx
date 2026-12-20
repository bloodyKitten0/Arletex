import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Database,
  Activity,
  Layers,
  Brain,
  Eye,
  Terminal,
  RefreshCw,
  ShieldCheck,
  Zap,
} from 'lucide-react';

interface MainViewProps {
  onNavigateSection?: (section: string) => void;
  [key: string]: any;
}

export const MainView: React.FC<MainViewProps> = ({ onNavigateSection }) => {
  const [engineState, setEngineState] = useState<any>(null);
  const [healthInfo, setHealthInfo] = useState<any>(null);
  const [autonomyInfo, setAutonomyInfo] = useState<any>(null);
  const [docCount, setDocCount] = useState<number | null>(null);
  const [memoryCount, setMemoryCount] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<string>('Never');

  const fetchDiagnostics = async () => {
    const api = window.arletexApi;
    if (!api) return;
    setIsLoading(true);
    try {
      const [apeRes, healthRes, autoRes, docsRes, memRes] = await Promise.allSettled([
        api.getApeState(),
        api.checkInferenceHealth(),
        api.getAutonomyStatus(),
        api.listKnowledgeDocuments?.() ??
          Promise.resolve({ success: false as const, error: 'unavailable' }),
        api.listMemories({ limit: 500 }),
      ]);

      if (apeRes.status === 'fulfilled' && apeRes.value?.success) {
        setEngineState(apeRes.value.data);
      }
      if (healthRes.status === 'fulfilled' && healthRes.value?.success) {
        setHealthInfo(healthRes.value.data);
      }
      if (autoRes.status === 'fulfilled' && autoRes.value?.success) {
        setAutonomyInfo(autoRes.value.data);
      }
      if (docsRes.status === 'fulfilled' && docsRes.value?.success) {
        const docs = (docsRes.value.data as any)?.documents;
        setDocCount(Array.isArray(docs) ? docs.length : null);
      }
      if (memRes.status === 'fulfilled' && memRes.value?.success) {
        setMemoryCount(Array.isArray(memRes.value.data) ? memRes.value.data.length : null);
      }

      setLastRefreshed(new Date().toLocaleTimeString());
    } catch (e) {
      console.error('Failed to fetch developer diagnostics', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchDiagnostics();
    const interval = setInterval(fetchDiagnostics, 5000);
    return () => clearInterval(interval);
  }, []);

  const pad = engineState?.affective?.pad ?? engineState?.pad ?? null;
  const mood = engineState?.affective?.currentMood ?? engineState?.currentMood ?? 'Unavailable';
  const activeEmotions =
    engineState?.affective?.activeEmotions ?? engineState?.activeEmotions ?? [];
  const activeModelName =
    healthInfo?.modelLoaded || (healthInfo?.status === 'ready' ? 'Connected' : 'Unavailable');
  const inferenceStatus = healthInfo?.status || 'disconnected';

  return (
    <div
      style={{
        flex: 1,
        height: '100%',
        backgroundColor: 'var(--dev-bg-base)',
        color: 'var(--dev-text-primary)',
        fontFamily: 'var(--font-human)',
        overflowY: 'auto',
        padding: '24px 32px',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
      }}
    >
      {/* Developer Subsystem Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--dev-border-subtle)',
          paddingBottom: '16px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span
              style={{
                fontFamily: 'var(--font-human)',
                fontSize: '18px',
                fontWeight: 700,
                letterSpacing: '-0.3px',
                color: 'var(--dev-text-primary)',
              }}
            >
              Arletex Subsystem Command Center
            </span>
            <span
              style={{
                fontSize: '11px',
                padding: '2px 8px',
                borderRadius: '4px',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                color: 'var(--dev-accent-emerald)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
              }}
            >
              COGNITIVE OS ONLINE
            </span>
          </div>
          <p
            style={{
              fontSize: '12px',
              color: 'var(--dev-text-secondary)',
              marginTop: '4px',
              fontFamily: 'var(--font-human)',
            }}
          >
            Subsystem inspection, hardware telemetry, APE cognitive engine diagnostics, and LoRA
            specialization hub.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '11px', color: 'var(--dev-text-muted)' }}>
            Refreshed: {lastRefreshed}
          </span>
          <button
            onClick={fetchDiagnostics}
            disabled={isLoading}
            title="Refresh telemetry"
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              backgroundColor: 'var(--dev-bg-elevated)',
              border: '1px solid var(--dev-border-subtle)',
              color: 'var(--dev-text-secondary)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
            }}
          >
            <RefreshCw size={13} className={isLoading ? 'spin' : ''} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Grid: 3 Telemetry Columns */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '20px',
        }}
      >
        {/* Hardware & Inference Gateway */}
        <div
          style={{
            backgroundColor: 'var(--dev-bg-surface)',
            border: '1px solid var(--dev-border-subtle)',
            borderRadius: '8px',
            padding: '18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: 'var(--dev-accent-cyan)',
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            <Cpu size={16} />
            <span>INFERENCE GATEWAY & VULKAN</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>Active Model:</span>
              <span style={{ color: 'var(--dev-text-primary)' }}>{activeModelName}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>Inference Status:</span>
              <span
                style={{
                  color: inferenceStatus === 'ready' ? 'var(--dev-accent-emerald)' : '#f59e0b',
                }}
              >
                {inferenceStatus}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>Endpoint:</span>
              <span>{healthInfo?.url || 'Unavailable'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>Latency:</span>
              <span>
                {typeof healthInfo?.latencyMs === 'number'
                  ? `${healthInfo.latencyMs} ms`
                  : 'Unavailable'}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>Provider:</span>
              <span>{healthInfo?.provider || 'Unavailable'}</span>
            </div>
          </div>
        </div>

        {/* Cognitive Engine (APE 6-Engines) */}
        <div
          style={{
            backgroundColor: 'var(--dev-bg-surface)',
            border: '1px solid var(--dev-border-subtle)',
            borderRadius: '8px',
            padding: '18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: 'var(--dev-accent-emerald)',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              <Brain size={16} />
              <span>COGNITIVE ENGINE (APE)</span>
            </div>
            {onNavigateSection && (
              <button
                onClick={() => onNavigateSection('emo')}
                style={{ fontSize: '11px', color: 'var(--dev-accent-cyan)' }}
              >
                Inspect Emo →
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>Current Mood:</span>
              <span style={{ color: '#fbbf24', fontWeight: 600 }}>{mood}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>PAD Dimensions:</span>
              <span>
                {pad ? (
                  <>
                    V:{' '}
                    <span style={{ color: pad.valence >= 0 ? '#10b981' : '#ef4444' }}>
                      {pad.valence > 0 ? `+${pad.valence.toFixed(2)}` : pad.valence.toFixed(2)}
                    </span>{' '}
                    | A: {pad.arousal.toFixed(2)} | D: {pad.dominance.toFixed(2)}
                  </>
                ) : (
                  'Unavailable'
                )}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>Active Emotions:</span>
              <span>{engineState ? `${activeEmotions.length} coexisting` : 'Unavailable'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>Autonomous Agency Loop:</span>
              <span
                style={{
                  color: autonomyInfo?.isEnabled
                    ? 'var(--dev-accent-emerald)'
                    : 'var(--dev-text-muted)',
                }}
              >
                {autonomyInfo ? (autonomyInfo.isEnabled ? 'Enabled' : 'Paused') : 'Unavailable'}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>APE Backend:</span>
              <span style={{ color: engineState ? 'var(--dev-accent-emerald)' : '#f59e0b' }}>
                {engineState ? 'Live' : 'Unavailable'}
              </span>
            </div>
          </div>
        </div>

        {/* LoRA Specialization & PhD Ingestion */}
        <div
          style={{
            backgroundColor: 'var(--dev-bg-surface)',
            border: '1px solid var(--dev-border-subtle)',
            borderRadius: '8px',
            padding: '18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: 'var(--dev-accent-purple)',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              <Zap size={16} />
              <span>LORA SPECIALIZATION HUB</span>
            </div>
            {onNavigateSection && (
              <button
                onClick={() => onNavigateSection('memory')}
                style={{ fontSize: '11px', color: 'var(--dev-accent-cyan)' }}
              >
                Inspect Knowledge →
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>Stored Memories:</span>
              <span style={{ color: 'var(--dev-text-primary)' }}>
                {memoryCount !== null ? memoryCount : 'Unavailable'}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>Ingested Documents:</span>
              <span>{docCount !== null ? docCount : 'Unavailable'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>LoRA Adapter Registry:</span>
              <span style={{ color: 'var(--dev-text-muted)' }}>Not exposed via API</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--dev-text-muted)' }}>Benchmark Telemetry:</span>
              <span style={{ color: 'var(--dev-text-muted)' }}>
                Run CLI benchmark for live score
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Subsystem Navigation Cards */}
      <div style={{ marginTop: '8px' }}>
        <div
          style={{
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--dev-text-secondary)',
            marginBottom: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Layers size={15} />
          <span>SUBSYSTEM LABORATORIES & DIAGNOSTIC VIEWS</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '12px',
          }}
        >
          {[
            {
              id: 'emo',
              title: 'APE Emotional Repertoire',
              sentences: [
                '148 Experiential States across 11 domains.',
                'Inspect real-time cognitive appraisal graphs and decay dynamics.',
              ],
              icon: Activity,
              color: 'var(--dev-accent-cyan)',
            },
            {
              id: 'memory',
              title: 'Memory & Knowledge Ledger',
              sentences: [
                'Autobiographical memory store and RAG vector indices.',
                'Persisted knowledge decoupled from ephemeral model weights.',
              ],
              icon: Database,
              color: 'var(--dev-accent-purple)',
            },
            {
              id: 'history',
              title: 'Cognitive Event Stream',
              sentences: [
                'State transition ledger and audit trail.',
                'Chronological session logs and reasoning trajectory inspection.',
              ],
              icon: Terminal,
              color: 'var(--dev-accent-emerald)',
            },
            {
              id: 'environment',
              title: 'Perception & Hardware Matrix',
              sentences: [
                'Screen OCR and acoustic frequency monitor.',
                'Vulkan compute shaders, hardware boundaries, and device sandboxing.',
              ],
              icon: Eye,
              color: 'var(--dev-accent-amber)',
            },
            {
              id: 'activities',
              title: 'Autonomous Agency',
              sentences: [
                'Autonomous agency loops and pursuit queue.',
                'Background task execution, goal evaluation, and tool calling.',
              ],
              icon: Zap,
              color: '#f43f5e',
            },
          ].map((item) => {
            const IconComponent = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => onNavigateSection?.(item.id)}
                style={{
                  backgroundColor: 'var(--dev-bg-surface)',
                  border: '1px solid var(--dev-border-subtle)',
                  borderRadius: '8px',
                  padding: '16px',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  cursor: 'pointer',
                  transition: 'border-color 0.15s ease',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', color: item.color }}
                >
                  <IconComponent size={16} />
                  <span style={{ fontSize: '13px', fontWeight: 600 }}>{item.title}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {item.sentences.map((sentence, idx) => (
                    <div
                      key={idx}
                      style={{
                        fontSize: '12px',
                        color: 'var(--dev-text-secondary)',
                        lineHeight: '1.55',
                      }}
                    >
                      {sentence}
                    </div>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Architecture & Reliability Audit Ledger */}
      <div
        style={{
          backgroundColor: 'var(--dev-bg-surface)',
          border: '1px solid var(--dev-border-subtle)',
          borderRadius: '8px',
          padding: '18px',
          marginTop: 'auto',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '14px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: 'var(--dev-accent-emerald)',
            }}
          >
            <ShieldCheck size={16} />
            <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.5px' }}>
              SYSTEM INTEGRITY & ARCHITECTURAL INVARIANTS
            </span>
          </div>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--dev-text-muted)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            Zero Fake Mocks • PyTorch Weights • Pure UI Separation
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '14px',
            fontSize: '12px',
            lineHeight: '1.6',
            color: 'var(--dev-text-secondary)',
          }}
        >
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <span style={{ color: 'var(--dev-accent-cyan)', fontWeight: 700, fontSize: '14px' }}>
              •
            </span>
            <div>
              <strong style={{ color: 'var(--dev-text-primary)' }}>Human Experience:</strong> Clean
              companion dialogue at <code>npm run arle</code>.
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <span style={{ color: 'var(--dev-accent-emerald)', fontWeight: 700, fontSize: '14px' }}>
              •
            </span>
            <div>
              <strong style={{ color: 'var(--dev-text-primary)' }}>Cognitive OS Laboratory:</strong>{' '}
              Pure developer toolbox at <code>npm run arletex</code>.
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <span style={{ color: 'var(--dev-accent-purple)', fontWeight: 700, fontSize: '14px' }}>
              •
            </span>
            <div>
              <strong style={{ color: 'var(--dev-text-primary)' }}>Knowledge Ledger:</strong> SQLite
              with schema migrations 001–073.
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <span style={{ color: 'var(--dev-accent-amber)', fontWeight: 700, fontSize: '14px' }}>
              •
            </span>
            <div>
              <strong style={{ color: 'var(--dev-text-primary)' }}>Hardware Target:</strong> ASUS
              ROG Ally X (24GB Unified LPDDR5X).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
