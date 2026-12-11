# Ontology Studio – GCP Infrastructure Requirements

This document specifies all Google Cloud Platform (GCP) resources, APIs, permissions, and configuration placeholders required from the Technical Lead / Cloud Infrastructure team.

---

## 1. Required GCP APIs

Enable the following APIs in `<GCP_PROJECT_ID>`:

| API | Service Name | Purpose |
| :--- | :--- | :--- |
| Cloud Run Admin API | `run.googleapis.com` | Host the containerized Ontology Studio service |
| Artifact Registry API | `artifactregistry.googleapis.com` | Store versioned Docker images |
| Cloud Build API | `cloudbuild.googleapis.com` | Execute CI/CD build and deployment pipeline |
| Secret Manager API | `secretmanager.googleapis.com` | Store `FIREBASE_DB_URL` and runtime secrets |
| Cloud Logging API | `logging.googleapis.com` | Collect structured container and audit logs |
| Cloud Monitoring API | `monitoring.googleapis.com` | Uptime checks, latency, and error-rate alerts |
| Compute Engine / Load Balancing | `compute.googleapis.com` | External HTTPS Load Balancer, SSL cert, Serverless NEG *(infra approval)* |
| Identity-Aware Proxy API | `iap.googleapis.com` | Corporate SSO authentication at Load Balancer *(infra approval)* |
| Cloud Storage API *(Optional)* | `storage.googleapis.com` | Required only if raw OWL archive / RTDB backups use GCS |

---

## 2. GCP Services & Sizing Recommendations

| Service | Resource Placeholder | Recommended Configuration |
| :--- | :--- | :--- |
| **Artifact Registry** | `<ARTIFACT_REGISTRY_REPO>` | Format: `DOCKER`, Region: `<GCP_REGION>`, Immutable tags / vulnerability scanning enabled |
| **Cloud Run** | `ontology-studio` | CPU: `1 vCPU`, Memory: `512 MiB`, Port: `8080`, Concurrency: `80`, Timeout: `60s`, Min instances: `0` (staging) / `1` (prod), Max instances: `5` |
| **Secret Manager** | `<SECRET_MANAGER_FIREBASE_DB_URL_NAME>` | Replication: Automatic (or region-restricted per compliance) |
| **HTTPS Load Balancer** | `<LOAD_BALANCER_NAME>` | Global External Application Load Balancer + Serverless NEG + Managed SSL (`<APPROVED_APP_DOMAIN>`) |
| **Identity-Aware Proxy** | IAP on Backend Service | OAuth consent screen configured; access granted to approved corporate Google Group(s) |
| **Firebase RTDB** | `<YOUR_FIREBASE_PROJECT>-default-rtdb` | Blaze plan automated daily backups enabled; security rules locked down |

---

## 3. IAM Permissions Matrix

| Principal | Resource | Role |
| :--- | :--- | :--- |
| `<CLOUD_RUN_RUNTIME_SA>` | Secret `<SECRET_MANAGER_FIREBASE_DB_URL_NAME>` | `roles/secretmanager.secretAccessor` |
| `<CLOUD_RUN_RUNTIME_SA>` | Project | `roles/logging.logWriter`, `roles/monitoring.metricWriter` |
| `<CLOUD_BUILD_SA>` | Artifact Registry Repo | `roles/artifactregistry.writer` |
| `<CLOUD_BUILD_SA>` | Cloud Run Service | `roles/run.developer` |
| `<CLOUD_BUILD_SA>` | `<CLOUD_RUN_RUNTIME_SA>` | `roles/iam.serviceAccountUser` |
| IAP Service Agent | Cloud Run Service | `roles/run.invoker` |
| Authorized Engineering Users/Groups | IAP-secured Backend Service | `roles/iap.httpsResourceAccessor` |

---

## 4. Region & Network Requirements

- **Region (`<GCP_REGION>`)**: Select the approved corporate region closest to engineering users and Firebase RTDB (e.g., `europe-west1` or `us-central1`) to minimize RTDB REST latency.
- **Ingress**: `--ingress=internal-and-cloud-load-balancing` to prevent direct public access to `*.run.app`.
- **VPC**: Not required for baseline Firebase RTDB connectivity over HTTPS. Add a Serverless VPC Access Connector only if corporate policy mandates outbound traffic through a Cloud NAT / proxy.

---

## 5. Configuration Placeholders Checklist (For TL / Cloud Team)

| Placeholder | Description |
| :--- | :--- |
| `<GCP_PROJECT_ID>` | Target GCP Project ID (separate projects for staging and production) |
| `<GCP_REGION>` | Approved GCP deployment region |
| `<ARTIFACT_REGISTRY_REPO>` | Docker repository name in Artifact Registry |
| `<CLOUD_RUN_RUNTIME_SA>` | Dedicated runtime service account name |
| `<CLOUD_BUILD_SA>` | Dedicated Cloud Build service account name |
| `<SECRET_MANAGER_FIREBASE_DB_URL_NAME>` | Secret Manager secret name holding Firebase RTDB URL |
| `<APPROVED_APP_DOMAIN>` | Corporate DNS hostname for Load Balancer SSL certificate |
