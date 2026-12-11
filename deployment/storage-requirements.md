# Ontology Studio – OWL File Storage & Persistence Requirements

## 1. Current Storage & OWL Handling Inspection

Ontology Studio handles `.owl`, `.ttl` (Turtle), `.rdf`, `.xml`, and `.nt` ontology files across both frontend and backend:

1. **Upload & Parsing**:
   - **Backend (`POST /api/projects/upload`)**: Uses `multer.memoryStorage()` with a configurable size limit (`UPLOAD_MAX_FILE_SIZE_MB`, default `15 MB`). The uploaded buffer is decoded as UTF-8 in memory and parsed into structured `OntologyEntity` JSON records (`server/src/owlParser.ts`).
   - **Frontend (`src/api.ts`)**: Reads the selected `File` via `file.text()` in the browser and parses it client-side (`shared/owlParser.ts`).
   - **Local Filesystem Usage**: **None at runtime.** (`data/projects.json` in the workspace is a legacy local seed artifact excluded via `.gitignore` and `.dockerignore`).
2. **Persistence**:
   - Parsed ontology projects and entities are stored as JSON in **Firebase Realtime Database (RTDB)** (`projects/<projectId>`), using `toRtdbKey()` IRI encoding (`shared/firebaseCodec.ts`).
3. **Export / Download (`GET /api/projects/:id/export` & `downloadOntology`)**:
   - Dynamically serializes the in-memory / RTDB `OntologyProject` JSON into **Turtle (`.ttl`)**, **RDF/XML (`.owl`)**, or **JSON-LD (`.jsonld`)** on demand.

---

## 2. Impact of Container Restarts & Multiple Cloud Run Instances

- **Container Restarts / Scale-to-Zero**: Zero data loss for persisted projects, because all project state lives in Firebase RTDB rather than container local disk.
- **Multiple Concurrent Instances**: Safe for horizontal scaling (`max-instances > 1`), because no session state or uploaded files are stored on local container filesystem.
- **Limitation**: In-flight HTTP uploads (`POST /api/projects/upload`) are held in container RAM until written to RTDB; if a container is terminated mid-request, the client must retry.

---

## 3. Recommended Persistent Storage Strategy

### Current Production Baseline (No Architecture Change Required)
- Continue using **Firebase Realtime Database (RTDB)** for structured ontology project/entity state.
- Enable **Firebase RTDB Automated Daily Backups** (available on Firebase Blaze plan -> Cloud Storage bucket) for disaster recovery.

### Optional / Future Enhancement: Google Cloud Storage (GCS)
If the organization requires **raw original `.owl`/`.ttl` file retention**, **binary/attachment support**, **file-level versioning**, or **ontologies exceeding 15–32 MB**:
- Provision a dedicated **Google Cloud Storage (GCS)** bucket (`<GCS_ONTOLOGY_ARCHIVE_BUCKET>`):
  - **Object Versioning**: Enabled (`gcloud storage buckets update gs://<BUCKET> --versioning`) to preserve historical revisions of uploaded OWL files.
  - **Lifecycle Policy**: Retain noncurrent versions for 90 days; transition older versions to Nearline/Coldline as per compliance.
  - **Encryption**: Google-managed encryption (default) or CMEK if required by corporate policy.
  - **Access Control**: Uniform bucket-level access (`--uniform-bucket-level-access`), private (no `allUsers`), accessed only by `<CLOUD_RUN_RUNTIME_SA>` with `roles/storage.objectAdmin` scoped to that bucket.
  - **Note**: Migrating to GCS raw file storage requires an approved code change to stream uploads to GCS and store object metadata in RTDB.

---

## 4. Limits, Validation & Recovery Summary

| Aspect | Current Configuration | Notes / Limits |
| :--- | :--- | :--- |
| **Max Upload Size** | `15 MB` (`UPLOAD_MAX_FILE_SIZE_MB`) | Cloud Run HTTP/1 request body hard limit is `32 MB`. |
| **JSON Body Limit** | `5 MB` (`JSON_BODY_LIMIT`) | Applies to entity/project JSON API requests. |
| **File Validation** | Strict RDF/OWL/Turtle/XML/NT parser | Unparseable files return `400 Bad Request`; oversized files return `413`. |
| **Backup & Recovery** | Firebase RTDB automated backups (TL to enable) | Recommended daily export to a restricted GCS backup bucket. |
| **File Versioning** | Not currently implemented in RTDB | Recommended via GCS Object Versioning if raw file history is required. |
