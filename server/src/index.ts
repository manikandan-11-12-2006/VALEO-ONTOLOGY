import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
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
import { FIREBASE_DB_URL } from '../../shared/firebaseCodec.js';
import { ExportFormat, OntologyEntity, OntologyProject } from '../../shared/types.js';

function log(severity: 'INFO' | 'WARNING' | 'ERROR', message: string, meta?: Record<string, unknown>) {
  const entry = {
    severity,
    timestamp: new Date().toISOString(),
    service: 'valeo-webprotege-api',
    message,
    ...(meta ?? {}),
  };
  const line = JSON.stringify(entry);
  if (severity === 'ERROR') {
    console.error(line);
  } else {
    console.log(line);
  }
}

function parsePositiveInt(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid configuration: ${name} must be a positive integer`);
  }
  return parsed;
}

const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PROD = NODE_ENV === 'production';
const PORT = parsePositiveInt(process.env.PORT, 4000, 'PORT');
const HOST = process.env.HOST || '0.0.0.0';
const MAX_UPLOAD_MB = parsePositiveInt(
  process.env.UPLOAD_MAX_FILE_SIZE_MB,
  15,
  'UPLOAD_MAX_FILE_SIZE_MB'
);
const JSON_BODY_LIMIT = process.env.JSON_BODY_LIMIT || '5mb';
const REQUEST_TIMEOUT_MS = parsePositiveInt(
  process.env.REQUEST_TIMEOUT_MS,
  30000,
  'REQUEST_TIMEOUT_MS'
);
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

if (!FIREBASE_DB_URL || !FIREBASE_DB_URL.startsWith('https://')) {
  throw new Error('Invalid configuration: FIREBASE_DB_URL must be an https:// URL');
}

const allowedOrigins =
  CORS_ORIGIN === '*'
    ? '*'
    : CORS_ORIGIN.split(',')
        .map((o) => o.trim())
        .filter(Boolean);

const app = express();
app.disable('x-powered-by');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
});

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(
  cors({
    origin: allowedOrigins === '*' ? true : allowedOrigins,
    credentials: allowedOrigins !== '*',
  })
);
app.use(express.json({ limit: JSON_BODY_LIMIT }));

app.use((req, res, next) => {
  res.setTimeout(REQUEST_TIMEOUT_MS, () => {
    if (!res.headersSent) {
      log('WARNING', 'Request timed out', { method: req.method, path: req.path });
      res.status(504).json({ error: 'Request timeout' });
    }
  });
  const start = Date.now();
  res.on('finish', () => {
    if (req.path === '/api/health' && res.statusCode < 400) return;
    log('INFO', 'HTTP request', {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
    });
  });
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'valeo-webprotege-api',
    storage: 'firebase-rtdb',
    environment: NODE_ENV,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/ready', async (_req, res) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const upstream = await fetch(`${FIREBASE_DB_URL}/projects.json?shallow=true`, {
      signal: controller.signal,
    });
    if (!upstream.ok) {
      res.status(503).json({ status: 'degraded', storage: 'unreachable' });
      return;
    }
    res.json({ status: 'ready', storage: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', storage: 'unreachable' });
  } finally {
    clearTimeout(timer);
  }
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

const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir, { maxAge: IS_PROD ? '1h' : 0 }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: `Uploaded file exceeds maximum size of ${MAX_UPLOAD_MB} MB` });
      return;
    }
    res.status(400).json({ error: 'Invalid file upload request' });
    return;
  }

  const message = err instanceof Error ? err.message : 'Unexpected server error';
  log('ERROR', 'Unhandled request error', {
    method: req.method,
    path: req.path,
    error: message,
  });

  if (!res.headersSent) {
    res.status(500).json({
      error: IS_PROD ? 'Internal server error' : message,
    });
  }
});

const server = app.listen(PORT, HOST, () => {
  log('INFO', 'Valeo WebProtégé API listening', {
    host: HOST,
    port: PORT,
    environment: NODE_ENV,
    staticAssetsEnabled: fs.existsSync(path.join(distDir, 'index.html')),
  });
});

function shutdown(signal: string) {
  log('INFO', 'Shutdown signal received', { signal });
  server.close(() => {
    log('INFO', 'HTTP server closed cleanly');
    process.exit(0);
  });
  setTimeout(() => {
    log('ERROR', 'Forced shutdown after timeout');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  log('ERROR', 'Unhandled promise rejection', {
    error: reason instanceof Error ? reason.message : String(reason),
  });
});

process.on('uncaughtException', (err) => {
  log('ERROR', 'Uncaught exception', { error: err.message });
  process.exit(1);
});
