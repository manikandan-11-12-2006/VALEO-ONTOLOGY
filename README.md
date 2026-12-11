# Valeo Ontology Studio (`valeo-webprotege`)

Collaborative OWL 2 / RDF / Turtle ontology engineering environment built with React 19, TypeScript, Vite 6, Express 4, and Firebase Realtime Database.

## Local Development

```bash
npm install
npm run dev
```

- Frontend dev server: `http://localhost:5173` (proxies `/api` to `http://localhost:4000`)
- Backend API server: `http://localhost:4000`

## Production Build & Run

```bash
npm run build:all
NODE_ENV=production PORT=8080 npm start
```

See [`.env.example`](./.env.example) for environment variable configuration.

## GCP Deployment & Handover Documentation

All Google Cloud Platform deployment artifacts, Docker configuration, and handover documentation are located in [`deployment/`](./deployment/):

- **[GCP Deployment Readiness & Technical Handover Report](./deployment/GCP-Deployment-Handover-Report.md)** (Start here for TL review)
- [Deployment Architecture](./deployment/deployment-architecture.md)
- [Deployment Guide](./deployment/deployment-guide.md)
- [Security & Networking Requirements](./deployment/security-requirements.md)
- [OWL Storage & Persistence Requirements](./deployment/storage-requirements.md)
- [GCP Infrastructure Requirements](./deployment/infrastructure-requirements.md)
- [Readiness Checklist](./deployment/readiness-checklist.md)
- [Rollback Guide](./deployment/rollback-guide.md)
- [Dockerfile](./deployment/Dockerfile) | [Cloud Build Pipeline](./deployment/cloudbuild.yaml)
