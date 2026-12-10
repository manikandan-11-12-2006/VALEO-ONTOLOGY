import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  GitBranch,
  Link2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { OntologyEntity, OntologyProject } from '../../shared/types';
import {
  PredefinedRelationship,
  VALEO_PREDEFINED_RELATIONSHIPS,
  VALEO_RELATIONSHIP_CATEGORIES,
} from '../../shared/valeoRelationships';
import { fetchCustomRelationships, saveCustomRelationship } from '../api';
import { OntologyGraph } from './OntologyGraph';

interface Props {
  project: OntologyProject;
  onSaveEntity: (entity: OntologyEntity) => Promise<void>;
  onSelectEntity?: (iri: string) => void;
}

type LinkMode = 'class-prop' | 'individual-prop' | 'subclass';

export function RelationshipBuilder({ project, onSaveEntity, onSelectEntity }: Props) {
  const [mode, setMode] = useState<LinkMode>('class-prop');
  const [sourceIri, setSourceIri] = useState('');
  const [targetIri, setTargetIri] = useState('');
  const [selectedRelName, setSelectedRelName] = useState('department');
  const [addInverse, setAddInverse] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Relationship picker popover
  const [relPickerOpen, setRelPickerOpen] = useState(false);
  const [relSearch, setRelSearch] = useState('');
  const [relCategory, setRelCategory] = useState<string>('ALL');

  // Custom relationship modal
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [customInverse, setCustomInverse] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customList, setCustomList] = useState<PredefinedRelationship[]>([]);

  useEffect(() => {
    fetchCustomRelationships()
      .then((items) => setCustomList(items))
      .catch(() => {
        // ignore fetch errors on initial load
      });
  }, []);

  // Graph controls
  const [graphFilter, setGraphFilter] = useState('');
  const [showSubclasses, setShowSubclasses] = useState(true);
  const [showObjectProps, setShowObjectProps] = useState(true);
  const [showIndividuals, setShowIndividuals] = useState(false);
  const [selectedNodeIri, setSelectedNodeIri] = useState<string | null>(null);
  const [showLinksList, setShowLinksList] = useState(true);

  const classes = useMemo(
    () =>
      Object.values(project.entities)
        .filter((e) => e.type === 'Class')
        .sort((a, b) => a.label.localeCompare(b.label)),
    [project.entities]
  );

  const individuals = useMemo(
    () =>
      Object.values(project.entities)
        .filter((e) => e.type === 'Individual')
        .sort((a, b) => a.label.localeCompare(b.label)),
    [project.entities]
  );

  const projectObjectProps = useMemo(
    () =>
      Object.values(project.entities)
        .filter((e) => e.type === 'ObjectProperty')
        .sort((a, b) => a.label.localeCompare(b.label)),
    [project.entities]
  );

  // Merge project ObjectProperties + custom + Valeo predefined catalog
  const allRelationships = useMemo(() => {
    const map = new Map<
      string,
      PredefinedRelationship & { inProject: boolean; iri?: string }
    >();

    for (const p of VALEO_PREDEFINED_RELATIONSHIPS) {
      map.set(p.localName, { ...p, inProject: false });
    }
    for (const c of customList) {
      map.set(c.localName, { ...c, inProject: false });
    }
    for (const op of projectObjectProps) {
      const existing = map.get(op.localName);
      map.set(op.localName, {
        localName: op.localName,
        label: op.label || op.localName,
        category: existing?.category ?? 'Organization Structure',
        description:
          op.annotations.find((a) => a.property === 'rdfs:comment')?.value ||
          existing?.description ||
          'Defined in current ontology project.',
        inverse: existing?.inverse,
        characteristics: existing?.characteristics,
        inProject: true,
        iri: op.iri,
      });
    }
    return Array.from(map.values());
  }, [projectObjectProps, customList]);

  const filteredRelationships = useMemo(() => {
    const q = relSearch.trim().toLowerCase();
    return allRelationships.filter((r) => {
      if (relCategory === 'PROJECT' && !r.inProject) return false;
      if (relCategory !== 'ALL' && relCategory !== 'PROJECT' && r.category !== relCategory) {
        return false;
      }
      if (!q) return true;
      return (
        r.localName.toLowerCase().includes(q) ||
        r.label.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [allRelationships, relSearch, relCategory]);

  const activeRel = allRelationships.find((r) => r.localName === selectedRelName);
  const sourceOptions = mode === 'individual-prop' ? individuals : classes;
  const targetOptions = mode === 'individual-prop' ? individuals : classes;

  function makeIri(localName: string): string {
    const base =
      project.ontologyIri.endsWith('#') || project.ontologyIri.endsWith('/')
        ? project.ontologyIri
        : `${project.ontologyIri}#`;
    return `${base}${localName}`;
  }

  async function ensureObjectProperty(localName: string): Promise<OntologyEntity> {
    const existing = Object.values(project.entities).find(
      (e) => e.type === 'ObjectProperty' && e.localName === localName
    );
    if (existing) return existing;

    const meta = allRelationships.find((r) => r.localName === localName);
    const iri = makeIri(localName);
    const created: OntologyEntity = {
      iri,
      localName,
      label: meta?.label || localName,
      type: 'ObjectProperty',
      parents: [],
      domains: [],
      ranges: [],
      annotations: [
        { property: 'rdfs:label', value: meta?.label || localName, lang: 'en' },
        ...(meta?.description
          ? [{ property: 'rdfs:comment', value: meta.description, lang: 'en' }]
          : []),
      ],
    };
    await onSaveEntity(created);
    return created;
  }

  async function handleAddRelationship(e: React.FormEvent) {
    e.preventDefault();
    if (!sourceIri || !targetIri) return;
    setSaving(true);
    setStatusMsg('');

    try {
      if (mode === 'subclass') {
        if (sourceIri === targetIri) {
          setStatusMsg('A class cannot be a subclass of itself.');
          return;
        }
        const child = project.entities[sourceIri];
        if (!child) return;
        if (!child.parents.includes(targetIri)) {
          await onSaveEntity({
            ...child,
            parents: [...child.parents, targetIri],
          });
        }
        setStatusMsg(`Linked ${child.label} → Subclass of → ${project.entities[targetIri]?.label}`);
      } else if (mode === 'class-prop') {
        const prop = await ensureObjectProperty(selectedRelName);
        const nextDomains = prop.domains?.includes(sourceIri)
          ? prop.domains
          : [...(prop.domains ?? []), sourceIri];
        const nextRanges = prop.ranges?.includes(targetIri)
          ? prop.ranges
          : [...(prop.ranges ?? []), targetIri];

        await onSaveEntity({
          ...prop,
          domains: nextDomains,
          ranges: nextRanges,
        });

        if (addInverse && activeRel?.inverse && activeRel.inverse !== selectedRelName) {
          const invProp = await ensureObjectProperty(activeRel.inverse);
          await onSaveEntity({
            ...invProp,
            domains: invProp.domains?.includes(targetIri)
              ? invProp.domains
              : [...(invProp.domains ?? []), targetIri],
            ranges: invProp.ranges?.includes(sourceIri)
              ? invProp.ranges
              : [...(invProp.ranges ?? []), sourceIri],
          });
        }

        setStatusMsg(
          `Linked ${project.entities[sourceIri]?.label} —[${selectedRelName}]→ ${project.entities[targetIri]?.label}`
        );
      } else {
        // individual-prop
        const prop = await ensureObjectProperty(selectedRelName);
        const srcInd = project.entities[sourceIri];
        if (!srcInd) return;
        const already = (srcInd.propertyAssertions ?? []).some(
          (a) => a.property === prop.iri && a.value === targetIri && !a.isLiteral
        );
        if (!already) {
          await onSaveEntity({
            ...srcInd,
            propertyAssertions: [
              ...(srcInd.propertyAssertions ?? []),
              { property: prop.iri, value: targetIri, isLiteral: false },
            ],
          });
        }
        setShowIndividuals(true);
        setStatusMsg(
          `Linked ${srcInd.label} —[${selectedRelName}]→ ${project.entities[targetIri]?.label}`
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCustomRelationship(e: React.FormEvent) {
    e.preventDefault();
    const rawName = customName.trim() || customLabel.trim();
    if (!rawName) return;
    const localName = rawName.replace(/[^a-zA-Z0-9_]+/g, '');
    const label = customLabel.trim() || localName;
    const item: PredefinedRelationship = {
      localName,
      label,
      category: 'Organization Structure',
      description: customDesc.trim() || 'Custom Organization relationship.',
      inverse: customInverse.trim() || undefined,
    };

    const nextCustom = [item, ...customList.filter((c) => c.localName !== localName)];
    setCustomList(nextCustom);
    await saveCustomRelationship(item);
    await ensureObjectProperty(localName);
    setSelectedRelName(localName);
    setCustomModalOpen(false);
    setRelPickerOpen(false);
    setCustomName('');
    setCustomLabel('');
    setCustomInverse('');
    setCustomDesc('');
  }

  // Build active links summary list for deletion/inspection
  const activeLinks = useMemo(() => {
    const list: {
      id: string;
      sourceLabel: string;
      relLabel: string;
      targetLabel: string;
      kind: 'subclass' | 'objectProperty' | 'individual';
      onRemove: () => Promise<void>;
    }[] = [];

    for (const ent of Object.values(project.entities)) {
      if (ent.type === 'Class') {
        for (const pIri of ent.parents) {
          const p = project.entities[pIri];
          if (!p) continue;
          list.push({
            id: `sub:${ent.iri}->${pIri}`,
            sourceLabel: ent.label || ent.localName,
            relLabel: 'Subclass of',
            targetLabel: p.label || p.localName,
            kind: 'subclass',
            onRemove: async () => {
              await onSaveEntity({
                ...ent,
                parents: ent.parents.filter((x) => x !== pIri),
              });
            },
          });
        }
      } else if (ent.type === 'ObjectProperty') {
        for (const d of ent.domains ?? []) {
          for (const r of ent.ranges ?? []) {
            const dEnt = project.entities[d];
            const rEnt = project.entities[r];
            if (!dEnt || !rEnt) continue;
            list.push({
              id: `op:${ent.iri}:${d}->${r}`,
              sourceLabel: dEnt.label || dEnt.localName,
              relLabel: ent.localName || ent.label,
              targetLabel: rEnt.label || rEnt.localName,
              kind: 'objectProperty',
              onRemove: async () => {
                await onSaveEntity({
                  ...ent,
                  domains: (ent.domains ?? []).filter((x) => x !== d),
                  ranges: (ent.ranges ?? []).filter((x) => x !== r),
                });
              },
            });
          }
        }
      } else if (ent.type === 'Individual') {
        for (const a of ent.propertyAssertions ?? []) {
          if (!a.isLiteral && project.entities[a.value]) {
            const propEnt = project.entities[a.property];
            const tgtEnt = project.entities[a.value];
            list.push({
              id: `ind:${ent.iri}:${a.property}->${a.value}`,
              sourceLabel: ent.label || ent.localName,
              relLabel: propEnt?.localName || a.property.split(/[#\/]/).pop() || a.property,
              targetLabel: tgtEnt.label || tgtEnt.localName,
              kind: 'individual',
              onRemove: async () => {
                await onSaveEntity({
                  ...ent,
                  propertyAssertions: (ent.propertyAssertions ?? []).filter(
                    (x) => !(x.property === a.property && x.value === a.value && !x.isLiteral)
                  ),
                });
              },
            });
          }
        }
      }
    }
    return list;
  }, [project.entities, onSaveEntity]);

  return (
    <div className="rel-studio">
      {/* Top Relationship Builder Bar */}
      <div className="rel-builder-card">
        <div className="rel-builder-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <GitBranch size={18} color="var(--valeo-navy)" />
            <h2 style={{ margin: 0, fontSize: 16, color: 'var(--valeo-navy)' }}>
              Organization Relationship &amp; Graph Studio
            </h2>
            <span className="domain-pill">
              {VALEO_PREDEFINED_RELATIONSHIPS.length + customList.length} Organization Predicates
            </span>
          </div>

          <div className="rel-mode-pills">
            <button
              type="button"
              className={`rel-mode-pill ${mode === 'class-prop' ? 'active' : ''}`}
              onClick={() => {
                setMode('class-prop');
                setSourceIri('');
                setTargetIri('');
              }}
            >
              Class → Class (Object Property)
            </button>
            <button
              type="button"
              className={`rel-mode-pill ${mode === 'subclass' ? 'active' : ''}`}
              onClick={() => {
                setMode('subclass');
                setSourceIri('');
                setTargetIri('');
              }}
            >
              Class → Parent (Subclass)
            </button>
            <button
              type="button"
              className={`rel-mode-pill ${mode === 'individual-prop' ? 'active' : ''}`}
              onClick={() => {
                setMode('individual-prop');
                setSourceIri('');
                setTargetIri('');
              }}
            >
              Individual → Individual
            </button>
          </div>
        </div>

        {/* Triple Builder Form: Source — [Relationship] -> Target */}
        <form className="rel-triple-form" onSubmit={handleAddRelationship}>
          <div className="rel-field">
            <label className="form-label">
              {mode === 'individual-prop' ? 'Source Individual' : mode === 'subclass' ? 'Child Class' : 'Source Class (Domain)'}
            </label>
            <select
              className="form-control"
              value={sourceIri}
              onChange={(e) => setSourceIri(e.target.value)}
              required
            >
              <option value="">Select source...</option>
              {sourceOptions.map((c) => (
                <option key={c.iri} value={c.iri}>
                  {c.label} ({c.localName})
                </option>
              ))}
            </select>
          </div>

          <div className="rel-arrow-sep">
            <ArrowRight size={16} />
          </div>

          {/* In-between Relationship Picker */}
          <div className="rel-field rel-picker-wrap">
            <label className="form-label">Relationship (In-Between)</label>
            {mode === 'subclass' ? (
              <div className="rel-static-badge">Subclass of (rdfs:subClassOf)</div>
            ) : (
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="form-control rel-picker-btn"
                  onClick={() => setRelPickerOpen((o) => !o)}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Link2 size={14} color="#2563eb" />
                    <strong className="mono">{selectedRelName}</strong>
                    {activeRel && (
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        ({activeRel.label})
                      </span>
                    )}
                  </span>
                  <ChevronDown size={14} />
                </button>

                {relPickerOpen && (
                  <div className="rel-popover">
                    <div className="rel-popover-top">
                      <div className="search-box" style={{ flex: 1 }}>
                        <Search size={13} />
                        <input
                          className="search-input"
                          style={{ width: '100%', padding: '6px 10px 6px 28px', fontSize: 12 }}
                          placeholder="Search department, memberOf, actedOnBehalfOf..."
                          value={relSearch}
                          onChange={(e) => setRelSearch(e.target.value)}
                          autoFocus
                        />
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setCustomModalOpen(true)}
                      >
                        <Plus size={13} />
                        Add Custom
                      </button>
                    </div>

                    <div className="rel-cat-tabs">
                      <button
                        type="button"
                        className={`rel-cat-chip ${relCategory === 'ALL' ? 'active' : ''}`}
                        onClick={() => setRelCategory('ALL')}
                      >
                        All ({allRelationships.length})
                      </button>
                      <button
                        type="button"
                        className={`rel-cat-chip ${relCategory === 'PROJECT' ? 'active' : ''}`}
                        onClick={() => setRelCategory('PROJECT')}
                      >
                        In Project ({projectObjectProps.length})
                      </button>
                      {VALEO_RELATIONSHIP_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          className={`rel-cat-chip ${relCategory === cat ? 'active' : ''}`}
                          onClick={() => setRelCategory(cat)}
                        >
                          {cat.replace('Organization ', '')}
                        </button>
                      ))}
                    </div>

                    <div className="rel-popover-list">
                      {filteredRelationships.map((r) => (
                        <button
                          type="button"
                          key={r.localName}
                          className={`rel-option-row ${selectedRelName === r.localName ? 'selected' : ''}`}
                          onClick={() => {
                            setSelectedRelName(r.localName);
                            setRelPickerOpen(false);
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="rel-blue-pill">{r.localName}</span>
                            {r.inProject && <span className="rel-inproj-tag">In Project</span>}
                            {r.inverse && (
                              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                ↔ {r.inverse}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                            {r.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rel-arrow-sep">
            <ArrowRight size={16} />
          </div>

          <div className="rel-field">
            <label className="form-label">
              {mode === 'individual-prop' ? 'Target Individual' : mode === 'subclass' ? 'Parent Class' : 'Target Class (Range)'}
            </label>
            <select
              className="form-control"
              value={targetIri}
              onChange={(e) => setTargetIri(e.target.value)}
              required
            >
              <option value="">Select target...</option>
              {targetOptions.map((c) => (
                <option key={c.iri} value={c.iri}>
                  {c.label} ({c.localName})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={saving || !sourceIri || !targetIri}>
              <Sparkles size={14} />
              {saving ? 'Linking...' : 'Add to Graph'}
            </button>
          </div>
        </form>

        <div className="rel-builder-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            {mode === 'class-prop' && activeRel?.inverse && activeRel.inverse !== selectedRelName && (
              <label className="rel-check-label">
                <input
                  type="checkbox"
                  checked={addInverse}
                  onChange={(e) => setAddInverse(e.target.checked)}
                />
                Also add inverse (<span className="mono">{activeRel.inverse}</span>)
              </label>
            )}
            {statusMsg && (
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--valeo-green-dark)' }}>
                ✓ {statusMsg}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div className="search-box">
              <Search size={13} />
              <input
                className="search-input"
                style={{ width: 190, padding: '5px 10px 5px 28px', fontSize: 12 }}
                placeholder="Filter graph..."
                value={graphFilter}
                onChange={(e) => setGraphFilter(e.target.value)}
              />
            </div>
            <label className="rel-check-label">
              <input
                type="checkbox"
                checked={showSubclasses}
                onChange={(e) => setShowSubclasses(e.target.checked)}
              />
              Subclass of
            </label>
            <label className="rel-check-label">
              <input
                type="checkbox"
                checked={showObjectProps}
                onChange={(e) => setShowObjectProps(e.target.checked)}
              />
              Object Props
            </label>
            <label className="rel-check-label">
              <input
                type="checkbox"
                checked={showIndividuals}
                onChange={(e) => setShowIndividuals(e.target.checked)}
              />
              Individuals
            </label>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowLinksList((v) => !v)}
            >
              {showLinksList ? 'Hide Links' : `Links (${activeLinks.length})`}
            </button>
          </div>
        </div>
      </div>

      {/* Main Graph + Active Links Side Panel */}
      <div className="rel-workspace-split">
        <div className="rel-graph-pane">
          <OntologyGraph
            project={project}
            selectedIri={selectedNodeIri}
            onSelectNode={(iri) => {
              setSelectedNodeIri(iri);
              onSelectEntity?.(iri);
            }}
            showIndividuals={showIndividuals}
            showSubclasses={showSubclasses}
            showObjectProps={showObjectProps}
            filterText={graphFilter}
          />
        </div>

        {showLinksList && (
          <aside className="rel-links-pane">
            <div className="rel-links-header">
              <span>Active Relationships ({activeLinks.length})</span>
            </div>
            <div className="rel-links-scroll">
              {activeLinks.length === 0 ? (
                <div style={{ padding: 16, fontSize: 12, color: 'var(--text-muted)' }}>
                  No relationships yet. Use the bar above to link Classes or Individuals.
                </div>
              ) : (
                activeLinks.map((lnk) => (
                  <div key={lnk.id} className="rel-link-item">
                    <div className="rel-link-text">
                      <span className="rel-link-node">{lnk.sourceLabel}</span>
                      <span
                        className={
                          lnk.kind === 'subclass' ? 'rel-link-sub-badge' : 'rel-blue-pill'
                        }
                      >
                        {lnk.relLabel}
                      </span>
                      <span className="rel-link-node">{lnk.targetLabel}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-icon"
                      title="Remove relationship"
                      onClick={() => void lnk.onRemove()}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Add Custom Relationship Modal */}
      {customModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Link2 size={18} color="#2563eb" />
                Add Custom Relationship
              </h3>
              <button className="btn btn-icon" onClick={() => setCustomModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateCustomRelationship}>
              <div className="form-group">
                <label className="form-label">Relationship Name (camelCase) *</label>
                <input
                  className="form-control mono"
                  required
                  autoFocus
                  placeholder="e.g. partnerOrganization or affiliatedWith"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Display Label</label>
                <input
                  className="form-control"
                  placeholder="e.g. calibrated by"
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Inverse Name (optional)</label>
                <input
                  className="form-control mono"
                  placeholder="e.g. calibrates"
                  value={customInverse}
                  onChange={(e) => setCustomInverse(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Description (optional)</label>
                <input
                  className="form-control"
                  placeholder="Brief engineering description..."
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn" onClick={() => setCustomModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save &amp; Select
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
