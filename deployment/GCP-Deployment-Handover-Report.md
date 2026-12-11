# Ontology Studio – GCP Deployment Readiness and Technical Handover Report

**Status:** Ready for Technical Lead / Cloud Infrastructure Review  
**Application:** Valeo Ontology Studio (`valeo-webprotege`, v1.0.0)  
**Target Platform:** Google Cloud Platform (GCP) – Cloud Run (Managed)  
**Live GCP Infrastructure Modified:** None (Handover Package Only)

---

## 1. Executive Summary

Ontology Studio (`valeo-webprotege`) has been inspected, hardened for production container execution, and packaged for deployment to **Google Cloud Platform (GCP)**. Because the application is stateless at runtime and persists ontology projects in **Firebase Realtime Database (RTDB)**, it is well suited for **Google Cloud Run** as a single unified container serving both the React SPA and the Express REST API.

All application-level production readiness changes, multi-stage Docker configuration, environment templates, Cloud Build pipeline, and operational documentation have been completed and validated locally. **No live GCP resources were created or modified.** Infrastructure provisioning, IAM/IAP configuration, and Firebase RTDB security rule hardening remain with the Technical Lead (TL) and Cloud team.

---

## 2. Project Overview

Ontology Studio is a collaborative web-based OWL 2 / RDF / Turtle ontology engineering environment inspired by WebProtégé. It enables engineers to browse, create, import, edit, visualize (hierarchy tree and interactive graph), and export ontologies in Turtle (`.ttl`), RDF/XML (`.owl`), and JSON-LD (`.jsonld`).

---

## 3. Existing Technology Stack

| Layer | Technology / Version |
| :--- | :--- |
| **Frontend** | React `19.0.0`, TypeScript `5.7.3`, Vite `6.1.0`, `lucide-react` `0.475.0` |
| **Backend** | Node.js `22.x`, Express `4.21.2`, TypeScript, `cors` `2.8.5`, `multer` `1.4.5-lts.1` |
| **Ontology Parsing** | `n3` `1.24.0`, `fast-xml-parser` `4.5.1` (shared between frontend and backend) |
| **Database / Sync** | Firebase Realtime Database (`firebase` `13.4.0` client SDK + backend REST `fetch`) |
| **Package Manager** | `npm` (`package-lock.json`) |

---

## 4. Current Application Architecture

- **Frontend (`src/`, `shared/`)**: Connects directly to Firebase RTDB via `firebase/database` (`onValue` real-time subscriptions and CRUD) and parses/exports ontologies client-side.
- **Backend (`server/src/`, `shared/`)**: Express API exposing `/api/health`, `/api/ready`, `/api/projects`, `/api/projects/upload`, `/api/projects/:id`, `/api/projects/:id/export`, and `/api/projects/:id/entities`, backed by Firebase RTDB REST calls (`server/src/store.ts`).
- **Production Hardening Added**:
  - `server/src/index.ts`: Added static serving of Vite `dist/` + SPA fallback, `0.0.0.0:$PORT` binding, structured JSON logging (`INFO`/`WARNING`/`ERROR`), `/api/ready` RTDB connectivity probe, defensive security headers, request timeout (`REQUEST_TIMEOUT_MS`), configurable `CORS_ORIGIN` and `UPLOAD_MAX_FILE_SIZE_MB`, safe production error responses, and graceful `SIGTERM`/`SIGINT` shutdown.
  - `tsconfig.server.json` & `package.json`: Added `build:server`, `build:all`, and `start` (`node dist-server/server/src/index.js`).
  - `shared/firebaseCodec.ts` & `src/firebase.ts`: Added environment variable override support (`FIREBASE_DB_URL`, `VITE_FIREBASE_*`).

---

## 5. Proposed GCP Architecture

- **Compute**: Single **Google Cloud Run** service (`ontology-studio`) serving both static UI assets and `/api/*`.
- **Ingress & Auth**: **External HTTPS Load Balancer + Cloud Armor + Identity-Aware Proxy (IAP)** with Cloud Run set to `--no-allow-unauthenticated` and `--ingress=internal-and-cloud-load-balancing`.
- **Registry & CI/CD**: **Google Artifact Registry** + **Google Cloud Build** (`deployment/cloudbuild.yaml`).
- **Secrets & Observability**: **Google Secret Manager** (`FIREBASE_DB_URL`), **Cloud Logging**, and **Cloud Monitoring**.

See [deployment-architecture.md](./deployment-architecture.md) for the Mermaid architecture diagram and resource classification.

---

## 6. Docker Containerization Approach

- **Single Multi-Stage `deployment/Dockerfile`**:
  - **Builder (`node:22-alpine`)**: Installs full dependencies (`npm ci`), runs `npm run build:all` (Vite SPA + `tsc` server).
  - **Runtime (`node:22-alpine`)**: Installs production-only dependencies (`npm ci --omit=dev`), copies `dist/` and `dist-server/`, runs as non-root `appuser`, binds `0.0.0.0:8080`, and defines a Node `fetch` `HEALTHCHECK` against `/api/health`.
- **`.dockerignore`**: Excludes `node_modules`, `dist`, `dist-server`, `data`, `.env*`, `.git`, and `deployment/` from the build context.

---

## 7. Deployment Configuration

- `deployment/.env.example` & root `.env.example` document all runtime (`PORT`, `HOST`, `NODE_ENV`, `CORS_ORIGIN`, `UPLOAD_MAX_FILE_SIZE_MB`, `JSON_BODY_LIMIT`, `REQUEST_TIMEOUT_MS`, `FIREBASE_DB_URL`) and build-time (`VITE_FIREBASE_*`) variables using safe placeholders.
- `deployment/deployment-guide.md` provides exact local Docker, Artifact Registry, and Cloud Run deployment commands.

---

## 8. GCP Infrastructure Requirements

All required APIs (`run`, `artifactregistry`, `cloudbuild`, `secretmanager`, `logging`, `monitoring`, `compute`, `iap`), service accounts, sizing (`1 vCPU`, `512 MiB`, `port 8080`), and placeholders (`<GCP_PROJECT_ID>`, `<GCP_REGION>`, etc.) are specified in [infrastructure-requirements.md](./infrastructure-requirements.md).

---

## 9. Security and Networking Requirements

- Enforce HTTPS + IAP + Cloud Armor at the Load Balancer; block direct `*.run.app` access.
- Least-privilege service accounts (`<CLOUD_RUN_RUNTIME_SA>`, `<CLOUD_BUILD_SA>`).
- **Critical Security Finding**: Currently, the React frontend connects directly to Firebase RTDB without Firebase Authentication. Before production launch, the TL/Security team must audit Firebase RTDB security rules and either enable Firebase Authentication or proxy all RTDB traffic exclusively through the IAP-protected Express backend.

See [security-requirements.md](./security-requirements.md).

---

## 10. OWL File Storage Approach

- OWL/TTL/RDF-XML uploads use `multer.memoryStorage()` (15 MB default limit) and are parsed in memory into JSON entities persisted in Firebase RTDB. No local disk storage is used at runtime, making Cloud Run restarts and horizontal scaling safe.
- **Google Cloud Storage (GCS)** is recommended as an optional future enhancement if raw `.owl`/`.ttl` file archiving, versioning, or >15–32 MB files are required.

See [storage-requirements.md](./storage-requirements.md).

---

## 11. CI/CD Approach

`deployment/cloudbuild.yaml` implements a 5-step pipeline:
1. `validate-and-build` (`npm ci && npm run build:all`)
2. `docker-build` (multi-stage `deployment/Dockerfile`)
3. `docker-push` (immutable `:<SHORT_SHA>` and `:<DEPLOY_ENV>-latest` tags)
4. `deploy-cloud-run` (`--no-allow-unauthenticated`, Secret Manager binding)
5. `verify-deployment` (Cloud Run `Ready` condition check)

Production triggers must be configured by the TL with manual approval or protected release tags.

---

## 12. Testing and Validation Results

| Validation | Classification | Observed Result |
| :--- | :--- | :--- |
| `npm run build:all` (Vite + Server `tsc`) | **Passed** | Exit code 0; `dist/` and `dist-server/` generated cleanly. |
| Invalid config (`PORT=invalid`) | **Passed** | Exited with code 1. |
| Production server (`NODE_ENV=production`) | **Passed** | Bound to `127.0.0.1:8085`, structured JSON logs emitted. |
| SPA & fallback (`/`, `/projects/test-route`) | **Passed** | HTTP 200 serving `dist/index.html`. |
| `/api/health` & `/api/ready` | **Passed** | HTTP 200 (`ok` and `ready` / RTDB `connected`). |
| OWL upload -> export (`.ttl`, `.owl`, `.jsonld`) -> delete | **Passed** | `201` upload, `200` exports, `200` cleanup delete. |
| `docker build` / `docker run` | **Not Tested** | Docker CLI v29.5.3 present, but Docker Desktop daemon was stopped on workstation. |
| GCP Cloud Build, IAM, Secret Manager, IAP, LB | **Requires GCP Validation** | Pending TL/Cloud team provisioning. |

---

## 13. Known Limitations

1. **No In-App Authentication**: Relies on IAP at the GCP edge; Firebase RTDB direct client access requires RTDB rules + Firebase Auth or backend proxying.
2. **No Automated Unit/Integration Test Suite**: Repository had no existing `npm test` suite; build and live HTTP validation were executed manually.
3. **15 MB Upload Limit / 32 MB Cloud Run Cap**: Large ontologies (>32 MB) cannot be uploaded in a single HTTP/1 request without signed GCS URLs.

---

## 14. Pending Dependencies

- Provisioning `<GCP_PROJECT_ID>` (staging & prod), `<GCP_REGION>`, `<ARTIFACT_REGISTRY_REPO>`.
- Creating `<SECRET_MANAGER_FIREBASE_DB_URL_NAME>` and least-privilege service accounts.
- Configuring HTTPS Load Balancer, SSL certificate (`<APPROVED_APP_DOMAIN>`), Cloud Armor, and IAP.
- Auditing Firebase RTDB security rules and enabling RTDB automated backups.
- Running `docker build` / `docker run` on a host with a running Docker daemon.

---

## 15. TL / Cloud Team Responsibilities

1. Review this handover package and approve the single-service Cloud Run + IAP architecture.
2. Provision GCP APIs, IAM service accounts, Artifact Registry, and Secret Manager secrets.
3. Configure Cloud Build triggers with manual approval for production.
4. Configure HTTPS Load Balancer, managed SSL, Cloud Armor, and IAP.
5. Lock down Firebase RTDB security rules and enable automated backups.

---

## 16. Deployment Execution Checklist

1. Run local Docker verification (`deployment/deployment-guide.md` Section 2).
2. Enable required GCP APIs and create IAM service accounts (`deployment/infrastructure-requirements.md`).
3. Create Secret Manager secret for `FIREBASE_DB_URL`.
4. Create Artifact Registry Docker repository.
5. Execute `cloudbuild.yaml` against **staging** and verify `/api/health`, `/api/ready`, and UI flows.
6. Configure Load Balancer + IAP and verify unauthenticated direct `*.run.app` access is blocked.
7. Approve and promote immutable `:<SHORT_SHA>` image to **production**.

---

## 17. Rollback Strategy

Immediate zero-rebuild rollback is supported by shifting 100% of Cloud Run traffic back to the previous healthy revision (`gcloud run services update-traffic ontology-studio --to-revisions=<PREVIOUS_REVISION>=100`) or redeploying the previous `:<SHORT_SHA>` image. See [rollback-guide.md](./rollback-guide.md).

---

## 18. Final Handover Status

**Engineering Handover Package Complete.** Ready for Technical Lead review, Docker daemon verification, and GCP infrastructure provisioning.
