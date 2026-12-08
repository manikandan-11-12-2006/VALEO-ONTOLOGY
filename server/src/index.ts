import express from 'express';
import cors from 'cors';
import multer from 'multer';
import crypto from 'node:crypto';
import {
  buildAnnotations,
  extractLocalName,
  parseOntologyContent,
  serializeOntology,
} from './owlParser.js';
import {
  computeSummary,
  createProject,
  deleteEntity,
  deleteProject,
  getProject,
  listProjects,
  upsertEntity,
} from './store.js';
import { ExportFormat, OntologyEntity, OntologyProject } from '../../shared/types.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'valeo-webprotege-api', storage: 'firebase-rtdb' });
});

app.get('/api/projects', async (_req, res) => {
  try {
    res.json(await listProjects());
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list projects' });
  }
});

app.post('/api/projects', async (req, res) => {
  try {
    const { name, description, ontologyIri, owner, domainTag } = req.body as {
      name?: string;
      description?: string;
      ontologyIri?: string;
      owner?: string;
      domainTag?: string;
    };

    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Project name is required' });
      return;
    }

    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const id = `${slug || 'project'}-${crypto.randomUUID().slice(0, 6)}`;
    const now = new Date().toISOString();

    const project: OntologyProject = {
      id,
      name: name.trim(),
      description: description?.trim() || '',
      ontologyIri: ontologyIri?.trim() || `http://valeo.com/ontology/${slug || id}`,
      owner: owner?.trim() || 'Valeo Engineer',
      domainTag: domainTag?.trim() || 'General',
      createdAt: now,
      updatedAt: now,
      entities: {},
    };

    await createProject(project);
    res.status(201).json(computeSummary(project));
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create project' });
  }
});

app.post('/api/projects/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No ontology file uploaded' });
      return;
    }

    const content = req.file.buffer.toString('utf-8');
    const filename = req.file.originalname || 'ontology.ttl';
    const { name, description, owner, domainTag } = req.body as {
      name?: string;
      description?: string;
      owner?: string;
      domainTag?: string;
    };

    const parsed = parseOntologyContent(content, filename);
    const baseName = filename.replace(/\.(ttl|owl|rdf|xml|nt)$/i, '');
    const projectName = name?.trim() || baseName || 'Imported Ontology';
    const slug = projectName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const id = `${slug || 'imported'}-${crypto.randomUUID().slice(0, 6)}`;
    const now = new Date().toISOString();

    const project: OntologyProject = {
      id,
      name: projectName,
      description: description?.trim() || `Imported from ${filename}`,
      ontologyIri: parsed.ontologyIri,
      owner: owner?.trim() || 'Valeo Engineer',
      domainTag: domainTag?.trim() || 'Imported',
      createdAt: now,
      updatedAt: now,
      entities: parsed.entities,
    };

    await createProject(project);
    res.status(201).json(computeSummary(project));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to parse ontology file';
    res.status(400).json({ error: message });
  }
});

app.get('/api/projects/:id', async (req, res) => {
  try {
    const project = await getProject(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json(project);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load project' });
  }
});

app.delete('/api/projects/:id', async (req, res) => {
  try {
    const ok = await deleteProject(req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete project' });
  }
});

app.get('/api/projects/:id/export', async (req, res) => {
  try {
    const project = await getProject(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const formatParam = String(req.query.format || 'turtle').toLowerCase();
    const format: ExportFormat =
      formatParam === 'rdfxml' ? 'rdfxml' : formatParam === 'jsonld' ? 'jsonld' : 'turtle';

    const output = serializeOntology(project, format);
    const ext = format === 'rdfxml' ? 'owl' : format === 'jsonld' ? 'jsonld' : 'ttl';
    const contentType =
      format === 'rdfxml'
        ? 'application/rdf+xml'
        : format === 'jsonld'
        ? 'application/ld+json'
        : 'text/turtle';

    res.setHeader('Content-Type', `${contentType}; charset=utf-8`);
    res.setHeader('Content-Disposition', `attachment; filename="${project.id}.${ext}"`);
    res.send(output);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to export project' });
  }
});

app.put('/api/projects/:id/entities', async (req, res) => {
  try {
    const project = await getProject(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const body = req.body as Partial<OntologyEntity>;
    if (!body.iri || !body.type) {
      res.status(400).json({ error: 'Entity iri and type are required' });
      return;
    }

    const entity: OntologyEntity = {
      iri: body.iri.trim(),
      localName: body.localName?.trim() || extractLocalName(body.iri.trim()),
      label: body.label?.trim() || extractLocalName(body.iri.trim()),
      type: body.type,
      parents: Array.isArray(body.parents) ? body.parents : [],
      annotations: buildAnnotations(Array.isArray(body.annotations) ? body.annotations : []),
      domains: body.domains,
      ranges: body.ranges,
      propertyAssertions: body.propertyAssertions,
      disjointWith: body.disjointWith,
    };

    const updated = await upsertEntity(req.params.id, entity);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save entity' });
  }
});

app.delete('/api/projects/:id/entities', async (req, res) => {
  try {
    const iri = String(req.query.iri || '');
    if (!iri) {
      res.status(400).json({ error: 'Query parameter iri is required' });
      return;
    }
    const updated = await deleteEntity(req.params.id, iri);
    if (!updated) {
      res.status(404).json({ error: 'Project or entity not found' });
      return;
    }
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete entity' });
  }
});

app.listen(PORT, () => {
  console.log(`Valeo WebProtégé API listening on http://localhost:${PORT} (Firebase RTDB)`);
});
