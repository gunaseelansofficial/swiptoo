# Backend Performance Optimization Report

- **Eliminated N+1 sequential loop (`DB-004`):** `DeliveryService.getStats()` (`api/src/delivery/delivery.module.ts`) now executes the 7 daily commission aggregates concurrently with `Promise.all()` instead of 7 serial round trips.
- **S3 Streaming Proxy:** `MediaController` streams S3 objects directly to HTTP response without buffering full files in Node heap (`api/src/storage/storage.module.ts`).
- **Bounded Caches:** `LocationService` TTL cache is capped at `CACHE_MAX_ENTRIES = 600`.
- **Single-process PM2:** Fork mode (`instances: 1`, `node_args: --max-old-space-size=1024`, `max_memory_restart: 900M`).
