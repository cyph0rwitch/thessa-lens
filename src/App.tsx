import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useInvestigation } from './state/investigation';
import {
  investigationReducer,
  type InvestigationAction,
} from './state/investigationModel';
import { registerDraftInvestigationStepTool } from './webmcp/draftInvestigationStep';
import { disclosureFor } from './webmcp/disclosure';
import { registerGetAssetEvidenceTool } from './webmcp/getAssetEvidence';
import { registerListNetworkAssetsTool } from './webmcp/listNetworkAssets';
import { registerRecordHypothesisTool } from './webmcp/recordHypothesis';
import { parseInvestigationImport } from './state/importInvestigation';

type WebMcpStatus = 'checking' | 'ready' | 'unavailable' | 'error';

const statusCopy: Record<WebMcpStatus, string> = {
  checking: 'Checking WebMCP',
  ready: '4 tools ready',
  unavailable: 'UI preview mode',
  error: 'Registration error',
};

function formatTime(timestamp: string) {
  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(timestamp));
}

export default function App() {
  const { state, dispatch } = useInvestigation();
  const [webMcpStatus, setWebMcpStatus] = useState<WebMcpStatus>('checking');
  const [importError, setImportError] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const { assets, evidence, snapshot } = state.dataset;
  const disclosure = disclosureFor(state.sourceMode);

  async function handleImportChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const imported = parseInvestigationImport(await file.text());
      const hasLocalChanges =
        state.sourceMode === 'imported_local' ||
        state.hypotheses.length > 0 ||
        state.steps.length > 0 ||
        state.activity.length > 1;
      if (
        hasLocalChanges &&
        !window.confirm(
          'Importing will replace the active investigation and its local analysis. Continue?',
        )
      ) {
        return;
      }
      dispatch({ type: 'import_state', state: imported });
      setImportError(null);
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : 'Import could not be loaded.',
      );
    }
  }

  const selectedAsset =
    assets.find((asset) => asset.id === state.selectedAssetId) ?? assets[0];

  const selectedEvidence = useMemo(
    () => evidence.filter((item) => item.assetId === selectedAsset.id),
    [evidence, selectedAsset.id],
  );

  const selectedHypotheses = state.hypotheses.filter(
    (item) => item.assetId === selectedAsset.id,
  );

  const selectedUnknowns = state.unknowns.filter(
    (item) => item.assetId === selectedAsset.id && item.status === 'open',
  );

  const selectedSteps = state.steps.filter(
    (item) => item.assetId === selectedAsset.id,
  );

  useEffect(() => {
    let active = true;
    const getAnalysisState = () => ({
      hypotheses: stateRef.current.hypotheses,
      unknowns: stateRef.current.unknowns,
    });
    const getWorkspaceState = () => ({
      analysis: getAnalysisState(),
      dataset: stateRef.current.dataset,
      sourceMode: stateRef.current.sourceMode,
    });
    const registrations = [
      registerListNetworkAssetsTool({
        getAnalysisState,
        getWorkspaceState,
      }),
      registerGetAssetEvidenceTool({
        getAnalysisState,
        getWorkspaceState,
      }),
      registerRecordHypothesisTool({
        getAnalysisState,
        getWorkspaceState,
        onRecorded: (mutation, summary) => {
          const action: InvestigationAction = {
            type: 'record_hypothesis',
            hypothesis: mutation.hypothesis,
            unknowns: mutation.nextAnalysis.unknowns,
            summary,
            occurredAt: mutation.hypothesis.createdAt,
          };
          stateRef.current = investigationReducer(stateRef.current, action);
          dispatch(action);
        },
      }),
      registerDraftInvestigationStepTool({
        getSteps: () => stateRef.current.steps,
        getWorkspaceState,
        onDrafted: (mutation, summary) => {
          const action: InvestigationAction = {
            type: 'draft_investigation_step',
            step: mutation.step,
            summary,
            occurredAt: mutation.step.createdAt,
          };
          stateRef.current = investigationReducer(stateRef.current, action);
          dispatch(action);
        },
      }),
    ];

    void Promise.all(registrations.map((registration) => registration.ready))
      .then((readiness) => {
        if (active) {
          setWebMcpStatus(readiness.every(Boolean) ? 'ready' : 'unavailable');
        }
      })
      .catch(() => {
        if (active) setWebMcpStatus('error');
      });

    return () => {
      active = false;
      registrations.forEach((registration) => registration.dispose());
    };
  }, [dispatch]);

  const needsReviewCount = assets.filter(
    (asset) => asset.reviewState === 'needs_review',
  ).length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#workspace" aria-label="THESSA Lens home">
          <span className="lens-mark" aria-hidden="true" />
          <span>
            <strong>THESSA</strong>
            <small>LENS</small>
          </span>
        </a>

        <div className="topbar-actions">
          <span
            className={`connection-status connection-status--${webMcpStatus}`}
            title={
              webMcpStatus === 'unavailable'
                ? 'Open in a WebMCP-enabled browser to expose agent tools.'
                : undefined
            }
          >
            <span aria-hidden="true" />
            {statusCopy[webMcpStatus]}
          </span>
          <label className="import-button">
            Import snapshot
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportChange}
              aria-label="Import JSON snapshot"
            />
          </label>
          <button
            className="reset-button"
            type="button"
            onClick={() => dispatch({ type: 'reset' })}
          >
            Reset demo
          </button>
        </div>
      </header>

      <main id="workspace" className="workspace-shell">
        <aside
          className={`demo-disclosure demo-disclosure--${state.sourceMode}`}
          aria-label="Data handling disclosure"
        >
          <span aria-hidden="true">
            {state.sourceMode === 'synthetic_demo' ? 'Demo' : 'Local'}
          </span>
          <p>
            <strong>
              {state.sourceMode === 'synthetic_demo'
                ? 'Synthetic data only.'
                : 'Imported local data.'}
            </strong>{' '}
            {disclosure.notice.replace(
              state.sourceMode === 'synthetic_demo'
                ? 'Synthetic demo data only. '
                : 'Imported local data. ',
              '',
            )}
          </p>
        </aside>
        {importError ? (
          <div className="import-error" role="alert">
            <strong>Import not loaded.</strong> {importError}
          </div>
        ) : null}

        <section className="snapshot-bar" aria-labelledby="snapshot-title">
          <div>
            <p className="eyebrow">Active investigation</p>
            <h1 id="snapshot-title">{snapshot.label}</h1>
            <p className="snapshot-note">
              Evidence-first network investigation for humans and agents.
            </p>
          </div>

          <dl className="snapshot-metrics" aria-label="Snapshot summary">
            <div>
              <dt>Assets</dt>
              <dd>{assets.length}</dd>
            </div>
            <div>
              <dt>Needs review</dt>
              <dd className="metric-alert">{needsReviewCount}</dd>
            </div>
            <div>
              <dt>Mode</dt>
              <dd className="metric-mode">
                {state.sourceMode === 'synthetic_demo' ? 'Read only' : 'Local only'}
              </dd>
            </div>
          </dl>
        </section>

        <div className="workspace-grid">
          <aside className="panel asset-panel" aria-labelledby="asset-list-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Snapshot inventory</p>
                <h2 id="asset-list-title">Network assets</h2>
              </div>
              <span className="count-badge">{assets.length}</span>
            </div>

            <div className="asset-list">
              {assets.map((asset) => {
                const isSelected = selectedAsset.id === asset.id;
                return (
                  <button
                    className={`asset-row${isSelected ? ' asset-row--selected' : ''}`}
                    type="button"
                    key={asset.id}
                    aria-pressed={isSelected}
                    onClick={() =>
                      dispatch({ type: 'select_asset', assetId: asset.id })
                    }
                  >
                    <span
                      className={`review-dot review-dot--${asset.reviewState}`}
                      aria-hidden="true"
                    />
                    <span className="asset-copy">
                      <strong>{asset.label}</strong>
                      <small>
                        {asset.type} · {asset.address}
                      </small>
                    </span>
                    <span className="evidence-count">
                      {asset.evidenceIds.length} ev
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="legend" aria-label="Review-state legend">
              <span>
                <i className="review-dot review-dot--needs_review" /> Needs review
              </span>
              <span>
                <i className="review-dot review-dot--reviewed" /> Reviewed
              </span>
            </div>
          </aside>

          <section className="panel evidence-panel" aria-labelledby="evidence-title">
            <div className="asset-focus">
              <div>
                <p className="eyebrow">{selectedAsset.id}</p>
                <h2 id="evidence-title">{selectedAsset.label}</h2>
                <p>
                  {selectedAsset.type} · {selectedAsset.vendor} ·{' '}
                  {selectedAsset.address}
                </p>
              </div>
              <span
                className={`review-pill review-pill--${selectedAsset.reviewState}`}
              >
                {selectedAsset.reviewState === 'needs_review'
                  ? 'Needs review'
                  : 'Reviewed'}
              </span>
            </div>

            {selectedAsset.discrepancy ? (
              <div className="discrepancy-callout">
                <span className="callout-glyph" aria-hidden="true">
                  !
                </span>
                <div>
                  <strong>Identity mismatch</strong>
                  <p>{selectedAsset.discrepancy}</p>
                </div>
              </div>
            ) : (
              <div className="aligned-callout">
                <span aria-hidden="true">✓</span>
                <p>No unexplained identity discrepancy in this snapshot.</p>
              </div>
            )}

            <div className="section-heading">
              <div>
                <p className="eyebrow">Observed</p>
                <h3>Evidence records</h3>
              </div>
              <span>{selectedEvidence.length} sourced facts</span>
            </div>

            <div className="evidence-stack">
              {selectedEvidence.map((item) => (
                <article className="evidence-card" key={item.id}>
                  <div className="evidence-meta">
                    <span className="evidence-id">{item.id}</span>
                    <span>{item.sourceType}</span>
                    <time dateTime={item.observedAt}>
                      {formatTime(item.observedAt)}
                    </time>
                  </div>
                  <p>{item.observation}</p>
                  <footer>
                    {item.provenance} · {item.collectionMethod}
                  </footer>
                </article>
              ))}
            </div>
          </section>

          <aside className="analysis-column" aria-label="Analysis and activity">
            <section className="panel reasoning-panel" aria-labelledby="reasoning-title">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Reasoning ledger</p>
                  <h2 id="reasoning-title">What we know</h2>
                </div>
              </div>

              <dl className="epistemic-counts">
                <div className="epistemic-count epistemic-count--observed">
                  <dt>Observed</dt>
                  <dd>{selectedEvidence.length}</dd>
                </div>
                <div className="epistemic-count epistemic-count--inferred">
                  <dt>Inferred</dt>
                  <dd>{selectedHypotheses.length}</dd>
                </div>
                <div className="epistemic-count epistemic-count--unknown">
                  <dt>Unknown</dt>
                  <dd>{selectedUnknowns.length}</dd>
                </div>
              </dl>

              <div className="ledger-section" aria-live="polite">
                <span className="state-label state-label--inferred">Inferred</span>
                {selectedHypotheses.length ? (
                  <div className="hypothesis-list">
                    {selectedHypotheses.map((hypothesis) => (
                      <article className="hypothesis-card" key={hypothesis.id}>
                        <header>
                          <span>{hypothesis.id}</span>
                          <span
                            className={`confidence confidence--${hypothesis.confidence}`}
                          >
                            {hypothesis.confidence} confidence
                          </span>
                        </header>
                        <p>{hypothesis.statement}</p>
                        <footer>
                          Supported by {hypothesis.evidenceIds.join(', ')}
                        </footer>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="empty-ledger">No hypothesis has been recorded.</p>
                )}
              </div>

              <div className="ledger-section">
                <span className="state-label state-label--unknown">Unknown</span>
                {selectedUnknowns.length ? (
                  <ul className="unknown-list">
                    {selectedUnknowns.map((item) => (
                      <li key={item.id}>
                        <span>{item.id}</span>
                        {item.question}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="empty-ledger">
                    No explicit unknowns are linked to this asset.
                  </p>
                )}
              </div>

              <div className="ledger-section" aria-live="polite">
                <span className="state-label state-label--step">
                  Draft next step
                </span>
                {selectedSteps.length ? (
                  <div className="step-list">
                    {selectedSteps.map((step) => (
                      <article className="step-card" key={step.id}>
                        <header>
                          <span>{step.id}</span>
                          <span className="safety-label">Read only</span>
                        </header>
                        <strong>{step.objective}</strong>
                        <dl>
                          <div>
                            <dt>Method</dt>
                            <dd>{step.method}</dd>
                          </div>
                          <div>
                            <dt>Expected evidence</dt>
                            <dd>{step.expectedEvidence}</dd>
                          </div>
                        </dl>
                        <footer>Draft · not executed · human review required</footer>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="empty-ledger">
                    No investigation step has been drafted.
                  </p>
                )}
              </div>
            </section>

            <section className="panel activity-panel" aria-labelledby="activity-title">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Shared workspace</p>
                  <h2 id="activity-title">Activity</h2>
                </div>
                <span className="live-label">Live</span>
              </div>

              <ol className="activity-list" aria-live="polite">
                {state.activity.map((entry) => (
                  <li key={entry.id}>
                    <span className={`actor-dot actor-dot--${entry.actor}`} />
                    <div>
                      <strong>{entry.toolName ?? 'Workspace'}</strong>
                      <p>{entry.summary}</p>
                      <time dateTime={entry.occurredAt}>
                        {formatTime(entry.occurredAt)}
                      </time>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
