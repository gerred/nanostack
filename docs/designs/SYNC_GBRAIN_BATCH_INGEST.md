# /sync-gbrain Batch Ingest Migration - Archived Design

The full implemented migration design is archived at `SYNC_GBRAIN_BATCH_INGEST.md.gz`.

This document is historical: the D1-D8 decisions landed, and the live behavior now lives in `bin/gstack-memory-ingest.ts`, `bin/gstack-gbrain-sync.ts`, and their tests. Keep this pointer readable so release notes and TODO context still resolve without loading the full implementation plan into routine text scans.

To inspect the preserved artifact locally:

```bash
gzip -cd docs/designs/SYNC_GBRAIN_BATCH_INGEST.md.gz
```
