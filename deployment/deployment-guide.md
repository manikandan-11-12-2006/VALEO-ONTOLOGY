# Ontology Studio – Deployment Guide

This guide covers local Docker validation and GCP Cloud Run deployment steps for **Ontology Studio** (`valeo-webprotege`). All GCP identifiers are placeholders to be supplied by the Technical Lead / Cloud team.

---

## 1. Prerequisites

- **Local Validation**:
  - Node.js `>= 22.x` and npm `>= 10.x`
  - Docker Desktop / Docker Engine `>= 24.x`
- **GCP Deployment**:
  - `gcloud` CLI authenticated with appropriate project permissions
  - Enabled GCP APIs (see `infrastructure-requirements.md`)
  - Artifact Registry Docker repository created
  - Secret Manager secret created for `FIREBASE_DB_URL`
  - Least-privilege Cloud Run runtime service account provisioned

---

## 2. Local Docker Build & Execution

All Docker commands must be executed from the repository root (`valeo-webprotege/`).

### Build the Production Image

```bash
docker build -f deployment/Dockerfile -t ontology-studio:local .
```

*(Optional)* Pass environment-specific Firebase Web SDK build arguments if overriding defaults:

```bash
docker build -f deployment/Dockerfile \
  --build-arg VITE_FIREBASE_API_KEY="<FIREBASE_API_KEY>" \
  --build-arg VITE_FIREBASE_AUTH_DOMAIN="<FIREBASE_AUTH_DOMAIN>" \
  --build-arg VITE_FIREBASE_DATABASE_URL="<FIREBASE_DATABASE_URL>" \
  --build-arg VITE_FIREBASE_PROJECT_ID="<FIREBASE_PROJECT_ID>" \
  -t ontology-studio:local .
```

### Run the Container Locally

```bash
docker run --rm -p 8080:8080 \
  -e NODE_ENV=production \
  -e PORT=8080 \
  -e HOST=0.0.0.0 \
  -e CORS_ORIGIN="http://localhost:8080" \
  -e FIREBASE_DB_URL="https://<YOUR_FIREBASE_PROJECT>-default-rtdb.firebaseio.com" \
  --name ontology-studio-local \
  ontology-studio:local
```

### Verify Local Container

```bash
# Health check
curl -f http://localhost:8080/api/health

# Readiness check (verifies Firebase RTDB connectivity)
curl -f http://localhost:8080/api/ready

# Frontend SPA load
curl -I http://localhost:8080/
```

Open `http://localhost:8080` in a browser and verify project listing, OWL upload, graph/tree rendering, and OWL export.

---

## 3. Artifact Registry Configuration

1. Authenticate Docker to Artifact Registry (one-time per host):

```bash
gcloud auth configure-docker <GCP_REGION>-docker.pkg.dev
```

2. Tag and push manually (if not using Cloud Build):

```bash
docker tag ontology-studio:local \
  <GCP_REGION>-docker.pkg.dev/<GCP_PROJECT_ID>/<ARTIFACT_REGISTRY_REPO>/ontology-studio:<IMAGE_TAG>

docker push \
  <GCP_REGION>-docker.pkg.dev/<GCP_PROJECT_ID>/<ARTIFACT_REGISTRY_REPO>/ontology-studio:<IMAGE_TAG>
```

---

## 4. Cloud Run Deployment Instructions

### Option A: Automated via Cloud Build (Recommended)

Submit a manual build or configure an approval-gated trigger using `deployment/cloudbuild.yaml`:

```bash
gcloud builds submit \
  --config=deployment/cloudbuild.yaml \
  --substitutions=\
_REGION=<GCP_REGION>,\
_AR_REPO=<ARTIFACT_REGISTRY_REPO>,\
_SERVICE_NAME=ontology-studio,\
_DEPLOY_ENV=staging,\
_CLOUD_RUN_SA=<CLOUD_RUN_RUNTIME_SA>@<GCP_PROJECT_ID>.iam.gserviceaccount.com,\
_FIREBASE_DB_SECRET=<SECRET_MANAGER_FIREBASE_DB_URL_NAME>,\
_CORS_ORIGIN=https://<APPROVED_APP_DOMAIN>
```

### Option B: Direct `gcloud run deploy`

```bash
gcloud run deploy ontology-studio \
  --image=<GCP_REGION>-docker.pkg.dev/<GCP_PROJECT_ID>/<ARTIFACT_REGISTRY_REPO>/ontology-studio:<IMAGE_TAG> \
  --region=<GCP_REGION> \
  --platform=managed \
  --service-account=<CLOUD_RUN_RUNTIME_SA>@<GCP_PROJECT_ID>.iam.gserviceaccount.com \
  --no-allow-unauthenticated \
  --ingress=internal-and-cloud-load-balancing \
  --port=8080 \
  --cpu=1 \
  --memory=512Mi \
  --min-instances=0 \
  --max-instances=5 \
  --concurrency=80 \
  --timeout=60s \
  --set-env-vars="NODE_ENV=production,CORS_ORIGIN=https://<APPROVED_APP_DOMAIN>,UPLOAD_MAX_FILE_SIZE_MB=15,REQUEST_TIMEOUT_MS=30000" \
  --set-secrets="FIREBASE_DB_URL=<SECRET_MANAGER_FIREBASE_DB_URL_NAME>:latest"
```

---

## 5. Environment Variable Reference

See `.env.example` for the full template.

| Variable | Mandatory | Default | Secret Manager | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes (prod) | `development` | No | Enables production error sanitization and static cache headers. |
| `PORT` | Yes (Cloud Run) | `4000` (local) / `8080` (Docker) | No | HTTP listen port injected by Cloud Run. |
| `HOST` | No | `0.0.0.0` | No | Bind address inside container. |
| `CORS_ORIGIN` | Recommended | `*` | No | Comma-separated allowed CORS origins or `*`. |
| `UPLOAD_MAX_FILE_SIZE_MB` | No | `15` | No | Maximum OWL/RDF/Turtle upload size in MB. |
| `JSON_BODY_LIMIT` | No | `5mb` | No | Maximum JSON API payload size. |
| `REQUEST_TIMEOUT_MS` | No | `30000` | No | Express HTTP request timeout in ms. |
| `FIREBASE_DB_URL` | Yes | Fallback in codec | **Yes** | Backend Firebase RTDB base URL. |
| `VITE_FIREBASE_*` | Optional (build-time) | Defaults in `src/firebase.ts` | No (public client IDs) | Frontend Firebase Web SDK configuration embedded at Vite build time. |

---

## 6. Post-Deployment Verification

1. Check revision status:
   ```bash
   gcloud run services describe ontology-studio --region=<GCP_REGION>
   ```
2. Verify `/api/health` and `/api/ready` via the Load Balancer / IAP-authenticated URL (or with an identity token if testing directly with IAM):
   ```bash
   curl -H "Authorization: Bearer $(gcloud auth print-identity-token)" https://<SERVICE_OR_LB_URL>/api/health
   ```
3. Confirm structured JSON logs appear in **Cloud Logging** (`resource.type="cloud_run_revision"`).

---

## 7. Troubleshooting

| Symptom | Likely Cause | Resolution |
| :--- | :--- | :--- |
| Container fails startup with `Invalid configuration` | Non-numeric `PORT` / `UPLOAD_MAX_FILE_SIZE_MB` or invalid `FIREBASE_DB_URL` | Verify env vars and Secret Manager value (`https://...`). |
| `/api/ready` returns `503 degraded` | Firebase RTDB unreachable or blocked by egress/firewall | Check Cloud Run egress / VPC rules and Firebase RTDB status. |
| `413 Payload Too Large` on OWL upload | File exceeds `UPLOAD_MAX_FILE_SIZE_MB` (default 15 MB) | Increase `UPLOAD_MAX_FILE_SIZE_MB` (note Cloud Run 32 MB HTTP/1 request cap). |
| `404` on browser refresh of sub-routes | Missing SPA fallback or old `dist/` build | Ensure `npm run build:all` ran and `dist/index.html` exists in container. |
