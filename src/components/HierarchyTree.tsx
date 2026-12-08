import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Search } from 'lucide-react';
import { EntityType, OntologyEntity } from '../../shared/types';
import { EntityIcon } from './EntityIcon';

interface Props {
  entities: Record<string, OntologyEntity>;
  activeType: EntityType;
  selectedIri: string | null;
  onSelect: (iri: string) => void;
  onCreateEntity: (type: EntityType, parentIri?: string) => void;
}

export function HierarchyTree({
  entities,
  activeType,
  selectedIri,
  onSelect,
  onCreateEntity,
}: Props) {
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const typedEntities = useMemo(
    () =>
      Object.values(entities)
        .filter((e) => e.type === activeType)
        .sort((a, b) => a.label.localeCompare(b.label)),
    [entities, activeType]
  );

  const childrenMap = useMemo(() => {
    const map = new Map<string, OntologyEntity[]>();
    if (activeType === 'Individual') return map;

    for (const entity of typedEntities) {
      for (const parentIri of entity.parents) {
        if (entities[parentIri]?.type === activeType) {
          if (!map.has(parentIri)) map.set(parentIri, []);
          map.get(parentIri)!.push(entity);
        }
      }
    }
    return map;
  }, [typedEntities, entities, activeType]);

  const roots = useMemo(() => {
    if (activeType === 'Individual') return typedEntities;
    return typedEntities.filter(
      (e) =>
        e.parents.length === 0 ||
        !e.parents.some((p) => entities[p]?.type === activeType)
    );
  }, [typedEntities, entities, activeType]);

  const filteredFlat = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return null;
    return typedEntities.filter(
      (e) =>
        e.label.toLowerCase().includes(q) ||
        e.localName.toLowerCase().includes(q) ||
        e.iri.toLowerCase().includes(q)
    );
  }, [filter, typedEntities]);

  const toggleExpand = (iri: string) => {
    setExpanded((prev) => ({ ...prev, [iri]: !(prev[iri] ?? true) }));
  };

  const renderNode = (entity: OntologyEntity, depth: number, visited = new Set<string>()) => {
    if (visited.has(entity.iri)) return null;
    const nextVisited = new Set(visited);
    nextVisited.add(entity.iri);

    const children = childrenMap.get(entity.iri) ?? [];
    const hasChildren = children.length > 0;
    const isExpanded = expanded[entity.iri] ?? true;
    const isSelected = selectedIri === entity.iri;

    return (
      <div key={`${depth}-${entity.iri}`}>
        <div
          className={`tree-node-row ${isSelected ? 'selected' : ''}`}
          style={{ paddingLeft: 8 + depth * 18 }}
          onClick={() => onSelect(entity.iri)}
        >
          <span
            className="tree-toggle"
            onClick={(e) => {
              if (!hasChildren) return;
              e.stopPropagation();
              toggleExpand(entity.iri);
            }}
          >
            {hasChildren ? (
              isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />
            ) : null}
          </span>

          <EntityIcon type={entity.type} />
          <span className="tree-node-label" title={entity.iri}>
            {entity.label || entity.localName}
          </span>

          {activeType !== 'Individual' && (
            <button
              className="tree-add-child"
              title={`Add child ${activeType}`}
              onClick={(e) => {
                e.stopPropagation();
                onCreateEntity(activeType, entity.iri);
              }}
            >
              <Plus size={13} />
            </button>
          )}
        </div>

        {hasChildren && isExpanded && children.map((c) => renderNode(c, depth + 1, nextVisited))}
      </div>
    );
  };

  return (
    <>
      <div className="tree-toolbar">
        <div className="search-box" style={{ flex: 1 }}>
          <Search size={13} />
          <input
            className="search-input"
            style={{ width: '100%', padding: '6px 10px 6px 28px', fontSize: 12 }}
            placeholder={`Filter ${activeType}s...`}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => onCreateEntity(activeType)}
          title={`Create ${activeType}`}
        >
          <Plus size={14} />
          Add
        </button>
      </div>

      <div className="tree-scroll">
        {typedEntities.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
            No {activeType} entities yet. Click <strong>+ Add</strong> to create one.
          </div>
        ) : filteredFlat ? (
          filteredFlat.map((e) => (
            <div
              key={e.iri}
              className={`tree-node-row ${selectedIri === e.iri ? 'selected' : ''}`}
              onClick={() => onSelect(e.iri)}
            >
              <span className="tree-toggle" />
              <EntityIcon type={e.type} />
              <span className="tree-node-label">{e.label || e.localName}</span>
            </div>
          ))
        ) : (
          roots.map((r) => renderNode(r, 0))
        )}
      </div>
    </>
  );
}
