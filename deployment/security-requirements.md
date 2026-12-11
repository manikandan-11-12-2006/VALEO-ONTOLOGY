# Ontology Studio – Security & Networking Requirements

## 1. Transport Security (HTTPS)

- All external user traffic MUST be served over **HTTPS (TLS 1.2+)** via a **Google Cloud External HTTPS Load Balancer** with a managed SSL certificate (`<APPROVED_APP_DOMAIN>`).
- HTTP-to-HTTPS redirect must be enabled at the Load Balancer.
- Express sets defensive HTTP response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`) and disables `X-Powered-By`.

---

## 2. Authentication & Authorization

### Current Application State
- Ontology Studio currently has **no built-in user login, session management, or RBAC**.
- Backend API routes and frontend Firebase SDK calls do not enforce user identity.

### Required Production Controls
1. **Identity-Aware Proxy (IAP)** (Recommended for internal enterprise deployment):
   - Enable IAP on the Load Balancer backend service pointing to the Cloud Run Serverless NEG.
   - Restrict access to approved corporate Google Groups / engineering teams (`roles/iap.httpsResourceAccessor`).
2. **Cloud Run IAM Enforcement**:
   - Deploy Cloud Run with `--no-allow-unauthenticated`.
   - Grant `roles/run.invoker` **only** to the Load Balancer / IAP service agent (`service-<PROJECT_NUMBER>@gcp-sa-iap.iam.gserviceaccount.com`) and authorized CI verification principals.
3. **Firebase RTDB Security Rules & Auth (Critical)**:
   - Because `src/api.ts` and `src/App.tsx` connect directly from the browser to Firebase RTDB, IAP alone does **not** protect the Firebase RTDB endpoint if RTDB rules are public (`".read": true, ".write": true`).
   - **TL / Security Action Required**: Audit Firebase RTDB security rules immediately. For production, either:
     - Enable **Firebase Authentication** (e.g., corporate OIDC/SAML or Google Sign-In) with strict RTDB rules, **or**
     - Route all reads/writes exclusively through the Express backend (behind IAP) using a Firebase Admin SDK / service account and lock RTDB client rules to `false`.

---

## 3. IAM Roles & Service Accounts (Least Privilege)

Create dedicated, single-purpose service accounts:

| Service Account | Purpose | Required IAM Roles |
| :--- | :--- | :--- |
| `<CLOUD_RUN_RUNTIME_SA>` | Cloud Run container runtime identity | `roles/secretmanager.secretAccessor` (scoped to `FIREBASE_DB_URL` secret only)<br>`roles/logging.logWriter`<br>`roles/monitoring.metricWriter` |
| `<CLOUD_BUILD_SA>` | CI/CD pipeline execution | `roles/artifactregistry.writer`<br>`roles/run.developer`<br>`roles/iam.serviceAccountUser` (scoped to `<CLOUD_RUN_RUNTIME_SA>`)<br>`roles/logging.logWriter` |

- **Prohibited**: Do not use the default Compute Engine service account (`*-compute@developer.gserviceaccount.com`) or grant `roles/editor` / `roles/owner`.

---

## 4. Secrets Management

- Never commit `.env` files, service account JSON keys, or production credentials to Git or Docker images.
- Store `FIREBASE_DB_URL` (and any future API keys or Firebase Admin credentials) in **Google Secret Manager**.
- Mount secrets into Cloud Run via `--set-secrets` so they are injected only into memory at container startup.
- Note on `VITE_FIREBASE_*`: Firebase Web SDK config values are public client identifiers embedded into the frontend bundle at build time, not server secrets.

---

## 5. Network Security & Ingress

- **Cloud Run Ingress**: Set `--ingress=internal-and-cloud-load-balancing` (or `internal` if VPN/VPC-only) so the raw `*.run.app` URL cannot be accessed directly from the public internet, bypassing IAP and Cloud Armor.
- **Cloud Armor**: Attach a Cloud Armor security policy to the HTTPS Load Balancer backend for rate limiting, IP allowlisting (if corporate-VPN-only), and OWASP top-10 WAF rules.
- **CORS Configuration**: Set `CORS_ORIGIN` to the exact approved application origin (`https://<APPROVED_APP_DOMAIN>`) rather than `*`.
- **VPC Connectivity**: Not required for Firebase RTDB over HTTPS; only needed if future integrations require private RFC-1918 access (via Serverless VPC Access Connector).

---

## 6. OWL File Access Control & Data Protection

- **Upload Validation & Limits**:
  - `multer` enforces `UPLOAD_MAX_FILE_SIZE_MB` (default `15 MB`) in memory; oversized uploads return `413 Payload Too Large`.
  - JSON payloads are capped by `JSON_BODY_LIMIT` (default `5mb`).
  - Uploaded content is parsed strictly as RDF/OWL/Turtle/JSON-LD (`n3` / `fast-xml-parser`) and never executed or written to disk.
- **Error Sanitization**:
  - In `NODE_ENV=production`, unhandled errors return generic `500 Internal server error` responses without stack traces.
- **Logging & Auditing**:
  - Structured JSON logs (`severity`, `timestamp`, `method`, `path`, `statusCode`, `durationMs`) are emitted to stdout for Cloud Logging ingestion. Request bodies, OWL payloads, and credentials are never logged.
  - Enable **Cloud Audit Logs** (Admin Read, Data Read, Data Write) for Secret Manager, Artifact Registry, and Cloud Run.
