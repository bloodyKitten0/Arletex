import React, { useState, useEffect, useCallback } from 'react';
import { KnowledgeDocument, LearnProgressChunk } from '@arletex/contracts';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';

export interface LearnTopicModalProps {
  isOpen: boolean;
  onClose: () => void;
  variant: 'human' | 'developer';
  onDiscuss?: (topic: string) => void;
  onSuccess?: () => void;
}

const DOMAIN_OPTIONS = [
  { id: 'general', label: 'General Knowledge' },
  { id: 'tech', label: 'Tech & Engineering' },
  { id: 'science', label: 'Physics & Science' },
  { id: 'medicine', label: 'Medicine & Biology' },
  { id: 'philosophy', label: 'Philosophy & Ethics' },
];

const PIPELINE_STAGES = [
  { threshold: 10, label: '1. PhD Curriculum Syllabus & Pillar Decomposition' },
  { threshold: 30, label: '2. Autonomous Web Research & Wikipedia API Scraping' },
  { threshold: 60, label: '3. PhD Synthesis: Equations, Laws & Boundary Conditions' },
  { threshold: 85, label: '4. Vector Chunking & Embedding via EmbeddingGemma' },
  { threshold: 100, label: '5. SQLite Knowledge Store & Semantic Memory Integration' },
];

export const LearnTopicModal: React.FC<LearnTopicModalProps> = ({
  isOpen,
  onClose,
  variant,
  onDiscuss,
  onSuccess,
}) => {
  const [topic, setTopic] = useState('');
  const [domain, setDomain] = useState('general');
  const [content, setContent] = useState('');
  const [depth, setDepth] = useState<'phd' | 'graduate' | 'standard'>('phd');
  const [autonomousWebResearch, setAutonomousWebResearch] = useState(true);
  const [isLearning, setIsLearning] = useState(false);
  const [progress, setProgress] = useState<LearnProgressChunk | null>(null);
  const [result, setResult] = useState<{
    success: boolean;
    chunksCount?: number;
    error?: string;
  } | null>(null);
  const [recentDocuments, setRecentDocuments] = useState<KnowledgeDocument[]>([]);

  const isHuman = variant === 'human';

  const fetchRecentDocuments = useCallback(async () => {
    try {
      if (!window.arletexApi?.listKnowledgeDocuments) return;
      const res = await window.arletexApi.listKnowledgeDocuments();
      if (res?.success && res.data?.documents && Array.isArray(res.data.documents)) {
        setRecentDocuments(res.data.documents.slice(0, 10));
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (isOpen && isHuman) {
      void fetchRecentDocuments();
    }
  }, [isOpen, isHuman, fetchRecentDocuments]);

  useEffect(() => {
    if (!window.arletexApi?.onLearnProgress) return;
    const unsub = window.arletexApi.onLearnProgress((chunk) => {
      setProgress(chunk);
    });
    return () => unsub();
  }, []);

  if (!isOpen) return null;

  const resetAndClose = () => {
    if (isLearning) return;
    setResult(null);
    setProgress(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTopic = topic.trim();
    if (!trimmedTopic || isLearning) return;

    setIsLearning(true);
    setResult(null);
    setProgress({
      topic: trimmedTopic,
      stage: 'analyzing',
      progress: 10,
      message: `Analyzing topic "${trimmedTopic}" and mapping semantic domain...`,
    });

    try {
      if (!window.arletexApi?.learnTopic) {
        setResult({
          success: false,
          error: 'Learning IPC is unavailable in this session.',
        });
        return;
      }

      const res = await window.arletexApi.learnTopic({
        topic: trimmedTopic,
        domain,
        content: content.trim() || undefined,
        depth,
        autonomousWebResearch,
      });

      if (res.success && res.data) {
        setResult({
          success: true,
          chunksCount: res.data.chunksCount || 1,
        });
        onSuccess?.();
      } else {
        setResult({
          success: false,
          error: !res.success ? res.error : 'Failed to assimilate knowledge',
        });
      }
    } catch (err: any) {
      setResult({
        success: false,
        error: err?.message || 'Connection error',
      });
    } finally {
      setIsLearning(false);
      if (isHuman) void fetchRecentDocuments();
    }
  };

  const accent = isHuman ? 'var(--human-accent-warm)' : '#e07a5f';
  const textPrimary = isHuman ? 'var(--human-text-primary)' : 'var(--text-primary)';
  const textSecondary = isHuman ? 'var(--human-text-secondary)' : 'var(--text-secondary)';
  const textMuted = isHuman ? 'var(--human-text-muted)' : 'var(--text-muted)';
  const inputBg = isHuman ? 'var(--human-bg-card)' : 'var(--bg-tertiary)';
  const inputBorder = isHuman ? 'var(--human-border-warm)' : 'var(--border-subtle)';

  return (
    <div
      className={isHuman ? 'human-fade-in' : undefined}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        backgroundColor: isHuman ? 'rgba(0, 0, 0, 0.72)' : 'rgba(0, 0, 0, 0.85)',
        backdropFilter: isHuman ? 'blur(8px)' : 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isHuman ? '24px' : '20px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div
        style={{
          width: isHuman ? '580px' : '100%',
          maxWidth: isHuman ? '96vw' : '560px',
          maxHeight: '90vh',
          overflowY: 'auto',
          backgroundColor: isHuman ? 'var(--human-bg-elevated)' : '#0e1117',
          border: isHuman ? '1px solid var(--human-border-warm)' : '1px solid #30363d',
          borderRadius: isHuman ? '20px' : '12px',
          padding: isHuman ? '28px 32px' : '24px',
          boxShadow: isHuman
            ? '0 24px 64px rgba(0, 0, 0, 0.65)'
            : '0 24px 64px rgba(0, 0, 0, 0.95)',
          display: 'flex',
          flexDirection: 'column',
          gap: isHuman ? '20px' : '18px',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: isHuman ? 'flex-start' : 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isHuman ? '12px' : '10px' }}>
            {isHuman ? (
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(224, 122, 95, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: accent,
                }}
              >
                <GraduationCap size={20} />
              </div>
            ) : (
              <GraduationCap size={20} color="#e07a5f" />
            )}
            <div>
              <h3
                style={{
                  fontSize: isHuman ? '17px' : '16px',
                  fontWeight: 600,
                  color: textPrimary,
                  marginBottom: isHuman ? '3px' : 0,
                }}
              >
                {isHuman ? 'Teach Arle' : 'Ingest & Learn Topic'}
              </h3>
              {isHuman && (
                <div style={{ fontSize: '12px', color: textSecondary }}>
                  Impart new concepts, papers, or domains directly into permanent semantic memory
                </div>
              )}
            </div>
          </div>
          {!isLearning && (
            <button
              type="button"
              onClick={resetAndClose}
              style={{
                color: textMuted,
                padding: isHuman ? '6px' : '4px',
                borderRadius: isHuman ? '8px' : '4px',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Progress State */}
        {isLearning && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                style={{ fontSize: isHuman ? '14px' : '13px', color: textPrimary, fontWeight: 600 }}
              >
                {isHuman ? `Assimilating "${topic}"` : `Assimilating: ${topic}`}
              </span>
              <span style={{ fontSize: isHuman ? '14px' : '13px', color: accent, fontWeight: 700 }}>
                {progress?.progress || 10}%
              </span>
            </div>
            <div
              style={{
                width: '100%',
                height: isHuman ? '10px' : '8px',
                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                borderRadius: isHuman ? '5px' : '4px',
                overflow: 'hidden',
              }}
            >
              <div
                className="learning-shimmer"
                style={{
                  width: `${progress?.progress || 10}%`,
                  height: '100%',
                  borderRadius: isHuman ? '5px' : '4px',
                  transition: 'width 0.4s ease',
                }}
              />
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                fontSize: '12px',
                color: accent,
                backgroundColor: 'rgba(224, 122, 95, 0.08)',
                padding: '10px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(224, 122, 95, 0.2)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Loader2 size={14} className="spin" />
                <span style={{ fontWeight: 600 }}>
                  {progress?.message || 'Processing and synthesizing knowledge...'}
                </span>
              </div>
              {progress?.currentModule && (
                <div style={{ fontSize: '11px', color: textSecondary, marginLeft: '22px' }}>
                  Current Pillar: {progress.currentModule}
                </div>
              )}
              {progress?.sourcesFound && progress.sourcesFound.length > 0 && (
                <div style={{ fontSize: '11px', color: '#81b29a', marginLeft: '22px' }}>
                  Web Sources: {progress.sourcesFound.join(', ')}
                </div>
              )}
            </div>
            {isHuman && (
              <div
                style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}
              >
                {PIPELINE_STAGES.map((stage, idx) => {
                  const currentProg = progress?.progress || 10;
                  const isDone = currentProg >= stage.threshold;
                  const prevThreshold = idx > 0 ? (PIPELINE_STAGES[idx - 1]?.threshold ?? 0) : 0;
                  const isCurrent =
                    currentProg < stage.threshold && (idx === 0 || currentProg >= prevThreshold);
                  return (
                    <div
                      key={stage.threshold}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        color: isDone ? 'var(--human-accent-sage)' : isCurrent ? accent : textMuted,
                        fontWeight: isCurrent || isDone ? 500 : 400,
                      }}
                    >
                      {isDone ? (
                        <CheckCircle2 size={13} color="var(--human-accent-sage)" />
                      ) : (
                        <span
                          style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            backgroundColor: isCurrent ? accent : 'rgba(255, 255, 255, 0.2)',
                          }}
                        />
                      )}
                      <span>{stage.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Result State */}
        {!isLearning && result && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              padding: '14px 0',
              gap: '12px',
            }}
          >
            {result.success ? (
              <>
                <CheckCircle2 size={36} color="#81b29a" />
                <div style={{ fontSize: '15px', fontWeight: 600, color: textPrimary }}>
                  {isHuman ? 'Knowledge Permanently Assimilated' : 'Topic Successfully Ingested'}
                </div>
                <p
                  style={{
                    fontSize: '13px',
                    color: textSecondary,
                    maxWidth: '420px',
                    lineHeight: '1.6',
                  }}
                >
                  Indexed {result.chunksCount} chunks into SQLite external knowledge and created a
                  persistent semantic memory record.
                </p>
                <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                  {isHuman && onDiscuss && (
                    <button
                      type="button"
                      onClick={() => {
                        const chosenTopic = topic;
                        setResult(null);
                        setProgress(null);
                        setTopic('');
                        setContent('');
                        onClose();
                        onDiscuss(chosenTopic);
                      }}
                      style={{
                        padding: '10px 18px',
                        borderRadius: '10px',
                        backgroundColor: accent,
                        color: '#ffffff',
                        fontSize: '13px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <Sparkles size={14} />
                      <span>Discuss with Arle</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setTopic('');
                      setContent('');
                      resetAndClose();
                    }}
                    style={{
                      padding: isHuman ? '10px 16px' : '8px 18px',
                      borderRadius: isHuman ? '10px' : '6px',
                      backgroundColor: isHuman ? 'rgba(255, 255, 255, 0.08)' : '#10b981',
                      color: isHuman ? textSecondary : '#050a07',
                      fontWeight: isHuman ? 500 : 700,
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    Done
                  </button>
                </div>
              </>
            ) : (
              <>
                <AlertCircle size={36} color="#f87171" />
                <div style={{ fontSize: '15px', fontWeight: 600, color: textPrimary }}>
                  {isHuman ? 'Assimilation Encountered an Error' : 'Ingestion Error'}
                </div>
                <p style={{ fontSize: '13px', color: '#fca5a5' }}>
                  {result.error || 'Failed to ingest topic'}
                </p>
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  style={{
                    marginTop: '8px',
                    padding: '8px 16px',
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    color: textPrimary,
                    fontSize: '13px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                  }}
                >
                  Try Again
                </button>
              </>
            )}
          </div>
        )}

        {/* Input Form */}
        {!isLearning && !result && (
          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: textSecondary,
                  marginBottom: '6px',
                }}
              >
                {isHuman ? 'Topic or Concept Name *' : 'Topic / Concept *'}
              </label>
              <input
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Quantum Error Correction, Epigenetics, Rust Async, Stoicism"
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: isHuman ? '10px' : '6px',
                  backgroundColor: inputBg,
                  border: `1px solid ${inputBorder}`,
                  color: textPrimary,
                  fontSize: '13px',
                  outline: 'none',
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: textSecondary,
                  marginBottom: isHuman ? '8px' : '6px',
                }}
              >
                {isHuman ? 'Domain Taxonomy' : 'Domain'}
              </label>
              {isHuman ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {DOMAIN_OPTIONS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDomain(d.id)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: domain === d.id ? 600 : 400,
                        backgroundColor:
                          domain === d.id ? 'rgba(224, 122, 95, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                        border: `1px solid ${domain === d.id ? accent : 'rgba(255, 255, 255, 0.08)'}`,
                        color: domain === d.id ? accent : textSecondary,
                        cursor: 'pointer',
                      }}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              ) : (
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    backgroundColor: inputBg,
                    border: `1px solid ${inputBorder}`,
                    color: textPrimary,
                    fontSize: '13px',
                    outline: 'none',
                  }}
                >
                  {DOMAIN_OPTIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {!isHuman && (
              <>
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: textSecondary,
                      marginBottom: '6px',
                    }}
                  >
                    Academic Depth
                  </label>
                  <select
                    value={depth}
                    onChange={(e) => setDepth(e.target.value as 'phd' | 'graduate' | 'standard')}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      backgroundColor: inputBg,
                      border: `1px solid ${inputBorder}`,
                      color: textPrimary,
                      fontSize: '13px',
                      outline: 'none',
                    }}
                  >
                    <option value="phd">
                      PhD Doctoral Rigor (Multi-Pillar Curriculum, Governing Equations & Invariants)
                    </option>
                    <option value="graduate">
                      Master&apos;s Comprehensive (Core Mechanics & Formal Frameworks)
                    </option>
                    <option value="standard">Standard Reference Overview</option>
                  </select>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="checkbox"
                    id="learn-modal-web-research"
                    checked={autonomousWebResearch}
                    onChange={(e) => setAutonomousWebResearch(e.target.checked)}
                    style={{
                      accentColor: '#e07a5f',
                      width: '16px',
                      height: '16px',
                      cursor: 'pointer',
                    }}
                  />
                  <label
                    htmlFor="learn-modal-web-research"
                    style={{ fontSize: '12px', color: textPrimary, cursor: 'pointer' }}
                  >
                    Autonomous Web Research & Scraping (Wikipedia API & Academic Sources)
                  </label>
                </div>
              </>
            )}

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: textSecondary,
                  marginBottom: '6px',
                }}
              >
                {isHuman
                  ? 'Source Material / Notes (Optional)'
                  : 'Raw Notes / Source Text (Optional)'}
              </label>
              <textarea
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste notes, articles, or documentation here. If left empty, Arle synthesizes structured domain knowledge."
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: isHuman ? '10px' : '6px',
                  backgroundColor: inputBg,
                  border: `1px solid ${inputBorder}`,
                  color: textPrimary,
                  fontSize: '13px',
                  outline: 'none',
                  resize: 'vertical',
                }}
              />
            </div>

            <div
              style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}
            >
              <button
                type="button"
                onClick={resetAndClose}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  backgroundColor: isHuman ? 'transparent' : 'var(--bg-tertiary)',
                  color: textSecondary,
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!topic.trim()}
                style={{
                  padding: '8px 18px',
                  borderRadius: isHuman ? '8px' : '6px',
                  backgroundColor: topic.trim() ? '#e07a5f' : 'rgba(255, 255, 255, 0.1)',
                  color: topic.trim() ? '#ffffff' : textMuted,
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: topic.trim() ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <GraduationCap size={15} />
                <span>{isHuman ? 'Teach Arle' : 'Assimilate Knowledge'}</span>
              </button>
            </div>

            {isHuman && recentDocuments.length > 0 && (
              <div
                style={{
                  marginTop: '10px',
                  paddingTop: '14px',
                  borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                }}
              >
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    color: textMuted,
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.4px',
                  }}
                >
                  Recently Assimilated Knowledge
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {recentDocuments.slice(0, 6).map((doc) => (
                    <div
                      key={doc.id}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        backgroundColor: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        fontSize: '11px',
                        color: textSecondary,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <BookOpen size={11} color={accent} />
                      <span>{doc.title}</span>
                      <span style={{ fontSize: '9px', color: textMuted }}>({doc.domain})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
