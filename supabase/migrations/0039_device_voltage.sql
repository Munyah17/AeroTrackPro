-- 0039_device_voltage.sql
-- Add battery voltage tracking for hardware trackers

alter table devices add column if not exists battery_voltage numeric(5,2);
alter table devices add column if not exists external_voltage numeric(5,2);
alter table devices add column if not exists voltage_updated_at timestamptz;

-- Index for voltage-based alerts
create index if not exists idx_devices_voltage on devices(battery_voltage) where battery_voltage is not null;
