import { get, ref, remove, set, update } from 'firebase/database';
import {
  deserializeProjectFromRtdb,
  serializeEntityForRtdb,
  serializeProjectForRtdb,
  toRtdbKey,
} from '../shared/firebaseCodec';
import { parseOntologyContent, serializeOntology } from '../shared/owlParser';
import { createDefaultOrganizationProject } from '../shared/seedData';
import { ExportFormat, OntologyEntity, OntologyProject, ProjectSummary } from '../shared/types';
import { PredefinedRelationship } from '../shared/valeoRelationships';
import { rtdb } from './firebase';

function computeSummary(project: OntologyProject): ProjectSummary {
  let classes = 0;
  let objectProperties = 0;
  let dataProperties = 0;
  let individuals = 0;

  for (const entity of Object.values(project.entities)) {
    if (entity.type === 'Class') classes++;
    else if (entity.type === 'ObjectProperty') objectProperties++;
    else if (entity.type === 'DataProperty') dataProperties++;
    else if (entity.type === 'Individual') individuals++;
  }

  return {
    id: project.id,
    name: project.name,
    description: project.description,
    ontologyIri: project.ontologyIri,
    owner: project.owner,
    domainTag: project.domainTag,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    stats: { classes, objectProperties, dataProperties, individuals },
  };
}

export async function fetchProjects(): Promise<ProjectSummary[]> {
  const snap = await get(ref(rtdb, 'projects'));
  const val = snap.val() as Record<string, Record<string, unknown>> | null;
  const keys = val ? Object.keys(val) : [];
  if (!val || keys.length === 0 || (keys.length === 1 && keys[0] === 'valeo-adas-core')) {
    if (val && val['valeo-adas-core']) {
      await remove(ref(rtdb, 'projects/valeo-adas-core'));
    }
    const seed = createDefaultOrganizationProject();
    await set(ref(rtdb, `projects/${seed.id}`), serializeProjectForRtdb(seed));
    return [computeSummary(seed)];
  }
  return Object.values(val)
    .map((raw) => computeSummary(deserializeProjectFromRtdb(raw)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function fetchProject(id: string): Promise<OntologyProject> {
  const snap = await get(ref(rtdb, `projects/${id}`));
  const val = snap.val() as Record<string, unknown> | null;
  if (!val) {
    throw new Error('Project not found');
  }
  return deserializeProjectFromRtdb(val);
}

export async function createProject(payload: {
  name: string;
  description: string;
  ontologyIri: string;
  owner: string;
  domainTag: string;
}): Promise<ProjectSummary> {
  if (!payload.name.trim()) {
    throw new Error('Project name is required');
  }

  const slug = payload.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const suffix = crypto.randomUUID().slice(0, 6);
  const id = `${slug || 'project'}-${suffix}`;
  const now = new Date().toISOString();

  const project: OntologyProject = {
    id,
    name: payload.name.trim(),
    description: payload.description?.trim() || '',
    ontologyIri: payload.ontologyIri?.trim() || `http://valeo.com/ontology/${slug || id}`,
    owner: payload.owner?.trim() || 'Valeo Engineer',
    domainTag: payload.domainTag?.trim() || 'General',
    createdAt: now,
    updatedAt: now,
    entities: {},
  };

  await set(ref(rtdb, `projects/${id}`), serializeProjectForRtdb(project));
  return computeSummary(project);
}

export async function uploadOntology(formData: FormData): Promise<ProjectSummary> {
  const file = formData.get('file');
  if (!(file instanceof File)) {
    throw new Error('No ontology file selected');
  }

  const content = await file.text();
  const filename = file.name || 'ontology.ttl';
  const name = String(formData.get('name') || '').trim();
  const domainTag = String(formData.get('domainTag') || '').trim();

  const parsed = parseOntologyContent(content, filename);
  const baseName = filename.replace(/\.(ttl|owl|rdf|xml|nt)$/i, '');
  const projectName = name || baseName || 'Imported Ontology';
  const slug = projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const id = `${slug || 'imported'}-${crypto.randomUUID().slice(0, 6)}`;
  const now = new Date().toISOString();

  const project: OntologyProject = {
    id,
    name: projectName,
    description: `Imported from ${filename}`,
    ontologyIri: parsed.ontologyIri,
    owner: 'Valeo Engineer',
    domainTag: domainTag || 'Imported',
    createdAt: now,
    updatedAt: now,
    entities: parsed.entities,
  };

  await set(ref(rtdb, `projects/${id}`), serializeProjectForRtdb(project));
  return computeSummary(project);
}

export async function deleteProject(id: string): Promise<void> {
  await remove(ref(rtdb, `projects/${id}`));
}

export async function upsertEntity(
  projectId: string,
  entity: OntologyEntity
): Promise<OntologyProject> {
  const project = await fetchProject(projectId);
  const updatedAt = new Date().toISOString();

  await set(
    ref(rtdb, `projects/${projectId}/entities/${toRtdbKey(entity.iri)}`),
    serializeEntityForRtdb(entity)
  );
  await update(ref(rtdb, `projects/${projectId}`), { updatedAt });

  project.entities[entity.iri] = entity;
  project.updatedAt = updatedAt;
  return project;
}

export async function deleteEntity(projectId: string, iri: string): Promise<OntologyProject> {
  const project = await fetchProject(projectId);
  delete project.entities[iri];

  for (const other of Object.values(project.entities)) {
    other.parents = other.parents.filter((p) => p !== iri);
    if (other.domains) other.domains = other.domains.filter((d) => d !== iri);
    if (other.ranges) other.ranges = other.ranges.filter((r) => r !== iri);
    if (other.disjointWith) other.disjointWith = other.disjointWith.filter((d) => d !== iri);
  }
  project.updatedAt = new Date().toISOString();

  await set(ref(rtdb, `projects/${projectId}`), serializeProjectForRtdb(project));
  return project;
}

export async function fetchCustomRelationships(): Promise<PredefinedRelationship[]> {
  const snap = await get(ref(rtdb, 'customRelationships'));
  const val = snap.val() as Record<string, PredefinedRelationship> | null;
  if (!val) return [];
  return Object.values(val);
}

export async function saveCustomRelationship(rel: PredefinedRelationship): Promise<void> {
  const payload: Record<string, unknown> = {
    localName: rel.localName,
    label: rel.label,
    category: rel.category,
    description: rel.description,
  };
  if (rel.inverse) payload.inverse = rel.inverse;
  if (rel.characteristics?.length) payload.characteristics = rel.characteristics;
  await set(ref(rtdb, `customRelationships/${toRtdbKey(rel.localName)}`), payload);
}

export function downloadOntology(project: OntologyProject, format: ExportFormat): void {
  const output = serializeOntology(project, format);
  const ext = format === 'rdfxml' ? 'owl' : format === 'jsonld' ? 'jsonld' : 'ttl';
  const mime =
    format === 'rdfxml'
      ? 'application/rdf+xml'
      : format === 'jsonld'
      ? 'application/ld+json'
      : 'text/turtle';

  const blob = new Blob([output], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.id}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
