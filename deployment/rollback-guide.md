# Ontology Studio – Rollback Guide

## 1. Container Image Versioning Strategy

Every Cloud Build run tags images in Artifact Registry using the immutable Git short commit SHA:
- `<GCP_REGION>-docker.pkg.dev/<GCP_PROJECT_ID>/<ARTIFACT_REGISTRY_REPO>/ontology-studio:<SHORT_SHA>`

**Rule**: Never rely on `:latest` for rollbacks. Always roll back to a known-good immutable `:<SHORT_SHA>` image digest or an existing Cloud Run revision.

---

## 2. Identify Previous Healthy Revision

List recent Cloud Run revisions and their traffic allocation:

```bash
gcloud run revisions list \
  --service=ontology-studio \
  --region=<GCP_REGION> \
  --format="table(metadata.name,status.conditions[0].status,spec.containers[0].image,metadata.creationTimestamp)"
```

Identify the last known-good revision name (e.g., `ontology-studio-00012-abc`).

---

## 3. Rollback Procedure

### Option A: Instant Traffic Rollback (Fastest – Zero Rebuild)

Shift 100% of traffic back to the previous healthy Cloud Run revision:

```bash
gcloud run services update-traffic ontology-studio \
  --region=<GCP_REGION> \
  --to-revisions=<PREVIOUS_HEALTHY_REVISION>=100
```

### Option B: Redeploy Previous Immutable Image

If configuration/env vars also need reverting, redeploy the previous `:<SHORT_SHA>` image:

```bash
gcloud run deploy ontology-studio \
  --image=<GCP_REGION>-docker.pkg.dev/<GCP_PROJECT_ID>/<ARTIFACT_REGISTRY_REPO>/ontology-studio:<PREVIOUS_SHORT_SHA> \
  --region=<GCP_REGION>
```

---

## 4. Post-Rollback Verification

1. Confirm 100% traffic is routed to the target revision:
   ```bash
   gcloud run services describe ontology-studio --region=<GCP_REGION> \
     --format="value(status.traffic)"
   ```
2. Verify `/api/health` and `/api/ready` return HTTP `200`.
3. Confirm in **Cloud Logging** that `5xx` error rates have returned to baseline.
4. Notify the Technical Lead and open a post-incident review before re-attempting the failed release.
