-- 0038_fix_tenants_recursion.sql
-- Fix infinite recursion in tenants_share_targets_select policy.
-- The policy's EXISTS subquery referenced tenants table, causing recursion.

-- Drop the problematic policy
drop policy if exists tenants_share_targets_select on tenants;

-- Recreate without recursive reference using a security definer function
create or replace function can_view_tenant_as_share_target(p_tenant_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select
    p_tenant_id <> auth_tenant_id()
    and can_share_devices()
    and (
      auth_user_role() = 'super_admin'
      or (
        auth_user_role() in ('admin', 'manager')
        and not exists (
          select 1 from tenants me
          where me.id = auth_tenant_id() and me.account_kind = 'reseller'
        )
      )
      or exists (
        select 1 from tenants me
        where me.id = auth_tenant_id()
          and me.account_kind = 'reseller'
          and p_tenant_id = (
            select parent_tenant_id from tenants where id = auth_tenant_id()
          )
      )
    )
$$;

-- Recreate policy using the function
create policy tenants_share_targets_select on tenants
  for select using (can_view_tenant_as_share_target(id));
