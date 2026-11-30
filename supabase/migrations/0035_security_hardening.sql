-- 0035_security_hardening.sql
-- Close privilege-escalation and public-content write gaps found in the
-- RLS audit. Run in the Supabase SQL editor.
--
-- Findings addressed:
--   1. users_update/users_insert let any tenant admin (or a user editing
--      their own row) change role -> 'super_admin', status, permissions,
--      tenant_id or auth_id. Full platform takeover was possible with a
--      single PostgREST call.
--   2. tenants_update let a tenant admin rewrite plan, status,
--      account_kind, parent_tenant_id, mrr_usd, limits, trial_ends_at and
--      domain_status — self-upgrading to enterprise / platform tenant.
--   3. vehicle_profiles / hero_slides / partner_logos had
--      "for all to authenticated using (true)" write policies — ANY signed-in
--      user could deface public marketing content.
--   4. device_commands_insert had no role check — any tenant member
--      (including viewer/driver) could queue engine-immobilize commands.

-- =====================================================================
-- 1. users — guard privileged columns
-- =====================================================================
create or replace function guard_user_privileged_columns() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  caller_role text := auth_user_role();
begin
  -- Service role, auth triggers and migrations have no JWT uid → bypass.
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.role = 'super_admin' and not is_super_admin() then
      raise exception 'only a super admin can create a super_admin user';
    end if;
    return new;
  end if;

  -- UPDATE: identity columns are immutable for everyone authenticated.
  if new.tenant_id is distinct from old.tenant_id
     or new.auth_id is distinct from old.auth_id then
    raise exception 'tenant_id and auth_id are immutable';
  end if;

  if new.role is distinct from old.role then
    if new.role = 'super_admin' and not is_super_admin() then
      raise exception 'only a super admin can grant the super_admin role';
    end if;
    if old.role = 'super_admin' and caller_role <> 'super_admin' then
      raise exception 'only a super admin can change a super_admin user';
    end if;
  end if;

  if (new.status is distinct from old.status
      or new.permissions is distinct from old.permissions)
     and caller_role not in ('super_admin', 'admin') then
    raise exception 'status and permissions require an admin role';
  end if;

  return new;
end;
$$;

drop trigger if exists users_guard_privileged on users;
create trigger users_guard_privileged
  before insert or update on users
  for each row execute function guard_user_privileged_columns();

-- =====================================================================
-- 2. tenants — guard billing / privilege columns
-- =====================================================================
create or replace function guard_tenant_privileged_columns() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Non-platform inserts must look like a standard self-serve tenant.
    if not is_super_admin()
       and (coalesce(new.account_kind, 'owner') <> 'owner'
            or new.parent_tenant_id is not null
            or new.plan <> 'starter'
            or new.status <> 'trial'
            or coalesce(new.mrr_usd, 0) <> 0
            or new.vehicle_limit <> 10
            or new.user_limit <> 5) then
      raise exception 'tenant billing and status fields are platform-managed';
    end if;
    return new;
  end if;

  if not is_super_admin()
     and (new.plan is distinct from old.plan
          or new.status is distinct from old.status
          or new.account_kind is distinct from old.account_kind
          or new.parent_tenant_id is distinct from old.parent_tenant_id
          or new.mrr_usd is distinct from old.mrr_usd
          or new.vehicle_limit is distinct from old.vehicle_limit
          or new.user_limit is distinct from old.user_limit
          or new.trial_ends_at is distinct from old.trial_ends_at
          or new.domain_status is distinct from old.domain_status) then
    raise exception 'tenant billing and status fields are platform-managed';
  end if;

  return new;
end;
$$;

drop trigger if exists tenants_guard_privileged on tenants;
create trigger tenants_guard_privileged
  before insert or update on tenants
  for each row execute function guard_tenant_privileged_columns();

-- =====================================================================
-- 3. Public content tables — writes are super-admin only
-- =====================================================================
drop policy if exists vehicle_profiles_auth_write on vehicle_profiles;
create policy vehicle_profiles_sadmin_write on vehicle_profiles
  for all using (is_super_admin()) with check (is_super_admin());

drop policy if exists hero_slides_auth_write on hero_slides;
create policy hero_slides_sadmin_write on hero_slides
  for all using (is_super_admin()) with check (is_super_admin());

drop policy if exists partner_logos_auth_write on partner_logos;
create policy partner_logos_sadmin_write on partner_logos
  for all using (is_super_admin()) with check (is_super_admin());

-- =====================================================================
-- 4. device_commands — role-restricted insert
-- =====================================================================
drop policy if exists device_commands_insert on device_commands;
create policy device_commands_insert on device_commands
  for insert with check (
    tenant_id = auth_tenant_id()
    and auth_user_role() in ('super_admin', 'admin', 'manager', 'dispatcher')
  );
