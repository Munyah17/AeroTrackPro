-- ==================== SUPER-ADMIN FLEET WRITES ====================
-- 0005 granted cross-tenant READ (vehicles_sadmin_select etc.) so the Master
-- Portal can inspect any organisation's fleet, but UPDATE/INSERT/DELETE on
-- vehicles and devices stayed tenant-scoped (tenant_id = auth_tenant_id()).
-- Result: a super admin could open another tenant's vehicle and hit "Rename",
-- get a success toast, and silently update zero rows.
--
-- These additive policies mirror the existing sadmin_select grants. They use
-- is_super_admin(), which (since 0028) is false while impersonating — inside
-- an impersonation session only the tenant-scoped policies apply, exactly as
-- the tenant's own admin would experience them.

create policy vehicles_sadmin_insert on vehicles
  for insert with check (is_super_admin());
create policy vehicles_sadmin_update on vehicles
  for update using (is_super_admin()) with check (is_super_admin());
create policy vehicles_sadmin_delete on vehicles
  for delete using (is_super_admin());

create policy devices_sadmin_insert on devices
  for insert with check (is_super_admin());
create policy devices_sadmin_update on devices
  for update using (is_super_admin()) with check (is_super_admin());
create policy devices_sadmin_delete on devices
  for delete using (is_super_admin());
