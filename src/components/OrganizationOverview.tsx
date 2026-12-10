import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Database,
  Filter,
  GitBranch,
  Layers,
  Link2,
  Search,
  Tag,
} from 'lucide-react';
import {
  ORGANIZATION_CATEGORIES,
  ORGANIZATION_PREDICATES,
  OrganizationPredicate,
  PredicateType,
  RelationshipDirection,
  SourceOntology,
} from '../../shared/organizationPredicates';
import { OntologyProject } from '../../shared/types';
import { OntologyGraph } from './OntologyGraph';

interface Props {
  project: OntologyProject;
  onOpenGraph: () => void;
  onSelectEntityIri: (iri: string) => void;
}

export function OrganizationOverview({ project, onOpenGraph, onSelectEntityIri }: Props) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSource, setSelectedSource] = useState<'ALL' | SourceOntology>('ALL');
  const [selectedType, setSelectedType] = useState<'ALL' | PredicateType>('ALL');
  const [selectedDirection, setSelectedDirection] = useState<'ALL' | RelationshipDirection>('ALL');
  const [domainFilter, setDomainFilter] = useState<string>('ALL');
  const [rangeFilter, setRangeFilter] = useState<string>('ALL');
  const [selectedPredicate, setSelectedPredicate] = useState<OrganizationPredicate>(
    ORGANIZATION_PREDICATES[0]
  );
  const [showMiniGraph, setShowMiniGraph] = useState(false);

  // Compute Organization-only metrics from the active predicate catalog
  const metrics = useMemo(() => {
    const total = ORGANIZATION_PREDICATES.length;
    const objectProps = ORGANIZATION_PREDICATES.filter((p) => p.predicateType === 'ObjectProperty').length;
    const dataProps = ORGANIZATION_PREDICATES.filter((p) => p.predicateType === 'DataProperty').length;
    const outgoing = ORGANIZATION_PREDICATES.filter(
      (p) => p.direction === 'outgoing' || p.direction === 'bidirectional'
    ).length;
    const incoming = ORGANIZATION_PREDICATES.filter(
      (p) => p.direction === 'incoming' || p.direction === 'bidirectional'
    ).length;
    const schemaOrg = ORGANIZATION_PREDICATES.filter((p) => p.sourceOntology === 'Schema.org').length;
    const provO = ORGANIZATION_PREDICATES.filter((p) => p.sourceOntology === 'PROV-O').length;
    return { total, objectProps, dataProps, outgoing, incoming, schemaOrg, provO };
  }, []);

  // Unique domain and range options sorted alphabetically
  const { allDomains, allRanges } = useMemo(() => {
    const dSet = new Set<string>();
    const rSet = new Set<string>();
    for (const p of ORGANIZATION_PREDICATES) {
      p.domain.forEach((d) => dSet.add(d));
      p.range.forEach((r) => rSet.add(r));
    }
    return {
      allDomains: Array.from(dSet).sort(),
      allRanges: Array.from(rSet).sort(),
    };
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of ORGANIZATION_CATEGORIES) counts[cat] = 0;
    for (const p of ORGANIZATION_PREDICATES) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filteredPredicates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ORGANIZATION_PREDICATES.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (selectedSource !== 'ALL' && p.sourceOntology !== selectedSource) return false;
      if (selectedType !== 'ALL' && p.predicateType !== selectedType) return false;
      if (selectedDirection !== 'ALL') {
        if (selectedDirection === 'outgoing' && p.direction === 'incoming') return false;
        if (selectedDirection === 'incoming' && p.direction === 'outgoing') return false;
        if (selectedDirection === 'bidirectional' && p.direction !== 'bidirectional') return false;
      }
      if (domainFilter !== 'ALL' && !p.domain.includes(domainFilter)) return false;
      if (rangeFilter !== 'ALL' && !p.range.includes(rangeFilter)) return false;
      if (q) {
        const matchName =
          p.predicateName.toLowerCase().includes(q) || p.localName.toLowerCase().includes(q);
        const matchDesc = p.description.toLowerCase().includes(q);
        if (!matchName && !matchDesc) return false;
      }
      return true;
    });
  }, [
    searchQuery,
    selectedCategory,
    selectedSource,
    selectedType,
    selectedDirection,
    domainFilter,
    rangeFilter,
  ]);

  function resetFilters() {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedSource('ALL');
    setSelectedType('ALL');
    setSelectedDirection('ALL');
    setDomainFilter('ALL');
    setRangeFilter('ALL');
  }

  return (
    <div className="org-studio">
      {/* Organization Entity Overview Header */}
      <section className="org-hero-card">
        <div className="org-hero-top">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
            <div className="org-hero-icon">
              <Building2 size={24} color="#0f1e2e" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: 19, color: 'var(--valeo-navy)' }}>
                  Organization Ontology Workspace
                </h1>
                <span className="domain-pill">Central Entity: schema:Organization</span>
                <span className="org-prov-badge">⊑ prov:Agent (prov:Organization)</span>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-secondary)', maxWidth: 820 }}>
                Exclusively models the <strong>Organization</strong> entity, its outgoing properties,
                incoming relationships where Organization is the target/range, and W3C PROV-O
                provenance &amp; accountability relations inherited via <code className="mono">prov:Agent</code>.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowMiniGraph((v) => !v)}
            >
              <GitBranch size={14} />
              {showMiniGraph ? 'Hide Graph Preview' : 'Graph Preview'}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenGraph}>
              <GitBranch size={14} />
              Open Full Relationship Graph
            </button>
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="org-metrics-grid">
          <div className="org-metric-card">
            <span className="org-metric-val">{metrics.total}</span>
            <span className="org-metric-lbl">Total Predicates</span>
          </div>
          <div className="org-metric-card">
            <span className="org-metric-val" style={{ color: 'var(--op-color)' }}>
              {metrics.objectProps}
            </span>
            <span className="org-metric-lbl">Object Properties</span>
          </div>
          <div className="org-metric-card">
            <span className="org-metric-val" style={{ color: 'var(--dp-color)' }}>
              {metrics.dataProps}
            </span>
            <span className="org-metric-lbl">Data Properties</span>
          </div>
          <div className="org-metric-card">
            <span className="org-metric-val" style={{ color: '#0284c7' }}>
              {metrics.outgoing}
            </span>
            <span className="org-metric-lbl">Outgoing (Org → *)</span>
          </div>
          <div className="org-metric-card">
            <span className="org-metric-val" style={{ color: '#7c3aed' }}>
              {metrics.incoming}
            </span>
            <span className="org-metric-lbl">Incoming (* → Org)</span>
          </div>
          <div className="org-metric-card">
            <span className="org-metric-val">{metrics.schemaOrg}</span>
            <span className="org-metric-lbl">Schema.org</span>
          </div>
          <div className="org-metric-card">
            <span className="org-metric-val">{metrics.provO}</span>
            <span className="org-metric-lbl">W3C PROV-O</span>
          </div>
        </div>
      </section>

      {showMiniGraph && (
        <div className="org-minigraph-wrap">
          <OntologyGraph
            project={project}
            selectedIri="https://schema.org/Organization"
            onSelectNode={onSelectEntityIri}
            showSubclasses={true}
            showObjectProps={true}
            showIndividuals={false}
          />
        </div>
      )}

      {/* Search & Multi-Facet Filter Bar */}
      <section className="org-filter-bar">
        <div className="org-filter-row">
          <div className="search-box" style={{ flex: '1 1 260px' }}>
            <Search size={14} />
            <input
              className="search-input"
              style={{ width: '100%' }}
              placeholder="Search by predicate name or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="form-control org-select"
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value as 'ALL' | SourceOntology)}
            aria-label="Source ontology filter"
          >
            <option value="ALL">All Sources (Schema.org &amp; PROV-O)</option>
            <option value="Schema.org">Schema.org ({metrics.schemaOrg})</option>
            <option value="PROV-O">W3C PROV-O ({metrics.provO})</option>
          </select>

          <select
            className="form-control org-select"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as 'ALL' | PredicateType)}
            aria-label="Predicate type filter"
          >
            <option value="ALL">All Predicate Types</option>
            <option value="ObjectProperty">ObjectProperty ({metrics.objectProps})</option>
            <option value="DataProperty">DataProperty ({metrics.dataProps})</option>
          </select>

          <select
            className="form-control org-select"
            value={selectedDirection}
            onChange={(e) =>
              setSelectedDirection(e.target.value as 'ALL' | RelationshipDirection)
            }
            aria-label="Relationship direction filter"
          >
            <option value="ALL">All Directions</option>
            <option value="outgoing">Outgoing from Organization</option>
            <option value="incoming">Incoming to Organization</option>
            <option value="bidirectional">Bidirectional (Org ↔ Org)</option>
          </select>

          <select
            className="form-control org-select"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            aria-label="Domain filter"
          >
            <option value="ALL">All Domains</option>
            {allDomains.map((d) => (
              <option key={d} value={d}>
                Domain: {d}
              </option>
            ))}
          </select>

          <select
            className="form-control org-select"
            value={rangeFilter}
            onChange={(e) => setRangeFilter(e.target.value)}
            aria-label="Range filter"
          >
            <option value="ALL">All Ranges</option>
            {allRanges.map((r) => (
              <option key={r} value={r}>
                Range: {r}
              </option>
            ))}
          </select>

          <button type="button" className="btn btn-sm" onClick={resetFilters}>
            <Filter size={13} />
            Reset
          </button>
        </div>
      </section>

      {/* Main 3-Column Split: Categories | Predicate List | Predicate Detail Panel */}
      <div className="org-main-split">
        {/* Left: 14 Categories */}
        <aside className="org-cat-sidebar">
          <div className="org-panel-header">
            <Tag size={14} />
            <span>Categories (14)</span>
          </div>
          <div className="org-cat-list">
            <button
              type="button"
              className={`org-cat-item ${selectedCategory === 'ALL' ? 'active' : ''}`}
              onClick={() => setSelectedCategory('ALL')}
            >
              <span>All Organization Predicates</span>
              <span className="org-cat-count">{ORGANIZATION_PREDICATES.length}</span>
            </button>
            {ORGANIZATION_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`org-cat-item ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                <span>{cat}</span>
                <span className="org-cat-count">{categoryCounts[cat] ?? 0}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* Center: Filtered Predicates List */}
        <div className="org-list-pane">
          <div className="org-panel-header" style={{ justifyContent: 'space-between' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Layers size={14} />
              Showing {filteredPredicates.length} of {ORGANIZATION_PREDICATES.length} predicates
            </span>
          </div>
          <div className="org-predicate-scroll">
            {filteredPredicates.length === 0 ? (
              <div className="empty-state" style={{ margin: 20 }}>
                No Organization predicates match the current filters.
              </div>
            ) : (
              filteredPredicates.map((p) => {
                const isSelected = selectedPredicate?.predicateName === p.predicateName;
                return (
                  <button
                    key={p.predicateName}
                    type="button"
                    className={`org-pred-row ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedPredicate(p)}
                  >
                    <div className="org-pred-row-top">
                      <span className="mono org-pred-name">{p.predicateName}</span>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <span
                          className={`org-badge ${
                            p.predicateType === 'ObjectProperty' ? 'org-badge-op' : 'org-badge-dp'
                          }`}
                        >
                          {p.predicateType}
                        </span>
                        <span
                          className={`org-badge ${
                            p.sourceOntology === 'PROV-O' ? 'org-badge-prov' : 'org-badge-schema'
                          }`}
                        >
                          {p.sourceOntology}
                        </span>
                        <span className="org-badge org-badge-dir">
                          {p.direction === 'outgoing' ? (
                            <>
                              <ArrowUpRight size={10} /> Outgoing
                            </>
                          ) : p.direction === 'incoming' ? (
                            <>
                              <ArrowDownLeft size={10} /> Incoming
                            </>
                          ) : (
                            'Out & In'
                          )}
                        </span>
                      </div>
                    </div>
                    <div className="org-pred-row-meta">
                      <span className="mono">{p.domain.join(' | ')}</span>
                      <span>→</span>
                      <span className="mono">{p.range.join(' | ')}</span>
                    </div>
                    <div className="org-pred-row-desc">{p.description}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Predicate Detail Panel */}
        <aside className="org-detail-pane">
          <div className="org-panel-header">
            <Link2 size={14} />
            <span>Predicate Detail Panel</span>
          </div>
          {selectedPredicate && (
            <div className="org-detail-body">
              <div className="org-detail-title-row">
                <h3 className="mono" style={{ margin: 0, fontSize: 16, color: 'var(--valeo-navy)' }}>
                  {selectedPredicate.predicateName}
                </h3>
                <span
                  className={`org-badge ${
                    selectedPredicate.predicateType === 'ObjectProperty'
                      ? 'org-badge-op'
                      : 'org-badge-dp'
                  }`}
                >
                  {selectedPredicate.predicateType === 'ObjectProperty'
                    ? 'Object Property'
                    : 'Data Property'}
                </span>
              </div>

              <div className="org-detail-field">
                <label>Predicate Name</label>
                <div className="mono">{selectedPredicate.predicateName}</div>
              </div>

              <div className="org-detail-field">
                <label>Namespace &amp; IRI</label>
                <div className="mono" style={{ fontSize: 11, wordBreak: 'break-all' }}>
                  {selectedPredicate.namespace}
                  <br />
                  <span style={{ color: 'var(--text-muted)' }}>{selectedPredicate.iri}</span>
                </div>
              </div>

              <div className="org-detail-field">
                <label>Source Ontology</label>
                <div>{selectedPredicate.sourceOntology}</div>
              </div>

              <div className="org-detail-field">
                <label>Category</label>
                <div>{selectedPredicate.category}</div>
              </div>

              <div className="org-detail-field">
                <label>Direction Relative to Organization</label>
                <div style={{ textTransform: 'capitalize' }}>{selectedPredicate.direction}</div>
              </div>

              <div className="org-detail-field">
                <label>Subject / Domain</label>
                <div className="org-type-chips">
                  {selectedPredicate.domain.map((d) => (
                    <span key={d} className="org-type-chip mono">
                      {d}
                    </span>
                  ))}
                </div>
              </div>

              <div className="org-detail-field">
                <label>Object / Range (Expected Types)</label>
                <div className="org-type-chips">
                  {selectedPredicate.range.map((r) => (
                    <span key={r} className="org-type-chip mono">
                      {r}
                    </span>
                  ))}
                </div>
              </div>

              <div className="org-detail-field">
                <label>Inverse Property</label>
                <div className="mono">
                  {selectedPredicate.inverseProperty ? selectedPredicate.inverseProperty : 'None defined'}
                </div>
              </div>

              <div className="org-detail-field">
                <label>Description</label>
                <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-primary)' }}>
                  {selectedPredicate.description}
                </p>
              </div>

              {project.entities[selectedPredicate.iri] && (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
                  onClick={() => onSelectEntityIri(selectedPredicate.iri)}
                >
                  <Database size={13} />
                  Inspect in Entity Editor
                </button>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
