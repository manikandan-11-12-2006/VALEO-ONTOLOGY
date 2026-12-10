import React, { useMemo, useState } from 'react';
import { ArrowLeft, Building2, Download, GitBranch, Layers, X } from 'lucide-react';
import { EntityType, ExportFormat, OntologyEntity, OntologyProject } from '../../shared/types';
import { deleteEntity, downloadOntology, upsertEntity } from '../api';
import { EntityEditor } from './EntityEditor';
import { EntityIcon } from './EntityIcon';
import { HierarchyTree } from './HierarchyTree';
import { OrganizationOverview } from './OrganizationOverview';
import { RelationshipBuilder } from './RelationshipBuilder';

interface Props {
  project: OntologyProject;
  onProjectUpdate: (project: OntologyProject) => void;
  onBack: () => void;
}

const TABS: { type: EntityType; label: string }[] = [
  { type: 'Class', label: 'Classes' },
  { type: 'ObjectProperty', label: 'Obj Props' },
  { type: 'DataProperty', label: 'Data Props' },
  { type: 'Individual', label: 'Individuals' },
];

export function OntologyWorkspace({ project, onProjectUpdate, onBack }: Props) {
  const [viewMode, setViewMode] = useState<'organization' | 'entities' | 'relations'>('organization');
  const [activeType, setActiveType] = useState<EntityType>('Class');
  const [selectedIri, setSelectedIri] = useState<string | null>(() => {
    const orgIri = 'https://schema.org/Organization';
    if (project.entities[orgIri]) return orgIri;
    const first = Object.values(project.entities).find((e) => e.type === 'Class');
    return first?.iri ?? null;
  });

  // Create entity modal
  const [createModal, setCreateModal] = useState<{
    type: EntityType;
    parentIri?: string;
  } | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newLocalName, setNewLocalName] = useState('');
  const [creating, setCreating] = useState(false);

  const counts = useMemo(() => {
    const c: Record<EntityType, number> = {
      Class: 0,
      ObjectProperty: 0,
      DataProperty: 0,
      Individual: 0,
    };
    for (const e of Object.values(project.entities)) {
      c[e.type]++;
    }
    return c;
  }, [project.entities]);

  const relationshipCount = useMemo(() => {
    let total = 0;
    for (const e of Object.values(project.entities)) {
      if (e.type === 'Class') {
        total += e.parents.filter((p) => Boolean(project.entities[p])).length;
      } else if (e.type === 'ObjectProperty') {
        total += (e.domains?.length ?? 0) * (e.ranges?.length ?? 0);
      } else if (e.type === 'Individual') {
        total += (e.propertyAssertions ?? []).filter(
          (a) => !a.isLiteral && Boolean(project.entities[a.value])
        ).length;
      }
    }
    return total;
  }, [project.entities]);

  const selectedEntity = selectedIri ? project.entities[selectedIri] : undefined;

  function openCreateModal(type: EntityType, parentIri?: string) {
    setNewLabel('');
    setNewLocalName('');
    setCreateModal({ type, parentIri });
  }

  function handleSelectIri(iri: string) {
    const target = project.entities[iri];
    if (target) {
      setActiveType(target.type);
      setSelectedIri(iri);
    }
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!createModal || !newLabel.trim()) return;
    setCreating(true);
    try {
      const local =
        newLocalName.trim() ||
        newLabel
          .trim()
          .replace(/[^a-zA-Z0-9]+/g, '_')
          .replace(/(^_|_$)/g, '');
      const base =
        project.ontologyIri.endsWith('#') || project.ontologyIri.endsWith('/')
          ? project.ontologyIri
          : `${project.ontologyIri}#`;
      const iri = `${base}${local}`;

      const entity: OntologyEntity = {
        iri,
        localName: local,
        label: newLabel.trim(),
        type: createModal.type,
        parents: createModal.parentIri ? [createModal.parentIri] : [],
        annotations: [{ property: 'rdfs:label', value: newLabel.trim(), lang: 'en' }],
        domains:
          createModal.type === 'ObjectProperty' || createModal.type === 'DataProperty'
            ? []
            : undefined,
        ranges:
          createModal.type === 'ObjectProperty' || createModal.type === 'DataProperty'
            ? []
            : undefined,
        propertyAssertions: createModal.type === 'Individual' ? [] : undefined,
        disjointWith: createModal.type === 'Class' ? [] : undefined,
      };

      const updated = await upsertEntity(project.id, entity);
      onProjectUpdate(updated);
      setActiveType(createModal.type);
      setSelectedIri(iri);
      setCreateModal(null);
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveEntity(entity: OntologyEntity) {
    const updated = await upsertEntity(project.id, entity);
    onProjectUpdate(updated);
  }

  async function handleDeleteEntity(iri: string) {
    const updated = await deleteEntity(project.id, iri);
    onProjectUpdate(updated);
    if (selectedIri === iri) {
      const fallback = Object.values(updated.entities).find((e) => e.type === activeType);
      setSelectedIri(fallback?.iri ?? null);
    }
  }

  function triggerExport(format: ExportFormat) {
    downloadOntology(project, format);
  }

  return (
    <div className="workspace-shell">
      <header className="app-header">
        <div className="brand-area">
          <span className="valeo-logo-wrap">
            <img src="/Valeo_Logo.svg" alt="Valeo" className="valeo-logo-img" />
          </span>
          <button className="btn btn-navy btn-sm" onClick={onBack}>
            <ArrowLeft size={14} />
            Projects
          </button>
          <span className="brand-title">{project.name}</span>
          <span className="domain-pill">{project.domainTag}</span>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <div className="header-view-switch">
            <button
              className={`btn btn-sm ${viewMode === 'organization' ? 'btn-primary' : 'btn-navy'}`}
              onClick={() => setViewMode('organization')}
            >
              <Building2 size={13} />
              Organization
            </button>
            <button
              className={`btn btn-sm ${viewMode === 'entities' ? 'btn-primary' : 'btn-navy'}`}
              onClick={() => setViewMode('entities')}
            >
              <Layers size={13} />
              Entities
            </button>
            <button
              className={`btn btn-sm ${viewMode === 'relations' ? 'btn-primary' : 'btn-navy'}`}
              onClick={() => setViewMode('relations')}
            >
              <GitBranch size={13} />
              Relationships &amp; Graph ({relationshipCount})
            </button>
          </div>
          <button className="btn btn-navy btn-sm" onClick={() => triggerExport('turtle')}>
            <Download size={13} />
            Export .ttl
          </button>
          <button className="btn btn-navy btn-sm" onClick={() => triggerExport('rdfxml')}>
            <Download size={13} />
            Export .owl
          </button>
          <button className="btn btn-navy btn-sm" onClick={() => triggerExport('jsonld')}>
            <Download size={13} />
            JSON-LD
          </button>
        </div>
      </header>

      <div className="workspace-body">
        {viewMode === 'organization' ? (
          <OrganizationOverview
            project={project}
            onOpenGraph={() => setViewMode('relations')}
            onSelectEntityIri={(iri) => {
              handleSelectIri(iri);
              setViewMode('entities');
            }}
          />
        ) : viewMode === 'relations' ? (
          <RelationshipBuilder
            project={project}
            onSaveEntity={handleSaveEntity}
            onSelectEntity={setSelectedIri}
          />
        ) : (
          <>
            <aside className="sidebar-pane">
              <div className="entity-tabs entity-tabs-5">
                {TABS.map((t) => (
                  <button
                    key={t.type}
                    className={`entity-tab ${activeType === t.type ? 'active' : ''}`}
                    onClick={() => setActiveType(t.type)}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <EntityIcon type={t.type} size={11} />
                      {counts[t.type]}
                    </span>
                    <span>{t.label}</span>
                  </button>
                ))}
                <button
                  className="entity-tab"
                  onClick={() => setViewMode('relations')}
                  title="Open Relationships & Graph Studio"
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <GitBranch size={11} color="#0284c7" />
                    {relationshipCount}
                  </span>
                  <span>Relations</span>
                </button>
              </div>

              <HierarchyTree
                entities={project.entities}
                activeType={activeType}
                selectedIri={selectedIri}
                onSelect={setSelectedIri}
                onCreateEntity={openCreateModal}
              />
            </aside>

            <main className="editor-pane">
              {selectedEntity ? (
                <EntityEditor
                  project={project}
                  entity={selectedEntity}
                  onSave={handleSaveEntity}
                  onDelete={handleDeleteEntity}
                  onSelectIri={handleSelectIri}
                />
              ) : (
                <div className="empty-state">
                  Select an entity from the left hierarchy or click <strong>+ Add</strong> to create one.
                </div>
              )}
            </main>
          </>
        )}
      </div>

      {createModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <EntityIcon type={createModal.type} size={18} />
                New {createModal.type}
              </h3>
              <button className="btn btn-icon" onClick={() => setCreateModal(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit}>
              {createModal.parentIri && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>
                  Parent:{' '}
                  <strong>
                    {project.entities[createModal.parentIri]?.label || createModal.parentIri}
                  </strong>
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Display Label *</label>
                <input
                  className="form-control"
                  autoFocus
                  required
                  placeholder="e.g. Thermal Valve"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Local IRI Name (optional)</label>
                <input
                  className="form-control mono"
                  placeholder="Auto-generated from label if blank"
                  value={newLocalName}
                  onChange={(e) => setNewLocalName(e.target.value)}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn" onClick={() => setCreateModal(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
