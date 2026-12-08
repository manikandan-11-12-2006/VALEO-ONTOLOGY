import { useEffect, useState } from 'react';
import { Copy, Plus, Save, Trash2, X } from 'lucide-react';
import { Annotation, OntologyEntity, OntologyProject, PropertyAssertion } from '../../shared/types';
import { EntityIcon } from './EntityIcon';

interface Props {
  project: OntologyProject;
  entity: OntologyEntity;
  onSave: (entity: OntologyEntity) => Promise<void>;
  onDelete: (iri: string) => Promise<void>;
  onSelectIri: (iri: string) => void;
}

export function EntityEditor({ project, entity, onSave, onDelete, onSelectIri }: Props) {
  const [draft, setDraft] = useState<OntologyEntity>(entity);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [parentPick, setParentPick] = useState('');
  const [domainPick, setDomainPick] = useState('');
  const [rangePick, setRangePick] = useState('');

  useEffect(() => {
    setDraft(structuredClone(entity));
    setSavedMsg('');
    setParentPick('');
    setDomainPick('');
    setRangePick('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entity.iri]);

  const allClasses = Object.values(project.entities).filter((e) => e.type === 'Class');
  const parentCandidates = Object.values(project.entities).filter((e) => {
    if (e.iri === draft.iri) return false;
    if (draft.type === 'Individual') return e.type === 'Class';
    return e.type === draft.type;
  });

  const displayName = (iri: string) => project.entities[iri]?.label || iri.split(/[#\/]/).pop() || iri;

  async function persistDraft(next: OntologyEntity) {
    setDraft(next);
    setSaving(true);
    setSavedMsg('');
    try {
      await onSave(next);
      setSavedMsg('Saved');
      setTimeout(() => setSavedMsg(''), 2000);
    } finally {
      setSaving(false);
    }
  }

  async function handleSave() {
    await persistDraft(draft);
  }

  function addAnnotation() {
    const next: Annotation = { property: 'rdfs:comment', value: '', lang: 'en' };
    setDraft({ ...draft, annotations: [...draft.annotations, next] });
  }

  function updateAnnotation(idx: number, patch: Partial<Annotation>) {
    const updated = draft.annotations.map((a, i) => (i === idx ? { ...a, ...patch } : a));
    setDraft({ ...draft, annotations: updated });
  }

  function removeAnnotation(idx: number) {
    setDraft({ ...draft, annotations: draft.annotations.filter((_, i) => i !== idx) });
  }

  function addAssertion() {
    const next: PropertyAssertion = { property: '', value: '', isLiteral: true };
    setDraft({ ...draft, propertyAssertions: [...(draft.propertyAssertions ?? []), next] });
  }

  function updateAssertion(idx: number, patch: Partial<PropertyAssertion>) {
    const updated = (draft.propertyAssertions ?? []).map((a, i) =>
      i === idx ? { ...a, ...patch } : a
    );
    setDraft({ ...draft, propertyAssertions: updated });
  }

  function removeAssertion(idx: number) {
    setDraft({
      ...draft,
      propertyAssertions: (draft.propertyAssertions ?? []).filter((_, i) => i !== idx),
    });
  }

  return (
    <div>
      <div className="editor-card">
        <div className="editor-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <EntityIcon type={draft.type} size={22} />
            <div>
              <h2 style={{ margin: 0, fontSize: 19, color: 'var(--valeo-navy)' }}>
                {draft.label || draft.localName}
              </h2>
              <div
                className="mono"
                style={{
                  fontSize: 12,
                  color: 'var(--text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  marginTop: 3,
                }}
              >
                <span>{draft.iri}</span>
                <button
                  className="btn btn-icon"
                  title="Copy IRI"
                  onClick={() => navigator.clipboard.writeText(draft.iri)}
                >
                  <Copy size={12} />
                </button>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {savedMsg && (
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--valeo-green-dark)' }}>
                ✓ {savedMsg}
              </span>
            )}
            <button
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (window.confirm(`Delete "${draft.label || draft.localName}"?`)) {
                  void onDelete(draft.iri);
                }
              }}
            >
              <Trash2 size={13} />
              Delete
            </button>
            <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
              <Save size={14} />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Display Label (rdfs:label)</label>
            <input
              className="form-control"
              value={draft.label}
              onChange={(e) => setDraft({ ...draft, label: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Local Name</label>
            <input
              className="form-control mono"
              value={draft.localName}
              onChange={(e) => setDraft({ ...draft, localName: e.target.value })}
            />
          </div>
        </div>

        {/* Parents / Types */}
        <div className="form-group">
          <div className="section-title">
            <span>
              {draft.type === 'Class'
                ? 'Parents (rdfs:subClassOf)'
                : draft.type === 'Individual'
                ? 'Types (rdf:type)'
                : 'Parents (rdfs:subPropertyOf)'}
            </span>
          </div>
          <div className="chip-list">
            {draft.parents.length === 0 && (
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {draft.type === 'Class' ? 'owl:Thing (Root)' : 'None'}
              </span>
            )}
            {draft.parents.map((pIri) => (
              <span key={pIri} className="chip">
                <span
                  style={{ cursor: 'pointer', textDecoration: 'underline' }}
                  onClick={() => project.entities[pIri] && onSelectIri(pIri)}
                >
                  {displayName(pIri)}
                </span>
                <button
                  onClick={() =>
                    void persistDraft({
                      ...draft,
                      parents: draft.parents.filter((x) => x !== pIri),
                    })
                  }
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <select
              className="form-control"
              value={parentPick}
              onChange={(e) => {
                const val = e.target.value;
                if (val && !draft.parents.includes(val)) {
                  void persistDraft({ ...draft, parents: [...draft.parents, val] });
                }
                setParentPick('');
              }}
            >
              <option value="">Select parent to add...</option>
              {parentCandidates
                .filter((c) => !draft.parents.includes(c.iri))
                .map((c) => (
                  <option key={c.iri} value={c.iri}>
                    {c.label} ({c.localName})
                  </option>
                ))}
            </select>
          </div>
        </div>

        {/* Domain & Range for Properties */}
        {(draft.type === 'ObjectProperty' || draft.type === 'DataProperty') && (
          <div className="form-grid">
            <div className="form-group">
              <div className="section-title">Domain (rdfs:domain)</div>
              <div className="chip-list">
                {(draft.domains ?? []).map((d) => (
                  <span key={d} className="chip">
                    {displayName(d)}
                    <button
                      onClick={() =>
                        void persistDraft({
                          ...draft,
                          domains: (draft.domains ?? []).filter((x) => x !== d),
                        })
                      }
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <select
                  className="form-control"
                  value={domainPick}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val && !(draft.domains ?? []).includes(val)) {
                      void persistDraft({ ...draft, domains: [...(draft.domains ?? []), val] });
                    }
                    setDomainPick('');
                  }}
                >
                  <option value="">Add domain class...</option>
                  {allClasses
                    .filter((c) => !(draft.domains ?? []).includes(c.iri))
                    .map((c) => (
                      <option key={c.iri} value={c.iri}>
                        {c.label}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <div className="section-title">Range (rdfs:range)</div>
              <div className="chip-list">
                {(draft.ranges ?? []).map((r) => (
                  <span key={r} className="chip">
                    {displayName(r)}
                    <button
                      onClick={() =>
                        void persistDraft({
                          ...draft,
                          ranges: (draft.ranges ?? []).filter((x) => x !== r),
                        })
                      }
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
              {draft.type === 'ObjectProperty' ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <select
                    className="form-control"
                    value={rangePick}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val && !(draft.ranges ?? []).includes(val)) {
                        void persistDraft({ ...draft, ranges: [...(draft.ranges ?? []), val] });
                      }
                      setRangePick('');
                    }}
                  >
                    <option value="">Add range class...</option>
                    {allClasses
                      .filter((c) => !(draft.ranges ?? []).includes(c.iri))
                      .map((c) => (
                        <option key={c.iri} value={c.iri}>
                          {c.label}
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 6 }}>
                  <select
                    className="form-control"
                    value={rangePick}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val && !(draft.ranges ?? []).includes(val)) {
                        void persistDraft({ ...draft, ranges: [...(draft.ranges ?? []), val] });
                      }
                      setRangePick('');
                    }}
                  >
                    <option value="">Add XSD datatype...</option>
                    <option value="http://www.w3.org/2001/XMLSchema#string">xsd:string</option>
                    <option value="http://www.w3.org/2001/XMLSchema#integer">xsd:integer</option>
                    <option value="http://www.w3.org/2001/XMLSchema#decimal">xsd:decimal</option>
                    <option value="http://www.w3.org/2001/XMLSchema#boolean">xsd:boolean</option>
                    <option value="http://www.w3.org/2001/XMLSchema#dateTime">xsd:dateTime</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Annotations Card */}
      <div className="editor-card">
        <div className="section-title">
          <span>Annotations</span>
          <button className="btn btn-sm" onClick={addAnnotation}>
            <Plus size={13} />
            Add Annotation
          </button>
        </div>

        {draft.annotations.length === 0 ? (
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
            No annotations defined.
          </p>
        ) : (
          draft.annotations.map((ann, idx) => (
            <div key={idx} className="ann-row">
              <input
                className="form-control mono"
                value={ann.property}
                placeholder="rdfs:comment"
                onChange={(e) => updateAnnotation(idx, { property: e.target.value })}
              />
              <input
                className="form-control"
                value={ann.value}
                placeholder="Annotation value..."
                onChange={(e) => updateAnnotation(idx, { value: e.target.value })}
              />
              <input
                className="form-control"
                value={ann.lang || ''}
                placeholder="lang"
                onChange={(e) => updateAnnotation(idx, { lang: e.target.value })}
              />
              <button className="btn btn-icon" onClick={() => removeAnnotation(idx)}>
                <X size={14} />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Property Assertions for Individuals */}
      {draft.type === 'Individual' && (
        <div className="editor-card">
          <div className="section-title">
            <span>Property Assertions</span>
            <button className="btn btn-sm" onClick={addAssertion}>
              <Plus size={13} />
              Add Assertion
            </button>
          </div>
          {(draft.propertyAssertions ?? []).length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
              No property assertions for this individual.
            </p>
          ) : (
            (draft.propertyAssertions ?? []).map((a, idx) => (
              <div key={idx} className="ann-row">
                <input
                  className="form-control mono"
                  value={a.property}
                  placeholder="Property IRI"
                  onChange={(e) => updateAssertion(idx, { property: e.target.value })}
                />
                <input
                  className="form-control"
                  value={a.value}
                  placeholder="Value or Target IRI"
                  onChange={(e) => updateAssertion(idx, { value: e.target.value })}
                />
                <select
                  className="form-control"
                  value={a.isLiteral ? 'literal' : 'iri'}
                  onChange={(e) =>
                    updateAssertion(idx, { isLiteral: e.target.value === 'literal' })
                  }
                >
                  <option value="literal">Literal</option>
                  <option value="iri">IRI</option>
                </select>
                <button className="btn btn-icon" onClick={() => removeAssertion(idx)}>
                  <X size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
