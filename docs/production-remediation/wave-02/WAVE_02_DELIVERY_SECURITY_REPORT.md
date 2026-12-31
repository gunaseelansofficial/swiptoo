# Wave 02 — Delivery Partner & Dispatch Security Report

- Retained all verified access boundaries in `api/src/delivery/delivery.module.ts` (`@Roles(USER_ROLES.DELIVERY_PARTNER)`, ownership checks on `order.deliveryPartnerId === partnerId`).
- Retained atomic order acceptance claim (`deliveryPartnerId: null`) in `api/src/realtime/realtime.module.ts` and finite `lat` (`-90..90`) / `lng` (`-180..180`) coordinate validation.
- Single-process PM2 `fork` mode (`instances: 1`) remains required because `DispatchService` retry timers and `RealtimeBusModule` partner socket map are in-memory.
- Wave 3 items noted: `timingSafeEqual` + transactional OTP attempt counter on pickup/delivery OTPs and batching 7-day stats loop.
