-- 0037_module_trackers.sql
-- Phones and laptops are tracked MODULES, not vehicles. They live on the
-- devices table as first-class trackables with their own pages and per-module
-- configuration; the vehicles table is reserved for wheeled assets and
-- hardware-bound vehicles.
--
--   devices.tracker_kind    'hardware' | 'phone' | 'laptop'
--   devices.config          jsonb — per-module settings (report interval,
--                           battery alerts, paired-module notes, ...)
--   devices.paired_device_id  optional link (e.g. laptop agent ↔ concealed
--                           hardware module reporting the same asset)

alter table devices
  add column if not exists tracker_kind text,
  add column if not exists config jsonb not null default '{}'::jsonb,
  add column if not exists paired_device_id uuid references devices(id) on delete set null;

-- Backfill from the protocol/model markers the app already writes.
update devices set tracker_kind = 'phone'
  where protocol = 'osmand' or device_model = 'traccar-client-phone';
update devices set tracker_kind = 'laptop'
  where protocol = 'laptop-agent' or device_model = 'aerotrack-laptop-agent';
update devices set tracker_kind = 'hardware' where tracker_kind is null;

alter table devices alter column tracker_kind set not null;
alter table devices alter column tracker_kind set default 'hardware';

alter table devices drop constraint if exists devices_tracker_kind_check;
alter table devices add constraint devices_tracker_kind_check
  check (tracker_kind in ('hardware', 'phone', 'laptop'));

create index if not exists idx_devices_tracker_kind
  on devices(tenant_id, tracker_kind) where tracker_kind <> 'hardware';
