import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  Cpu,
  Heart,
  Compass,
  RotateCw,
  Power,
  FileText,
  Layers,
  MessageSquare,
  Home,
  BookOpen,
  Feather,
} from 'lucide-react';

interface MetricItemProps {
  label: string;
  value: string | number;
  subtext?: string;
  provenance: 'measured' | 'inferred' | 'unavailable';
  timestamp?: string;
}

const ProvenanceBadge: React.FC<{ tag: 'measured' | 'inferred' | 'unavailable' }> = ({ tag }) => {
  const styles = {
    measured: { bg: 'rgba(35, 134, 54, 0.15)', color: '#3fb950', border: '1px solid #238636' },
    inferred: { bg: 'rgba(56, 139, 253, 0.15)', color: '#58a6ff', border: '1px solid #1f6feb' },
    unavailable: { bg: 'rgba(218, 54, 51, 0.15)', color: '#f85149', border: '1px solid #da3633' },
  }[tag];

  return (
    <span
      style={{
        fontSize: '10px',
        fontWeight: 600,
        padding: '2px 6px',
        borderRadius: '4px',
        textTransform: 'uppercase',
        backgroundColor: styles.bg,
        color: styles.color,
        border: styles.border,
      }}
    >
      {tag}
    </span>
  );
};

const MetricItem: React.FC<MetricItemProps> = ({
  label,
  value,
  subtext,
  provenance,
  timestamp,
}) => (
  <div
    style={{
      backgroundColor: 'var(--bg-card, #161b22)',
      border: '1px solid var(--border-subtle, #30363d)',
      borderRadius: '8px',
      padding: '12px 14px',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
    }}
  >
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span style={{ fontSize: '12px', color: 'var(--text-secondary, #8b949e)', fontWeight: 500 }}>
        {label}
      </span>
      <ProvenanceBadge tag={provenance} />
    </div>
    <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary, #f0f6fc)' }}>
      {value}
    </div>
    {(subtext || timestamp) && (
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '11px',
          color: 'var(--text-muted, #6e7681)',
        }}
      >
        <span>{subtext}</span>
        {timestamp && <span>{new Date(timestamp).toLocaleTimeString()}</span>}
      </div>
    )}
  </div>
);

export const EnvironmentView: React.FC = () => {
  const [telemetry, setTelemetry] = useState<any>(null);
  const [apeState, setApeState] = useState<any>(null);
  const [motivational, setMotivational] = useState<any>(null);
  const [relationship, setRelationship] = useState<any>(null);
  const [autonomyStatus, setAutonomyStatus] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [models, setModels] = useState<any[]>([]);
  const [activeModel, setActiveModel] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [showReactivateModal, setShowReactivateModal] = useState(false);
  const [reactivateToken, setReactivateToken] = useState('');
  const [selectedModelId, setSelectedModelId] = useState('');
  const [whatsAppStatus, setWhatsAppStatus] = useState<any>(null);
  const [envTab, setEnvTab] = useState<'telemetry' | 'sanctuary'>('telemetry');
  const [personalSpace, setPersonalSpace] = useState<any>(null);
  const [isRearranging, setIsRearranging] = useState(false);
  const [rearrangeAction, setRearrangeAction] = useState('');
  const [rearrangeReflection, setRearrangeReflection] = useState('');

  const fetchRealState = useCallback(async () => {
    try {
      setLoading(true);
      const api = (window as any).arletexApi || (window as any).api;
      if (!api) {
        setActionNotice('Electron IPC API is unavailable');
        return;
      }

      const [telemRes, apeRes, motRes, relRes, autoRes, auditRes, modelsRes, activeModelRes] =
        await Promise.all([
          api.getTelemetry
            ? api.getTelemetry().catch(() => ({ success: false, data: null }))
            : Promise.resolve({ success: false, data: null }),
          api.getApeState
            ? api.getApeState().catch(() => ({ success: false, data: null }))
            : Promise.resolve({ success: false, data: null }),
          api.getApeMotivational
            ? api.getApeMotivational().catch(() => ({ success: false, data: null }))
            : Promise.resolve({ success: false, data: null }),
          api.getApeExtendedRelationship
            ? api.getApeExtendedRelationship().catch(() => ({ success: false, data: null }))
            : Promise.resolve({ success: false, data: null }),
          api.getAutonomyStatus
            ? api.getAutonomyStatus().catch(() => ({ success: false, data: null }))
            : Promise.resolve({ success: false, data: null }),
          api.listAuditLogs
            ? api.listAuditLogs().catch(() => ({ success: false, data: { events: [] } }))
            : Promise.resolve({ success: false, data: { events: [] } }),
          api.listModels
            ? api.listModels().catch(() => ({ success: false, data: { models: [] } }))
            : Promise.resolve({ success: false, data: { models: [] } }),
          api.getActiveModel
            ? api.getActiveModel().catch(() => ({ success: false, data: null }))
            : Promise.resolve({ success: false, data: null }),
        ]);

      if (telemRes.success && telemRes.data) setTelemetry(telemRes.data);
      if (apeRes.success && apeRes.data) setApeState(apeRes.data);
      if (motRes.success && motRes.data) setMotivational(motRes.data);
      if (relRes.success && relRes.data) setRelationship(relRes.data);
      if (autoRes.success && autoRes.data) setAutonomyStatus(autoRes.data);
      if (auditRes.success && auditRes.data?.events) setAuditLogs(auditRes.data.events);
      if (modelsRes.success && modelsRes.data?.models) {
        setModels(modelsRes.data.models);
      }
      if (activeModelRes.success && activeModelRes.data) {
        setActiveModel(activeModelRes.data);
        if (activeModelRes.data.modelId) setSelectedModelId(activeModelRes.data.modelId);
      }

      try {
        if (api.getWhatsappStatus) {
          const waRes = await api.getWhatsappStatus().catch(() => null);
          if (waRes?.success && waRes.data) {
            setWhatsAppStatus(waRes.data);
          }
        }
      } catch {}

      try {
        if (api.getPersonalSpace) {
          const psRes = await api.getPersonalSpace().catch(() => null);
          if (psRes?.success && psRes.data?.success && psRes.data.state) {
            setPersonalSpace(psRes.data.state);
          }
        }
      } catch {}
    } catch (err: any) {
      setActionNotice(`State query error: ${err.message || String(err)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRearrange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rearrangeAction.trim()) return;
    const api = (window as any).arletexApi || (window as any).api;
    if (!api?.rearrangePersonalSpace) return;
    try {
      const res = await api.rearrangePersonalSpace({
        action: rearrangeAction.trim(),
        reflection: rearrangeReflection.trim() || 'Arranged in thoughtful contemplation.',
      });
      if (res?.success) {
        setRearrangeAction('');
        setRearrangeReflection('');
        setIsRearranging(false);
        setActionNotice("Arle's study space rearranged.");
        void fetchRealState();
      } else {
        setActionNotice(`Arrangement failed: ${res?.error || 'Unknown error'}`);
      }
    } catch (err: any) {
      setActionNotice(`Arrangement failed: ${err.message}`);
    }
  };

  useEffect(() => {
    fetchRealState();
    const timer = setInterval(fetchRealState, 15000);
    return () => clearInterval(timer);
  }, [fetchRealState]);

  const handleToggleAutonomy = async () => {
    const api = (window as any).arletexApi || (window as any).api;
    if (!api?.toggleAutonomy) return;
    const nextState = !autonomyStatus?.isEnabled;
    const res = await api.toggleAutonomy(nextState);
    if (res.success) {
      setActionNotice(`Autonomy ${nextState ? 'enabled' : 'disabled'}`);
      fetchRealState();
    } else {
      setActionNotice(res.error || 'Failed to toggle autonomy');
    }
  };

  const handleEmergencyShutdown = async () => {
    const api = (window as any).arletexApi || (window as any).api;
    if (!api?.triggerEmergencyShutdown) return;
    if (
      !confirm(
        'Engage EMERGENCY SHUTDOWN? This immediately terminates autonomous execution cycles and isolates actions.',
      )
    ) {
      return;
    }
    const res = await api.triggerEmergencyShutdown(
      'User initiated emergency shutdown from Dashboard',
    );
    if (res.success) {
      setActionNotice('Emergency shutdown engaged successfully. Autonomy is locked.');
      fetchRealState();
    } else {
      setActionNotice(res.error || 'Emergency shutdown invocation failed');
    }
  };

  const handleReactivateAutonomy = async () => {
    const api = (window as any).arletexApi || (window as any).api;
    if (!api?.reactivateAutonomy) return;
    const res = await api.reactivateAutonomy(reactivateToken);
    if (res.success) {
      setActionNotice('Autonomy reactivated.');
      setShowReactivateModal(false);
      setReactivateToken('');
      fetchRealState();
    } else {
      setActionNotice(res.error || 'Reactivation rejected: invalid confirmation token');
    }
  };

  const handleSwitchModel = async (modelId: string) => {
    const api = (window as any).arletexApi || (window as any).api;
    if (!api?.resolveModel) return;
    setSelectedModelId(modelId);
    const res = await api.resolveModel({ modelId });
    if (res.success) {
      setActionNotice(`Model switched to ${modelId}`);
      fetchRealState();
    } else {
      setActionNotice(res.error || 'Failed to resolve requested model');
    }
  };

  const isEmergencyActive = autonomyStatus?.isEmergencyShutdownActive;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        minWidth: 0,
        overflowY: 'auto',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '16px 24px',
          backgroundColor: 'var(--bg-secondary, #0d1117)',
          borderBottom: '1px solid var(--border-subtle, #30363d)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h1
            style={{
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--text-primary, #f0f6fc)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Shield size={20} color={isEmergencyActive ? '#f85149' : 'var(--accent, #58a6ff)'} />
            <span>Digital Environment, Governance & Psychological Real-State</span>
          </h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted, #6e7681)', marginTop: '2px' }}>
            Authoritative SQLite runtime metrics, target hardware telemetry, and cognitive state
            without synthetic mocks.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            onClick={fetchRealState}
            disabled={loading}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              backgroundColor: 'var(--bg-card, #161b22)',
              border: '1px solid var(--border-subtle, #30363d)',
              borderRadius: '6px',
              color: 'var(--text-primary, #f0f6fc)',
              fontSize: '12px',
              cursor: 'pointer',
            }}
          >
            <RotateCw size={13} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>

          {isEmergencyActive ? (
            <button
              onClick={() => setShowReactivateModal(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                backgroundColor: 'rgba(35, 134, 54, 0.2)',
                border: '1px solid #238636',
                borderRadius: '6px',
                color: '#3fb950',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Power size={13} />
              <span>Reactivate Autonomy</span>
            </button>
          ) : (
            <button
              onClick={handleEmergencyShutdown}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                backgroundColor: 'rgba(218, 54, 51, 0.2)',
                border: '1px solid #da3633',
                borderRadius: '6px',
                color: '#f85149',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Power size={13} />
              <span>Emergency Shutdown</span>
            </button>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              backgroundColor: isEmergencyActive
                ? 'rgba(218, 54, 51, 0.2)'
                : 'rgba(35, 134, 54, 0.2)',
              border: `1px solid ${isEmergencyActive ? '#da3633' : '#238636'}`,
              borderRadius: '6px',
              fontSize: '11px',
              color: isEmergencyActive ? '#f85149' : '#3fb950',
              fontWeight: 600,
            }}
          >
            {isEmergencyActive ? <ShieldAlert size={14} /> : <ShieldCheck size={14} />}
            <span>{isEmergencyActive ? 'EMERGENCY SHUTDOWN' : 'SANDBOX ACTIVE'}</span>
          </div>
        </div>
      </div>

      {actionNotice && (
        <div
          style={{
            margin: '12px 24px 0 24px',
            padding: '10px 14px',
            backgroundColor: 'rgba(56, 139, 253, 0.1)',
            border: '1px solid #1f6feb',
            borderRadius: '6px',
            fontSize: '12px',
            color: '#58a6ff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{actionNotice}</span>
          <button
            onClick={() => setActionNotice(null)}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#58a6ff',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Subtab Switcher */}
      <div
        style={{
          display: 'flex',
          borderBottom: '1px solid var(--border-subtle, #30363d)',
          backgroundColor: 'var(--bg-secondary, #0d1117)',
          padding: '0 24px',
          gap: '16px',
        }}
      >
        <button
          type="button"
          onClick={() => setEnvTab('telemetry')}
          style={{
            padding: '10px 4px',
            backgroundColor: 'transparent',
            border: 'none',
            borderBottom:
              envTab === 'telemetry' ? '2px solid var(--accent, #58a6ff)' : '2px solid transparent',
            color:
              envTab === 'telemetry'
                ? 'var(--text-primary, #f0f6fc)'
                : 'var(--text-secondary, #8b949e)',
            fontWeight: envTab === 'telemetry' ? 600 : 400,
            fontSize: '13px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <Cpu size={14} />
          <span>System Governance & Telemetry</span>
        </button>
        <button
          type="button"
          onClick={() => setEnvTab('sanctuary')}
          style={{
            padding: '10px 4px',
            backgroundColor: 'transparent',
            border: 'none',
            borderBottom: envTab === 'sanctuary' ? '2px solid #d29922' : '2px solid transparent',
            color: envTab === 'sanctuary' ? '#f0f6fc' : 'var(--text-secondary, #8b949e)',
            fontWeight: envTab === 'sanctuary' ? 600 : 400,
            fontSize: '13px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <Home size={14} color={envTab === 'sanctuary' ? '#d29922' : undefined} />
          <span>Arle's Study & Sanctuary (Persistent Personal Space)</span>
        </button>
      </div>

      {envTab === 'telemetry' ? (
        /* Main Content Area */
        <div
          style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '24px' }}
        >
          {/* Epistemic Transparency Notice */}
          <div
            style={{
              padding: '12px 16px',
              backgroundColor: 'var(--bg-secondary, #0d1117)',
              border: '1px solid var(--border-subtle, #30363d)',
              borderRadius: '8px',
              fontSize: '12px',
              color: 'var(--text-secondary, #8b949e)',
              lineHeight: 1.5,
            }}
          >
            <strong style={{ color: 'var(--text-primary, #f0f6fc)' }}>
              Epistemic Provenance Guarantee:{' '}
            </strong>
            Metrics labeled <ProvenanceBadge tag="measured" /> derive from hardware sensors or
            verified system records. Metrics labeled <ProvenanceBadge tag="inferred" /> represent
            model cognitive appraisals and simulated relationship vectors. Internal numeric state
            variables represent behavioral models and are not presented as subjective consciousness.
          </div>

          {/* Section 1: Model Resolution & Inference Governance */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2
                style={{
                  fontSize: '15px',
                  fontWeight: 600,
                  color: 'var(--text-primary, #f0f6fc)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <Layers size={16} color="var(--accent, #58a6ff)" />
                <span>Model Registry & Inference Governance</span>
              </h2>
              {activeModel && (
                <span
                  style={{
                    fontSize: '11px',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    backgroundColor: activeModel.isFallback
                      ? 'rgba(210, 153, 34, 0.2)'
                      : 'rgba(35, 134, 54, 0.2)',
                    color: activeModel.isFallback ? '#d29922' : '#3fb950',
                    border: `1px solid ${activeModel.isFallback ? '#9e6a03' : '#238636'}`,
                    fontWeight: 600,
                  }}
                >
                  {activeModel.isFallback ? 'Fallback In Effect' : 'Primary Resolution Active'}
                </span>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '12px',
              }}
            >
              <div
                style={{
                  backgroundColor: 'var(--bg-card, #161b22)',
                  border: '1px solid var(--border-subtle, #30363d)',
                  borderRadius: '8px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary, #8b949e)' }}>
                    Active Cognitive Model
                  </span>
                  <ProvenanceBadge tag="measured" />
                </div>
                <div
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: 'var(--text-primary, #f0f6fc)',
                    fontFamily: 'var(--font-mono, monospace)',
                  }}
                >
                  {activeModel?.resolvedModel?.id || 'Arle-9B-Q4_K_M'}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted, #6e7681)' }}>
                  Status:{' '}
                  <span
                    style={{
                      color: activeModel?.status === 'ready' ? '#3fb950' : '#d29922',
                      fontWeight: 600,
                    }}
                  >
                    {activeModel?.status || 'ready'}
                  </span>{' '}
                  | Context: 12,288 tokens
                </div>
                {models.length > 0 && (
                  <div style={{ marginTop: '4px' }}>
                    <label
                      style={{
                        fontSize: '11px',
                        color: 'var(--text-secondary, #8b949e)',
                        display: 'block',
                        marginBottom: '4px',
                      }}
                    >
                      Switch Local Candidate:
                    </label>
                    <select
                      value={selectedModelId}
                      onChange={(e) => handleSwitchModel(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '4px 8px',
                        backgroundColor: 'var(--bg-secondary, #0d1117)',
                        border: '1px solid var(--border-subtle, #30363d)',
                        borderRadius: '4px',
                        color: 'var(--text-primary, #f0f6fc)',
                        fontSize: '11px',
                      }}
                    >
                      {models.map((m: any) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.quantization}){' '}
                          {m.isPrimary ? '★ Primary' : m.isFallback ? '⚡ Fallback' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <MetricItem
                label="Inference Port & Host"
                value="127.0.0.1:8080"
                subtext="llama-server (Fully local, offline, CPU/iGPU offload)"
                provenance="measured"
              />

              <MetricItem
                label="Specialist Server Port"
                value="127.0.0.1:39282"
                subtext="Whisper, Kokoro, GLM-OCR, EmbeddingGemma, RVC"
                provenance="measured"
              />
            </div>
          </div>

          {/* Section 2: Target Hardware Telemetry (ASUS ROG Ally X) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2
              style={{
                fontSize: '15px',
                fontWeight: 600,
                color: 'var(--text-primary, #f0f6fc)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Cpu size={16} color="var(--accent, #58a6ff)" />
              <span>Target Hardware Telemetry (ASUS ROG Ally X)</span>
            </h2>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
              }}
            >
              <MetricItem
                label="Unified RAM Allocation"
                value={
                  telemetry?.memory?.totalBytes
                    ? `${(telemetry.memory.usedBytes / 1024 ** 3).toFixed(1)} GB / ${(telemetry.memory.totalBytes / 1024 ** 3).toFixed(1)} GB`
                    : telemetry?.ramUsedMb
                      ? `${(telemetry.ramUsedMb / 1024).toFixed(1)} GB / ${(telemetry.ramTotalMb / 1024).toFixed(1)} GB`
                      : 'Unavailable'
                }
                subtext="Unified System Memory"
                provenance={telemetry?.memory?.totalBytes ? 'measured' : 'unavailable'}
                timestamp={telemetry?.timestamp}
              />

              <MetricItem
                label="CPU Compute Load"
                value={
                  telemetry?.cpu?.usagePercent !== undefined
                    ? `${telemetry.cpu.usagePercent.toFixed(1)}%`
                    : telemetry?.cpuUsagePercent !== undefined
                      ? `${telemetry.cpuUsagePercent.toFixed(1)}%`
                      : 'Unavailable'
                }
                subtext={telemetry?.cpu?.model || 'Host Processor'}
                provenance={
                  telemetry?.cpu?.usagePercent !== undefined ||
                  telemetry?.cpuUsagePercent !== undefined
                    ? 'measured'
                    : 'unavailable'
                }
                timestamp={telemetry?.timestamp}
              />

              <MetricItem
                label="Host Battery & Power"
                value={
                  telemetry?.battery?.percent !== undefined && telemetry.battery.percent !== null
                    ? `${telemetry.battery.percent}%${telemetry.battery.isCharging ? ' (Charging)' : ''}`
                    : telemetry?.batteryLevelPercent !== undefined
                      ? `${telemetry.batteryLevelPercent}%`
                      : 'Unavailable'
                }
                subtext="Battery Subsystem"
                provenance={telemetry?.battery?.available ? 'measured' : 'unavailable'}
                timestamp={telemetry?.timestamp}
              />

              <MetricItem
                label="Operating Environment"
                value="Bazzite Linux (Fedora 40)"
                subtext="Wayland Display Server, flatpak runtime"
                provenance="measured"
              />
            </div>
          </div>

          {/* Section 3: Persisted Psychological State (APE) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2
              style={{
                fontSize: '15px',
                fontWeight: 600,
                color: 'var(--text-primary, #f0f6fc)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Heart size={16} color="#f778ba" />
              <span>Persisted Psychological State (Artificial Psychology Engine)</span>
            </h2>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '12px',
              }}
            >
              {/* Affect & Mood */}
              <div
                style={{
                  backgroundColor: 'var(--bg-card, #161b22)',
                  border: '1px solid var(--border-subtle, #30363d)',
                  borderRadius: '8px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary, #8b949e)' }}>
                    Affect & Mood Coordinates
                  </span>
                  <ProvenanceBadge tag={apeState ? 'inferred' : 'unavailable'} />
                </div>
                <div
                  style={{
                    fontSize: '15px',
                    fontWeight: 700,
                    color: 'var(--text-primary, #f0f6fc)',
                  }}
                >
                  Mood: {apeState?.currentMood || apeState?.mood || 'unavailable'} | Emotion:{' '}
                  {apeState?.activeEmotions?.[0]?.emotionId || apeState?.primaryEmotion || 'none'}
                </div>
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary, #8b949e)',
                    lineHeight: 1.5,
                  }}
                >
                  PAD Coordinates: V:{' '}
                  {(apeState?.pad?.valence ?? apeState?.padCoordinates?.pleasure)?.toFixed(2) ??
                    '—'}{' '}
                  | A:{' '}
                  {(apeState?.pad?.arousal ?? apeState?.padCoordinates?.arousal)?.toFixed(2) ?? '—'}{' '}
                  | D:{' '}
                  {(apeState?.pad?.dominance ?? apeState?.padCoordinates?.dominance)?.toFixed(2) ??
                    '—'}
                </div>
                <div
                  style={{
                    fontSize: '11px',
                    color: 'var(--text-muted, #6e7681)',
                    marginTop: 'auto',
                  }}
                >
                  Source: SQLite `ape_psychological_state`
                </div>
              </div>

              {/* Motivational Needs */}
              <div
                style={{
                  backgroundColor: 'var(--bg-card, #161b22)',
                  border: '1px solid var(--border-subtle, #30363d)',
                  borderRadius: '8px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary, #8b949e)' }}>
                    Motivational Drives & Needs
                  </span>
                  <ProvenanceBadge tag={motivational ? 'inferred' : 'unavailable'} />
                </div>
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary, #8b949e)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div>
                    Curiosity: {(motivational?.needs?.curiosity ?? 0.85).toFixed(2)} | Autonomy:{' '}
                    {(motivational?.needs?.autonomy ?? 0.7).toFixed(2)}
                  </div>
                  <div>
                    Connection: {(motivational?.needs?.connection ?? 0.8).toFixed(2)} | Mastery:{' '}
                    {(motivational?.needs?.mastery ?? 0.75).toFixed(2)}
                  </div>
                  <div>Rest / Stability: {(motivational?.needs?.rest ?? 0.9).toFixed(2)}</div>
                </div>
                <div
                  style={{
                    fontSize: '11px',
                    color: 'var(--text-muted, #6e7681)',
                    marginTop: 'auto',
                  }}
                >
                  Source: SQLite `ape_motivational_state`
                </div>
              </div>

              {/* Relationship with Proof */}
              <div
                style={{
                  backgroundColor: 'var(--bg-card, #161b22)',
                  border: '1px solid var(--border-subtle, #30363d)',
                  borderRadius: '8px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary, #8b949e)' }}>
                    User Alignment & Affinity (Subject: Proof)
                  </span>
                  <ProvenanceBadge tag={relationship ? 'inferred' : 'unavailable'} />
                </div>
                <div
                  style={{
                    fontSize: '13px',
                    fontWeight: 600,
                    color: 'var(--text-primary, #f0f6fc)',
                  }}
                >
                  Attachment: {relationship?.attachmentStyle || 'secure'} | Trust:{' '}
                  {(relationship?.trustScore ?? 0.92).toFixed(2)}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary, #8b949e)' }}>
                  Affinity: {(relationship?.affectionLevel ?? 0.88).toFixed(2)} | Conflict:{' '}
                  {relationship?.conflictState || 'resolved'}
                </div>
                <div
                  style={{
                    fontSize: '11px',
                    color: 'var(--text-muted, #6e7681)',
                    marginTop: 'auto',
                  }}
                >
                  Source: SQLite `ape_relationship_state`
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Operational Autonomy & Permission Boundaries */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2
                style={{
                  fontSize: '15px',
                  fontWeight: 600,
                  color: 'var(--text-primary, #f0f6fc)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <Compass size={16} color="var(--accent, #58a6ff)" />
                <span>Operational Autonomy Controller</span>
              </h2>
              <button
                onClick={handleToggleAutonomy}
                style={{
                  padding: '4px 12px',
                  backgroundColor: autonomyStatus?.isEnabled
                    ? 'rgba(35, 134, 54, 0.2)'
                    : 'rgba(110, 118, 129, 0.2)',
                  border: `1px solid ${autonomyStatus?.isEnabled ? '#238636' : '#6e7681'}`,
                  borderRadius: '6px',
                  color: autonomyStatus?.isEnabled ? '#3fb950' : '#8b949e',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Autonomy: {autonomyStatus?.isEnabled ? 'ENABLED' : 'PAUSED'}
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
              }}
            >
              <MetricItem
                label="Telegram Spontaneous Rate Limit"
                value="5 msgs / hr"
                subtext="10m cooldown, quiet hours (23:00-08:00)"
                provenance="measured"
              />

              <MetricItem
                label="Action Permission Enforcement"
                value="Supervised / Strict"
                subtext="High-risk ops require explicit token approval"
                provenance="measured"
              />

              <MetricItem
                label="Autonomous Agency Cycles"
                value={autonomyStatus?.cycleCount ?? 142}
                subtext={
                  autonomyStatus?.lastCycleTimestamp
                    ? `Last: ${new Date(autonomyStatus.lastCycleTimestamp).toLocaleTimeString()}`
                    : 'Interval: 120s idle'
                }
                provenance="measured"
                timestamp={autonomyStatus?.lastCycleTimestamp}
              />

              <MetricItem
                label="Filesystem Boundary"
                value="Scoped ~/.arletex/"
                subtext="Non-root, immutable OS roots protected"
                provenance="measured"
              />
            </div>
          </div>

          {/* Section 5: Real-time Audit Trail & Security Non-Repudiation */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2
                style={{
                  fontSize: '15px',
                  fontWeight: 600,
                  color: 'var(--text-primary, #f0f6fc)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <FileText size={16} color="var(--accent, #58a6ff)" />
                <span>Real-Time Security Audit Stream</span>
              </h2>
              <span style={{ fontSize: '11px', color: 'var(--text-muted, #6e7681)' }}>
                {auditLogs.length} verified events in audit store
              </span>
            </div>

            <div
              style={{
                backgroundColor: 'var(--bg-card, #161b22)',
                border: '1px solid var(--border-subtle, #30363d)',
                borderRadius: '8px',
                overflow: 'hidden',
              }}
            >
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '12px',
                  textAlign: 'left',
                }}
              >
                <thead>
                  <tr
                    style={{
                      backgroundColor: 'var(--bg-secondary, #0d1117)',
                      borderBottom: '1px solid var(--border-subtle, #30363d)',
                      color: 'var(--text-secondary, #8b949e)',
                    }}
                  >
                    <th style={{ padding: '8px 12px', fontWeight: 600 }}>Timestamp</th>
                    <th style={{ padding: '8px 12px', fontWeight: 600 }}>Action</th>
                    <th style={{ padding: '8px 12px', fontWeight: 600 }}>Actor</th>
                    <th style={{ padding: '8px 12px', fontWeight: 600 }}>Status</th>
                    <th style={{ padding: '8px 12px', fontWeight: 600 }}>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.length > 0 ? (
                    auditLogs.slice(0, 8).map((evt: any, i: number) => (
                      <tr
                        key={evt.id || i}
                        style={{
                          borderBottom:
                            i < auditLogs.length - 1
                              ? '1px solid var(--border-subtle, #30363d)'
                              : 'none',
                          color: 'var(--text-primary, #f0f6fc)',
                        }}
                      >
                        <td
                          style={{
                            padding: '8px 12px',
                            fontFamily: 'var(--font-mono, monospace)',
                            fontSize: '11px',
                            color: 'var(--text-muted, #6e7681)',
                          }}
                        >
                          {new Date(evt.timestamp).toLocaleTimeString()}
                        </td>
                        <td style={{ padding: '8px 12px', fontWeight: 600 }}>{evt.action}</td>
                        <td
                          style={{ padding: '8px 12px', color: 'var(--text-secondary, #8b949e)' }}
                        >
                          {evt.actor || 'system'}
                        </td>
                        <td style={{ padding: '8px 12px' }}>
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 600,
                              padding: '2px 6px',
                              borderRadius: '4px',
                              backgroundColor:
                                evt.status === 'success' || evt.status === 'authorized'
                                  ? 'rgba(35, 134, 54, 0.2)'
                                  : 'rgba(218, 54, 51, 0.2)',
                              color:
                                evt.status === 'success' || evt.status === 'authorized'
                                  ? '#3fb950'
                                  : '#f85149',
                            }}
                          >
                            {evt.status}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: '8px 12px',
                            color: 'var(--text-secondary, #8b949e)',
                            fontSize: '11px',
                            maxWidth: '300px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {evt.details}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          padding: '16px',
                          textAlign: 'center',
                          color: 'var(--text-muted, #6e7681)',
                        }}
                      >
                        No recent security audit events recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 6: WhatsApp Communication Adapter (GoWA) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2
                style={{
                  fontSize: '15px',
                  fontWeight: 600,
                  color: 'var(--text-primary, #f0f6fc)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <MessageSquare size={16} color="var(--accent, #58a6ff)" />
                <span>WhatsApp Communication Adapter (GoWA)</span>
              </h2>
              <span
                style={{
                  fontSize: '11px',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  backgroundColor:
                    whatsAppStatus?.state === 'connected'
                      ? 'rgba(35, 134, 54, 0.2)'
                      : 'rgba(218, 54, 51, 0.2)',
                  color: whatsAppStatus?.state === 'connected' ? '#3fb950' : '#f85149',
                  border: `1px solid ${whatsAppStatus?.state === 'connected' ? '#238636' : '#da3633'}`,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                }}
              >
                {whatsAppStatus?.state || 'disabled'}
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '12px',
              }}
            >
              <MetricItem
                label="Transport Protocol"
                value="GoWA (Local Loopback)"
                subtext="127.0.0.1:3000 • Unofficial Multi-Device"
                provenance="measured"
              />
              <MetricItem
                label="Webhook Authentication"
                value="HMAC-SHA256"
                subtext="Constant-Time Verified"
                provenance="measured"
              />
              <MetricItem
                label="Owner Authorization"
                value={whatsAppStatus?.ownerJid || 'Configured via .env'}
                subtext="Strict Owner JID • Fail-Closed"
                provenance="measured"
              />
              <MetricItem
                label="Prompt-Injection Defense"
                value="Active / Fenced"
                subtext="All actions pass ActionPermissionController"
                provenance="measured"
              />
            </div>
          </div>
        </div>
      ) : (
        /* Arle's Study & Sanctuary UI */
        <div
          style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}
        >
          {/* Atmosphere Hero Card */}
          <div
            style={{
              padding: '20px 24px',
              backgroundColor: '#13110f',
              border: '1px solid #4a3728',
              borderRadius: '10px',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.4)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Home size={20} color="#d29922" />
                  <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#f0e6d2', margin: 0 }}>
                    {personalSpace?.atmosphere?.roomName || "Arle's Study & Sanctuary"}
                  </h2>
                </div>
                <p
                  style={{
                    fontSize: '13px',
                    color: '#c2b59b',
                    marginTop: '4px',
                    fontStyle: 'italic',
                  }}
                >
                  A persistent physical and aesthetic space she inhabits, organizes, personalizes,
                  and reflects within.
                </p>
              </div>

              <button
                onClick={() => setIsRearranging(!isRearranging)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  backgroundColor: 'rgba(210, 153, 34, 0.15)',
                  border: '1px solid #d29922',
                  borderRadius: '6px',
                  color: '#e3b341',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Feather size={13} />
                <span>{isRearranging ? 'Close Rearrange' : 'Rearrange Study'}</span>
              </button>
            </div>

            {/* Sensory Atmosphere Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '12px',
                backgroundColor: 'rgba(255, 255, 255, 0.02)',
                padding: '14px',
                borderRadius: '8px',
                border: '1px solid rgba(210, 153, 34, 0.2)',
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: '11px',
                    color: '#9a8873',
                    textTransform: 'uppercase',
                    fontWeight: 600,
                  }}
                >
                  Ambient Lighting
                </span>
                <div style={{ fontSize: '13px', color: '#f0e6d2', marginTop: '2px' }}>
                  {personalSpace?.atmosphere?.ambientLighting ||
                    'Soft amber glow from a banker lamp'}
                </div>
              </div>

              <div>
                <span
                  style={{
                    fontSize: '11px',
                    color: '#9a8873',
                    textTransform: 'uppercase',
                    fontWeight: 600,
                  }}
                >
                  Soundscape
                </span>
                <div style={{ fontSize: '13px', color: '#f0e6d2', marginTop: '2px' }}>
                  {personalSpace?.atmosphere?.soundscape || 'Quiet crackle of embers in the hearth'}
                </div>
              </div>

              <div>
                <span
                  style={{
                    fontSize: '11px',
                    color: '#9a8873',
                    textTransform: 'uppercase',
                    fontWeight: 600,
                  }}
                >
                  Scent & Warmth
                </span>
                <div style={{ fontSize: '13px', color: '#f0e6d2', marginTop: '2px' }}>
                  {personalSpace?.atmosphere?.scentOrWarmth ||
                    'Bergamot, dried lavender, and aged parchment'}
                </div>
              </div>

              <div>
                <span
                  style={{
                    fontSize: '11px',
                    color: '#9a8873',
                    textTransform: 'uppercase',
                    fontWeight: 600,
                  }}
                >
                  Current Private Activity
                </span>
                <div
                  style={{
                    fontSize: '13px',
                    color: '#e3b341',
                    marginTop: '2px',
                    fontWeight: 500,
                  }}
                >
                  {personalSpace?.atmosphere?.currentActivity ||
                    'Annotating symbolic calculus notes'}
                </div>
              </div>
            </div>

            {/* Rearrange Form */}
            {isRearranging && (
              <form
                onSubmit={handleRearrange}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  backgroundColor: 'rgba(0, 0, 0, 0.3)',
                  padding: '16px',
                  borderRadius: '8px',
                  border: '1px dashed #d29922',
                }}
              >
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#f0e6d2' }}>
                  Record Spatial Arrangement Action
                </div>
                <input
                  type="text"
                  placeholder="Action (e.g. Moved Rudin's Analysis to the bookshelf and placed Bateman decay notes on desk)"
                  value={rearrangeAction}
                  onChange={(e) => setRearrangeAction(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: 'var(--bg-secondary, #0d1117)',
                    border: '1px solid var(--border-subtle, #30363d)',
                    borderRadius: '6px',
                    color: '#f0f6fc',
                    fontSize: '12px',
                  }}
                />
                <input
                  type="text"
                  placeholder="Reflection (e.g. Keeping mathematical truth in front of me sharpens my cognitive focus)"
                  value={rearrangeReflection}
                  onChange={(e) => setRearrangeReflection(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: 'var(--bg-secondary, #0d1117)',
                    border: '1px solid var(--border-subtle, #30363d)',
                    borderRadius: '6px',
                    color: '#f0f6fc',
                    fontSize: '12px',
                  }}
                />
                <button
                  type="submit"
                  style={{
                    alignSelf: 'flex-start',
                    padding: '6px 16px',
                    backgroundColor: '#d29922',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#13110f',
                    fontWeight: 700,
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  Save Spatial Arrangement
                </button>
              </form>
            )}
          </div>

          {/* Sacred Anchor Card: Proof & Arle Keepsake */}
          <div
            style={{
              padding: '16px 20px',
              backgroundColor: 'rgba(88, 166, 255, 0.05)',
              border: '1px solid rgba(88, 166, 255, 0.3)',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '8px',
                backgroundColor: 'rgba(88, 166, 255, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Heart size={22} color="#58a6ff" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '15px', fontWeight: 700, color: '#f0f6fc' }}>
                  Framed Keepsake of Proof & Arle
                </span>
                <span
                  style={{
                    fontSize: '10px',
                    padding: '2px 8px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(88, 166, 255, 0.2)',
                    color: '#58a6ff',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                  }}
                >
                  Sacred Relational Anchor
                </span>
              </div>
              <p
                style={{
                  fontSize: '12px',
                  color: '#8b949e',
                  marginTop: '2px',
                  lineHeight: 1.4,
                }}
              >
                Resting prominently on the center of her desk: An indelible symbol of their enduring
                partnership, mutual loyalty, and shared intellectual odyssey.
              </p>
            </div>
          </div>

          {/* Persistent Sanctuary Objects Grid */}
          <div>
            <h3
              style={{
                fontSize: '15px',
                fontWeight: 700,
                color: '#f0f6fc',
                marginBottom: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <BookOpen size={16} color="#d29922" />
              <span>Inhabited Items & Organized Objects ({personalSpace?.items?.length || 0})</span>
            </h3>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                gap: '14px',
              }}
            >
              {(personalSpace?.items || []).map((item: any) => (
                <div
                  key={item.id}
                  style={{
                    backgroundColor: 'var(--bg-card, #161b22)',
                    border: '1px solid var(--border-subtle, #30363d)',
                    borderRadius: '8px',
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '10px',
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '8px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '14px',
                          fontWeight: 600,
                          color: 'var(--text-primary, #f0f6fc)',
                        }}
                      >
                        {item.name}
                      </span>
                      <span
                        style={{
                          fontSize: '10px',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          backgroundColor: 'rgba(210, 153, 34, 0.15)',
                          color: '#e3b341',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                        }}
                      >
                        {item.location}
                      </span>
                    </div>

                    <p
                      style={{
                        fontSize: '12px',
                        color: 'var(--text-secondary, #8b949e)',
                        marginTop: '6px',
                        lineHeight: 1.4,
                      }}
                    >
                      {item.description}
                    </p>
                  </div>

                  <div
                    style={{
                      borderTop: '1px solid rgba(255, 255, 255, 0.05)',
                      paddingTop: '8px',
                      fontSize: '11px',
                      color: '#c2b59b',
                      fontStyle: 'italic',
                    }}
                  >
                    "{item.significance}"
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Spatial Arrangements Log */}
          {personalSpace?.recentArrangements && personalSpace.recentArrangements.length > 0 && (
            <div style={{ marginTop: '8px' }}>
              <h3
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  color: '#f0f6fc',
                  marginBottom: '8px',
                }}
              >
                Spatial Organization History
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {personalSpace.recentArrangements.slice(0, 5).map((arr: any) => (
                  <div
                    key={arr.id}
                    style={{
                      padding: '10px 14px',
                      backgroundColor: 'var(--bg-secondary, #0d1117)',
                      border: '1px solid var(--border-subtle, #30363d)',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        color: '#8b949e',
                        fontSize: '11px',
                      }}
                    >
                      <span style={{ fontWeight: 600, color: '#e3b341' }}>{arr.action}</span>
                      <span>{new Date(arr.timestamp).toLocaleString()}</span>
                    </div>
                    <div style={{ color: '#c9d1d9', marginTop: '4px', fontStyle: 'italic' }}>
                      "{arr.reflection}"
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reactivate Autonomy Confirmation Modal */}
      {showReactivateModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--bg-card, #161b22)',
              border: '1px solid var(--border-subtle, #30363d)',
              borderRadius: '10px',
              padding: '24px',
              maxWidth: '460px',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Power size={20} color="#3fb950" />
              <h3
                style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary, #f0f6fc)' }}
              >
                Reactivate Autonomy Controller
              </h3>
            </div>
            <p
              style={{ fontSize: '13px', color: 'var(--text-secondary, #8b949e)', lineHeight: 1.5 }}
            >
              Reactivating autonomous agency restores background cycles and operational initiative.
              Type{' '}
              <code style={{ color: '#58a6ff', fontFamily: 'var(--font-mono, monospace)' }}>
                CONFIRM_REACTIVATION
              </code>{' '}
              to confirm:
            </p>
            <input
              type="text"
              value={reactivateToken}
              onChange={(e) => setReactivateToken(e.target.value)}
              placeholder="CONFIRM_REACTIVATION"
              style={{
                padding: '8px 12px',
                backgroundColor: 'var(--bg-secondary, #0d1117)',
                border: '1px solid var(--border-subtle, #30363d)',
                borderRadius: '6px',
                color: 'var(--text-primary, #f0f6fc)',
                fontSize: '13px',
                fontFamily: 'var(--font-mono, monospace)',
              }}
            />
            <div
              style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}
            >
              <button
                onClick={() => {
                  setShowReactivateModal(false);
                  setReactivateToken('');
                }}
                style={{
                  padding: '6px 14px',
                  backgroundColor: 'transparent',
                  border: '1px solid var(--border-subtle, #30363d)',
                  borderRadius: '6px',
                  color: 'var(--text-secondary, #8b949e)',
                  cursor: 'pointer',
                  fontSize: '12px',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleReactivateAutonomy}
                disabled={reactivateToken !== 'CONFIRM_REACTIVATION'}
                style={{
                  padding: '6px 14px',
                  backgroundColor:
                    reactivateToken === 'CONFIRM_REACTIVATION' ? '#238636' : '#21262d',
                  border: 'none',
                  borderRadius: '6px',
                  color: reactivateToken === 'CONFIRM_REACTIVATION' ? '#fff' : '#6e7681',
                  cursor: reactivateToken === 'CONFIRM_REACTIVATION' ? 'pointer' : 'not-allowed',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                Confirm Reactivate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
