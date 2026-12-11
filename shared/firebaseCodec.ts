import { OntologyEntity, OntologyProject } from './types.js';

export const FIREBASE_DB_URL =
  (typeof process !== 'undefined' && process.env?.FIREBASE_DB_URL) ||
  'https://ontology-6442e-default-rtdb.firebaseio.com';

export function toRtdbKey(iri: string): string {
  return encodeURIComponent(iri).replace(/\./g, '%2E');
}

export function normalizeEntity(entity: OntologyEntity): OntologyEntity {
  return {
    ...entity,
    parents: Array.isArray(entity.parents) ? entity.parents : [],
    annotations: Array.isArray(entity.annotations) ? entity.annotations : [],
    domains:
      entity.type === 'ObjectProperty' || entity.type === 'DataProperty'
        ? Array.isArray(entity.domains)
          ? entity.domains
          : []
        : entity.domains,
    ranges:
      entity.type === 'ObjectProperty' || entity.type === 'DataProperty'
        ? Array.isArray(entity.ranges)
          ? entity.ranges
          : []
        : entity.ranges,
    propertyAssertions:
      entity.type === 'Individual'
        ? Array.isArray(entity.propertyAssertions)
          ? entity.propertyAssertions
          : []
        : entity.propertyAssertions,
    disjointWith:
      entity.type === 'Class'
        ? Array.isArray(entity.disjointWith)
          ? entity.disjointWith
          : []
        : entity.disjointWith,
  };
}

export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    }
    return clean as T;
  }
  return value;
}

export function serializeEntityForRtdb(entity: OntologyEntity): OntologyEntity {
  return stripUndefined(entity);
}

export function serializeProjectForRtdb(project: OntologyProject): Record<string, unknown> {
  const encodedEntities: Record<string, OntologyEntity> = {};
  for (const entity of Object.values(project.entities)) {
    encodedEntities[toRtdbKey(entity.iri)] = serializeEntityForRtdb(entity);
  }
  return stripUndefined({
    ...project,
    entities: encodedEntities,
  });
}

export function deserializeProjectFromRtdb(raw: Record<string, unknown>): OntologyProject {
  const entities: Record<string, OntologyEntity> = {};
  const rawEntities = raw.entities as Record<string, OntologyEntity> | undefined;
  if (rawEntities && typeof rawEntities === 'object') {
    for (const entity of Object.values(rawEntities)) {
      if (entity && entity.iri) {
        entities[entity.iri] = normalizeEntity(entity);
      }
    }
  }

  return {
    id: String(raw.id || ''),
    name: String(raw.name || ''),
    description: String(raw.description || ''),
    ontologyIri: String(raw.ontologyIri || ''),
    owner: String(raw.owner || 'Valeo Engineering'),
    domainTag: String(raw.domainTag || 'General'),
    createdAt: String(raw.createdAt || new Date().toISOString()),
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
    entities,
  };
}
