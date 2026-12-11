# Ontology Studio – GCP Deployment Architecture

## 1. Current Application Architecture

**Ontology Studio** (`valeo-webprotege`, v1.0.0) is a full-stack TypeScript web application for collaborative OWL 2 / RDF / Turtle ontology authoring and visualization.

- **Frontend (`src/`, `shared/`)**: React 19 + TypeScript + Vite 6 single-page application (SPA). In the current implementation, the browser connects directly to **Firebase Realtime Database (RTDB)** via the `firebase/database` SDK for real-time `onValue` synchronization and CRUD operations, while parsing and serializing OWL/RDF-XML/Turtle/JSON-LD client-side (`shared/owlParser.ts`).
- **Backend (`server/src/`, `shared/`)**: Node.js 22 + Express 4 REST API providing `/api/health`, `/api/ready`, `/api/projects`, `/api/projects/upload` (in-memory `multer` upload up to 15 MB), `/api/projects/:id/export` (Turtle, RDF/XML, JSON-LD), and `/api/projects/:id/entities`, backed by Firebase RTDB REST calls (`server/src/store.ts`).
- **Production Readiness Enhancement**: Express now serves the compiled Vite static bundle (`dist/`) and handles SPA fallback routing, enabling **single-container deployment** on Cloud Run without an external static host or cross-origin split.

## 2. Proposed GCP Architecture

### Hosting Recommendation: **Google Cloud Run (Single Unified Service)**

Ontology Studio is an ideal fit for **Google Cloud Run (fully managed)** as a single container service:
1. **Stateless Compute**: No local disk state is required at runtime; OWL uploads are parsed in memory (`multer.memoryStorage()`) and persisted to Firebase RTDB.
2. **Unified Origin**: Express serves both the React SPA (`dist/`) and `/api/*` endpoints on `$PORT` (`8080`), eliminating cross-origin latency and simplifying ingress.
3. **Scale-to-Zero & Bursting**: Scales automatically based on HTTP concurrency (`concurrency: 80`) with zero idle VM management.

### Resource Classification

| Category | GCP Resource | Purpose |
| :--- | :--- | :--- |
| **Required for Deployment** | **Google Cloud Run** | Managed serverless container runtime (`0.0.0.0:$PORT`, non-root). |
| **Required for Deployment** | **Google Artifact Registry** | Private Docker image registry storing immutable SHA-tagged images. |
| **Required for Deployment** | **Google Cloud Build** | CI/CD pipeline (`deployment/cloudbuild.yaml`) for build, push, and deploy. |
| **Required for Deployment** | **Google Secret Manager** | Stores `FIREBASE_DB_URL` (and future API secrets) injected at runtime. |
| **Required for Deployment** | **IAM Service Accounts** | Least-privilege runtime SA for Cloud Run and build SA for Cloud Build. |
| **Required for Deployment** | **Cloud Logging & Monitoring** | Collects structured JSON logs (`severity`, `durationMs`) and uptime/latency alerts. |
| **Required (Company Infra Approval)** | **HTTPS Load Balancer + Cloud Armor** | Enterprise TLS termination, custom domain routing, and WAF protection. |
| **Required (Company Infra Approval)** | **Identity-Aware Proxy (IAP)** | Enforces corporate SSO / authentication before traffic reaches Cloud Run. |
| **Optional / Future** | **Google Cloud Storage (GCS)** | Recommended if raw uploaded `.owl`/`.ttl` files or versioned snapshots must be archived. |
| **Optional / Future** | **Serverless VPC Access Connector** | Only required if Firebase/backend traffic must traverse a private corporate VPC or egress proxy. |

## 3. Component Responsibilities

- **External HTTPS Load Balancer + IAP**: Terminates TLS, authenticates corporate users via Google/IdP SSO, and forwards authorized requests to the Cloud Run serverless NEG.
- **Cloud Run Service (`ontology-studio`)**: Runs the Node.js 22 container, serves static SPA assets (`dist/`), exposes `/api/*` endpoints, emits structured JSON logs to stdout/stderr, and enforces request timeouts and upload limits.
- **Firebase Realtime Database (RTDB)**: Primary operational data store for ontology projects, entities, and custom relationships.
- **Google Cloud Storage (Optional)**: Future archive bucket for raw OWL file uploads, audit snapshots, and backups.

## 4. Architecture & Data Flow Diagram

```mermaid
flowchart LR
    User["Engineer Browser"] -->|"HTTPS (TLS 1.2+)"| LB["External HTTPS Load Balancer + Cloud Armor"]
    LB -->|"Corporate SSO Check"| IAP["Identity-Aware Proxy (IAP)"]
    IAP -->|"Authenticated Traffic (Internal/LB Ingress)"| CR["Cloud Run: ontology-studio<br/>(Express + Vite SPA, Port 8080)"]

    CR -->|"Read Secret at Startup"| SM["Google Secret Manager<br/>(FIREBASE_DB_URL)"]
    CR -->|"Structured JSON Logs"| CL["Cloud Logging & Monitoring"]
    CR -->|"HTTPS REST (Projects / OWL Import & Export)"| RTDB["Firebase Realtime Database"]
    User -->|"WSS / HTTPS (Real-time Sync)"| RTDB

    CR -.->|"Optional Future: Raw OWL Archive"| GCS["Google Cloud Storage"]

    subgraph CI_CD["CI/CD Pipeline (Approval-Gated)"]
        Repo["Approved Git Repository"] -->|"Protected Tag / Manual Trigger"| CB["Google Cloud Build"]
        CB -->|"Push Immutable Image"| AR["Google Artifact Registry"]
        CB -->|"Deploy Revision"| CR
    end
```

## 5. Deployment Flow

1. Developer merges approved PR into the protected release branch or creates a release tag.
2. **Cloud Build** (`deployment/cloudbuild.yaml`) checks out source, runs `npm ci && npm run build:all`, builds `deployment/Dockerfile`, and pushes `:<SHORT_SHA>` to **Artifact Registry**.
3. After trigger approval, Cloud Build deploys the new **Cloud Run** revision with `--no-allow-unauthenticated`, dedicated runtime service account, and Secret Manager bindings.
4. Cloud Build verifies the revision `Ready` condition and logs the service URL.

## 6. Security Boundaries

- **Ingress Boundary**: Cloud Run is configured with `--no-allow-unauthenticated` and `--ingress=internal-and-cloud-load-balancing` so direct `*.run.app` public bypass is blocked.
- **Identity Boundary**: IAP enforces user authentication at the Load Balancer edge.
- **Runtime Boundary**: Container executes as non-root `appuser` on `node:22-alpine` with read-only build artifacts and no embedded credentials.
- **Database Boundary**: **Important Note** — Because the current React frontend (`src/api.ts`) connects directly to Firebase RTDB from the user's browser, Firebase RTDB Security Rules and Firebase Authentication must be configured by the Cloud/Security team before production launch (see `security-requirements.md`).
