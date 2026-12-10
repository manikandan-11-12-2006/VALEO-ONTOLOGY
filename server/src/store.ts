import {
  FIREBASE_DB_URL,
  deserializeProjectFromRtdb,
  serializeProjectForRtdb,
  toRtdbKey,
} from '../../shared/firebaseCodec.js';
import { OntologyEntity, OntologyProject, ProjectSummary } from '../../shared/types.js';
import { createDefaultOrganizationProject } from './seedData.js';

async function rtdbRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${FIREBASE_DB_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Firebase RTDB error (${res.status}): ${body || res.statusText}`);
  }
  return (await res.json()) as T;
}

export function computeSummary(project: OntologyProject): ProjectSummary {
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

export async function listProjects(): Promise<ProjectSummary[]> {
  const raw = await rtdbRequest<Record<string, Record<string, unknown>> | null>('/projects.json');
  const keys = raw ? Object.keys(raw) : [];
  if (!raw || keys.length === 0 || (keys.length === 1 && keys[0] === 'valeo-adas-core')) {
    if (raw && raw['valeo-adas-core']) {
      await rtdbRequest('/projects/valeo-adas-core.json', { method: 'DELETE' });
    }
    const seed = createDefaultOrganizationProject();
    await createProject(seed);
    return [computeSummary(seed)];
  }

  return Object.values(raw)
    .map((p) => computeSummary(deserializeProjectFromRtdb(p)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getProject(id: string): Promise<OntologyProject | undefined> {
  const raw = await rtdbRequest<Record<string, unknown> | null>(
    `/projects/${encodeURIComponent(id)}.json`
  );
  if (!raw) return undefined;
  return deserializeProjectFromRtdb(raw);
}

export async function createProject(project: OntologyProject): Promise<OntologyProject> {
  await rtdbRequest(`/projects/${encodeURIComponent(project.id)}.json`, {
    method: 'PUT',
    body: JSON.stringify(serializeProjectForRtdb(project)),
  });
  return project;
}

export async function deleteProject(id: string): Promise<boolean> {
  const existing = await getProject(id);
  if (!existing) return false;
  await rtdbRequest(`/projects/${encodeURIComponent(id)}.json`, {
    method: 'DELETE',
  });
  return true;
}

export async function upsertEntity(
  projectId: string,
  entity: OntologyEntity
): Promise<OntologyProject | undefined> {
  const project = await getProject(projectId);
  if (!project) return undefined;

  const updatedAt = new Date().toISOString();
  await rtdbRequest(
    `/projects/${encodeURIComponent(projectId)}/entities/${toRtdbKey(entity.iri)}.json`,
    {
      method: 'PUT',
      body: JSON.stringify(entity),
    }
  );
  await rtdbRequest(`/projects/${encodeURIComponent(projectId)}.json`, {
    method: 'PATCH',
    body: JSON.stringify({ updatedAt }),
  });

  project.entities[entity.iri] = entity;
  project.updatedAt = updatedAt;
  return project;
}

export async function deleteEntity(
  projectId: string,
  iri: string
): Promise<OntologyProject | undefined> {
  const project = await getProject(projectId);
  if (!project || !project.entities[iri]) return undefined;

  delete project.entities[iri];
  for (const other of Object.values(project.entities)) {
    other.parents = other.parents.filter((p) => p !== iri);
    if (other.domains) other.domains = other.domains.filter((d) => d !== iri);
    if (other.ranges) other.ranges = other.ranges.filter((r) => r !== iri);
    if (other.disjointWith) other.disjointWith = other.disjointWith.filter((d) => d !== iri);
  }
  project.updatedAt = new Date().toISOString();

  await rtdbRequest(`/projects/${encodeURIComponent(projectId)}.json`, {
    method: 'PUT',
    body: JSON.stringify(serializeProjectForRtdb(project)),
  });
  return project;
}
