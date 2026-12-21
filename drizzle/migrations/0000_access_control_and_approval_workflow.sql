-- ============ Types ============
create type public.app_role as enum ('process_owner','bcms_coordinator','department_head','system_admin');
create type public.app_permission as enum ('view','create','edit','submit','review','return','approve','final_approve','download','history');
create type public.bia_status as enum ('draft','submitted','under_review','returned_to_owner','resubmitted','bcms_approved','pending_head_approval','returned_by_head','final_approved','rejected','revision_required');

-- ============ Tables ============
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key,
  email text not null default '',
  full_name text not null default '',
  employee_id text,
  department_id uuid references public.departments(id) on delete set null,
  designation text,
  reporting_manager text,
  status text not null default 'inactive' check (status in ('active','inactive')),
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index profiles_employee_id_key on public.profiles (employee_id) where employee_id is not null;
create index profiles_department_id_idx on public.profiles (department_id);

create table public.user_roles (
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null,
  primary key (user_id, role)
);

create table public.processes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  department_id uuid not null references public.departments(id),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index processes_department_id_idx on public.processes (department_id);

create table public.process_owners (
  process_id uuid not null references public.processes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (process_id, user_id)
);
create index process_owners_user_id_idx on public.process_owners (user_id, process_id);

create table public.department_heads (
  department_id uuid not null references public.departments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (department_id, user_id)
);
create index department_heads_user_id_idx on public.department_heads (user_id, department_id);

-- A row with no department means organisation-wide scope.
create table public.coordinator_scopes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  department_id uuid references public.departments(id) on delete cascade
);
create unique index coordinator_scopes_key on public.coordinator_scopes (user_id, coalesce(department_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index coordinator_scopes_department_id_idx on public.coordinator_scopes (department_id);

create table public.role_permissions (
  role public.app_role not null,
  permission public.app_permission not null,
  allowed boolean not null default false,
  primary key (role, permission)
);

-- Same placeholder rule as classify() in src/lib/bia-data.ts; change both together.
create function public._classify(a int, b int, c int, d int, e int) returns text
language sql immutable set search_path = public as $$
  select case
    when a is null or b is null or c is null or d is null or e is null then null
    when greatest(a,b,c,d,e) >= 4 or ((a>=3)::int + (b>=3)::int + (c>=3)::int + (d>=3)::int + (e>=3)::int) >= 3 then 'Critical'
    when greatest(a,b,c,d,e) >= 3 then 'Vital'
    else 'Necessary' end
$$;

create table public.bia_assessments (
  id uuid primary key default gen_random_uuid(),
  bia_code text not null unique,
  process_id uuid not null references public.processes(id),
  fy text not null,
  status public.bia_status not null default 'draft',
  financial_impact smallint check (financial_impact between 1 and 4),
  reputational_impact smallint check (reputational_impact between 1 and 4),
  regulatory_impact smallint check (regulatory_impact between 1 and 4),
  operational_impact smallint check (operational_impact between 1 and 4),
  customer_impact smallint check (customer_impact between 1 and 4),
  criticality text generated always as (public._classify(financial_impact, reputational_impact, regulatory_impact, operational_impact, customer_impact)) stored,
  justification text not null default '',
  comments text not null default '',
  created_by uuid not null,
  created_by_name text not null default '',
  submitted_by uuid,
  submitted_by_name text,
  submitted_at timestamptz,
  bcms_reviewed_by uuid,
  bcms_reviewed_by_name text,
  bcms_reviewed_at timestamptz,
  final_approved_by uuid,
  final_approved_by_name text,
  final_approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (process_id, fy)
);
create index bia_assessments_status_idx on public.bia_assessments (status);

create table public.bia_workflow_history (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.bia_assessments(id),
  action text not null,
  from_status public.bia_status,
  to_status public.bia_status,
  actor_id uuid,
  actor_name text not null default '',
  actor_role text,
  comment text,
  created_at timestamptz not null default clock_timestamp()
);
create index bia_workflow_history_assessment_idx on public.bia_workflow_history (assessment_id, created_at);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_name text not null default '',
  employee_id text,
  action text not null,
  entity text,
  previous_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index audit_logs_created_at_idx on public.audit_logs (created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  assessment_id uuid references public.bia_assessments(id),
  title text not null,
  required_action text,
  read_at timestamptz,
  created_at timestamptz not null default clock_timestamp()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_assessment_idx on public.notifications (assessment_id);

-- ============ Grants: the app only reads tables; every change goes through a checked function ============
grant select on public.departments, public.profiles, public.user_roles, public.processes, public.process_owners,
  public.department_heads, public.coordinator_scopes, public.role_permissions, public.bia_assessments,
  public.bia_workflow_history, public.audit_logs, public.notifications to authenticated;
grant all on public.departments, public.profiles, public.user_roles, public.processes, public.process_owners,
  public.department_heads, public.coordinator_scopes, public.role_permissions, public.bia_assessments,
  public.bia_workflow_history, public.audit_logs, public.notifications to service_role;

-- ============ Access helpers ============
create function public.is_active_user(_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = _uid and status = 'active')
$$;

create function public.has_role(_uid uuid, _role public.app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles ur join profiles p on p.id = ur.user_id
                 where ur.user_id = _uid and ur.role = _role and p.status = 'active')
$$;

create function public.has_permission(_uid uuid, _perm public.app_permission) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles ur
                 join profiles p on p.id = ur.user_id and p.status = 'active'
                 join role_permissions rp on rp.role = ur.role and rp.permission = _perm and rp.allowed
                 where ur.user_id = _uid)
$$;

create function public.is_process_owner(_uid uuid, _process uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role(_uid, 'process_owner')
     and exists (select 1 from process_owners where user_id = _uid and process_id = _process)
$$;

create function public.is_department_head(_uid uuid, _dept uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role(_uid, 'department_head')
     and exists (select 1 from department_heads where user_id = _uid and department_id = _dept)
$$;

create function public.is_coordinator_for(_uid uuid, _dept uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role(_uid, 'bcms_coordinator')
     and exists (select 1 from coordinator_scopes where user_id = _uid and (department_id is null or department_id = _dept))
$$;

create function public.visible_process_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select p.id from processes p
  where public.has_permission(auth.uid(), 'view') and (
    public.has_role(auth.uid(), 'system_admin')
    or (public.has_role(auth.uid(), 'process_owner')
        and p.id in (select process_id from process_owners where user_id = auth.uid()))
    or (public.has_role(auth.uid(), 'department_head')
        and p.department_id in (select department_id from department_heads where user_id = auth.uid()))
    or (public.has_role(auth.uid(), 'bcms_coordinator')
        and exists (select 1 from coordinator_scopes cs where cs.user_id = auth.uid()
                    and (cs.department_id is null or cs.department_id = p.department_id))))
$$;

create function public.admin_exists() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where role = 'system_admin')
$$;

-- ============ Row level security ============
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.processes enable row level security;
alter table public.process_owners enable row level security;
alter table public.department_heads enable row level security;
alter table public.coordinator_scopes enable row level security;
alter table public.role_permissions enable row level security;
alter table public.bia_assessments enable row level security;
alter table public.bia_workflow_history enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;

create policy "Active users read departments" on public.departments for select to authenticated
  using ((select public.is_active_user((select auth.uid()))));
create policy "Own profile or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'system_admin')));
create policy "Own roles or admin" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'system_admin')));
create policy "Processes in scope" on public.processes for select to authenticated
  using (id in (select public.visible_process_ids()) or (select public.has_role((select auth.uid()), 'system_admin')));
create policy "Own mapping or admin" on public.process_owners for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'system_admin')));
create policy "Own mapping or admin" on public.department_heads for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'system_admin')));
create policy "Own scope or admin" on public.coordinator_scopes for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'system_admin')));
create policy "Admins read permissions" on public.role_permissions for select to authenticated
  using ((select public.has_role((select auth.uid()), 'system_admin')));
create policy "Assessments in scope" on public.bia_assessments for select to authenticated
  using (process_id in (select public.visible_process_ids()));
create policy "History of visible assessments" on public.bia_workflow_history for select to authenticated
  using (assessment_id in (select a.id from public.bia_assessments a));
create policy "Admins read audit trail" on public.audit_logs for select to authenticated
  using ((select public.has_role((select auth.uid()), 'system_admin')));
create policy "Own notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

-- ============ Immutability guards ============
create function public._block_change() returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'This record is read-only and cannot be changed or removed.';
end $$;
create trigger audit_logs_immutable before update or delete on public.audit_logs
  for each row execute function public._block_change();
create trigger history_immutable before update or delete on public.bia_workflow_history
  for each row execute function public._block_change();

create function public._guard_assessment() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception 'A submitted BIA cannot be deleted.';
    end if;
    return old;
  end if;
  if old.status = 'final_approved' then
    if new.status <> 'revision_required'
       or (new.financial_impact, new.reputational_impact, new.regulatory_impact, new.operational_impact,
           new.customer_impact, new.justification, new.comments, new.process_id, new.fy)
          is distinct from
          (old.financial_impact, old.reputational_impact, old.regulatory_impact, old.operational_impact,
           old.customer_impact, old.justification, old.comments, old.process_id, old.fy) then
      raise exception 'A final-approved BIA is locked. An authorised revision must be opened first.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger assessment_guard before update or delete on public.bia_assessments
  for each row execute function public._guard_assessment();

-- ============ Internal helpers (not callable from the app) ============
create function public._audit(_action text, _entity text, _prev jsonb, _new jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare _p profiles;
begin
  select * into _p from profiles where id = auth.uid();
  insert into audit_logs (actor_id, actor_name, employee_id, action, entity, previous_value, new_value)
  values (auth.uid(), coalesce(nullif(_p.full_name, ''), nullif(_p.email, ''), 'System'), _p.employee_id, _action, _entity, _prev, _new);
end $$;

create function public._notify_group(_assessment uuid, _audience text, _title text, _required text) returns void
language plpgsql security definer set search_path = public as $$
declare _proc uuid; _dept uuid;
begin
  select a.process_id, p.department_id into _proc, _dept
  from bia_assessments a join processes p on p.id = a.process_id where a.id = _assessment;
  insert into notifications (user_id, assessment_id, title, required_action)
  select distinct u.user_id, _assessment, _title, _required
  from (
    select po.user_id from process_owners po where _audience = 'owners' and po.process_id = _proc
    union
    select dh.user_id from department_heads dh where _audience = 'heads' and dh.department_id = _dept
    union
    select cs.user_id from coordinator_scopes cs where _audience = 'coordinators'
      and (cs.department_id is null or cs.department_id = _dept)
  ) u
  join profiles p on p.id = u.user_id and p.status = 'active'
  where u.user_id is distinct from auth.uid();
end $$;

create function public._transition(_id uuid, _to public.bia_status, _action text, _role text, _comment text) returns void
language plpgsql security definer set search_path = public as $$
declare _a bia_assessments; _name text;
begin
  select * into _a from bia_assessments where id = _id;
  select coalesce(nullif(full_name, ''), email) into _name from profiles where id = auth.uid();
  insert into bia_workflow_history (assessment_id, action, from_status, to_status, actor_id, actor_name, actor_role, comment)
  values (_id, _action, _a.status, _to, auth.uid(), coalesce(_name, ''), _role, nullif(btrim(coalesce(_comment, '')), ''));
  update bia_assessments set status = _to where id = _id;
  perform public._audit(_action, _a.bia_code,
    jsonb_build_object('status', _a.status),
    jsonb_strip_nulls(jsonb_build_object('status', _to, 'comment', nullif(btrim(coalesce(_comment, '')), ''))));
end $$;

create function public._user_snapshot(_uid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'full_name', p.full_name, 'email', p.email, 'employee_id', p.employee_id,
    'department', (select name from departments d where d.id = p.department_id),
    'designation', p.designation, 'reporting_manager', p.reporting_manager, 'status', p.status,
    'roles', coalesce((select jsonb_agg(role order by role) from user_roles where user_id = _uid), '[]'::jsonb),
    'processes', coalesce((select jsonb_agg(pr.code order by pr.code) from process_owners po join processes pr on pr.id = po.process_id where po.user_id = _uid), '[]'::jsonb),
    'head_of', coalesce((select jsonb_agg(d.name order by d.name) from department_heads dh join departments d on d.id = dh.department_id where dh.user_id = _uid), '[]'::jsonb),
    'coordinator_scope', coalesce((select jsonb_agg(coalesce(d.name, 'Organisation-wide') order by d.name) from coordinator_scopes cs left join departments d on d.id = cs.department_id where cs.user_id = _uid), '[]'::jsonb))
  from profiles p where p.id = _uid
$$;

-- ============ Signed-in user: own access, activity, notifications ============
create function public.my_access() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'profile', (select to_jsonb(p) from profiles p where p.id = auth.uid()),
    'active', public.is_active_user(auth.uid()),
    'roles', case when public.is_active_user(auth.uid())
      then coalesce((select jsonb_agg(role) from user_roles where user_id = auth.uid()), '[]'::jsonb) else '[]'::jsonb end,
    'permissions', coalesce((select jsonb_agg(perm) from unnest(enum_range(null::public.app_permission)) perm
      where public.has_permission(auth.uid(), perm)), '[]'::jsonb),
    'head_departments', coalesce((select jsonb_agg(d.name) from department_heads dh join departments d on d.id = dh.department_id
      where dh.user_id = auth.uid() and public.has_role(auth.uid(), 'department_head')), '[]'::jsonb),
    'coordinator_org_wide', public.has_role(auth.uid(), 'bcms_coordinator')
      and exists (select 1 from coordinator_scopes where user_id = auth.uid() and department_id is null),
    'coordinator_departments', coalesce((select jsonb_agg(d.name) from coordinator_scopes cs join departments d on d.id = cs.department_id
      where cs.user_id = auth.uid() and public.has_role(auth.uid(), 'bcms_coordinator')), '[]'::jsonb),
    'owned_process_ids', coalesce((select jsonb_agg(process_id) from process_owners
      where user_id = auth.uid() and public.has_role(auth.uid(), 'process_owner')), '[]'::jsonb))
$$;

create function public.log_event(_action text, _detail text default null) returns void
language plpgsql security definer set search_path = public as $$
declare _label text;
begin
  if auth.uid() is null or not exists (select 1 from profiles where id = auth.uid()) then return; end if;
  _label := case _action
    when 'login' then 'User login'
    when 'logout' then 'User logout'
    when 'session_timeout' then 'Session timed out'
    when 'report_download' then 'Report downloaded'
    when 'password_reset_requested' then 'Password reset requested'
    else null end;
  if _label is null then raise exception 'Unknown activity.'; end if;
  if _action = 'report_download' and not public.has_permission(auth.uid(), 'download') then
    raise exception 'You do not have permission to download reports.';
  end if;
  if _action = 'login' then update profiles set last_login_at = now() where id = auth.uid(); end if;
  perform public._audit(_label, null, null,
    case when _detail is null then null else jsonb_build_object('detail', left(_detail, 300)) end);
end $$;

create function public.mark_notifications_read(_ids uuid[] default null) returns void
language sql security definer set search_path = public as $$
  update notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (_ids is null or id = any(_ids))
$$;

-- ============ BIA workflow ============
create function public.save_assessment(_process_id uuid, _fy text, _financial int, _reputational int, _regulatory int,
  _operational int, _customer int, _justification text, _comments text) returns uuid
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _a bia_assessments; _p processes; _name text; _id uuid;
begin
  if not public.is_process_owner(_uid, _process_id) then
    raise exception 'Only the Process Owner assigned to this process can complete its BIA.';
  end if;
  if _fy !~ '^\d{4}-\d{2}$' then raise exception 'The financial year is not valid.'; end if;
  select * into _p from processes where id = _process_id;
  select coalesce(nullif(full_name, ''), email) into _name from profiles where id = _uid;
  select * into _a from bia_assessments where process_id = _process_id and fy = _fy for update;
  if not found then
    if not public.has_permission(_uid, 'create') then raise exception 'You do not have permission to create a BIA.'; end if;
    insert into bia_assessments (bia_code, process_id, fy, financial_impact, reputational_impact, regulatory_impact,
      operational_impact, customer_impact, justification, comments, created_by, created_by_name)
    values ('BIA-' || _fy || '-' || _p.code, _process_id, _fy, _financial, _reputational, _regulatory, _operational, _customer,
      coalesce(_justification, ''), coalesce(_comments, ''), _uid, coalesce(_name, ''))
    returning id into _id;
    insert into bia_workflow_history (assessment_id, action, to_status, actor_id, actor_name, actor_role)
    values (_id, 'BIA created', 'draft', _uid, coalesce(_name, ''), 'Process Owner');
    perform public._audit('BIA created', 'BIA-' || _fy || '-' || _p.code, null,
      jsonb_build_object('financial', _financial, 'reputational', _reputational, 'regulatory', _regulatory,
        'operational', _operational, 'customer', _customer));
    return _id;
  end if;
  if not public.has_permission(_uid, 'edit') then raise exception 'You do not have permission to edit a BIA.'; end if;
  if _a.status not in ('draft','returned_to_owner','returned_by_head','revision_required','rejected') then
    raise exception 'This BIA is under review or approved and cannot be changed.';
  end if;
  update bia_assessments set financial_impact = _financial, reputational_impact = _reputational,
    regulatory_impact = _regulatory, operational_impact = _operational, customer_impact = _customer,
    justification = coalesce(_justification, ''), comments = coalesce(_comments, '')
  where id = _a.id;
  perform public._audit('BIA modified', _a.bia_code,
    jsonb_build_object('financial', _a.financial_impact, 'reputational', _a.reputational_impact, 'regulatory', _a.regulatory_impact,
      'operational', _a.operational_impact, 'customer', _a.customer_impact, 'justification', _a.justification, 'comments', _a.comments),
    jsonb_build_object('financial', _financial, 'reputational', _reputational, 'regulatory', _regulatory,
      'operational', _operational, 'customer', _customer, 'justification', coalesce(_justification, ''), 'comments', coalesce(_comments, '')));
  return _a.id;
end $$;

create function public.submit_assessment(_id uuid, _comment text default null) returns void
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _a bia_assessments; _name text; _resubmit boolean;
begin
  select * into _a from bia_assessments where id = _id for update;
  if not found then raise exception 'BIA not found.'; end if;
  if not public.is_process_owner(_uid, _a.process_id) or not public.has_permission(_uid, 'submit') then
    raise exception 'Only the Process Owner assigned to this process can submit its BIA.';
  end if;
  if _a.status not in ('draft','returned_to_owner','returned_by_head','revision_required','rejected') then
    raise exception 'This BIA has already been submitted.';
  end if;
  if _a.criticality is null then raise exception 'Rate all five impact parameters before submitting.'; end if;
  if btrim(_a.justification) = '' then raise exception 'Add a supporting justification before submitting.'; end if;
  _resubmit := _a.status <> 'draft';
  select coalesce(nullif(full_name, ''), email) into _name from profiles where id = _uid;
  update bia_assessments set submitted_by = _uid, submitted_by_name = _name, submitted_at = now(),
    bcms_reviewed_by = null, bcms_reviewed_by_name = null, bcms_reviewed_at = null where id = _id;
  if _resubmit then
    perform public._transition(_id, 'resubmitted', 'BIA resubmitted', 'Process Owner', _comment);
    perform public._notify_group(_id, 'coordinators', 'BIA resubmitted by Process Owner', 'Review the revised assessment');
  else
    perform public._transition(_id, 'submitted', 'BIA submitted', 'Process Owner', _comment);
    perform public._notify_group(_id, 'coordinators', 'New BIA submitted for BCMS review', 'Review the assessment');
  end if;
end $$;

create function public.start_review(_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _a bia_assessments; _dept uuid;
begin
  select * into _a from bia_assessments where id = _id for update;
  if not found then raise exception 'BIA not found.'; end if;
  select department_id into _dept from processes where id = _a.process_id;
  if not public.is_coordinator_for(_uid, _dept) or not public.has_permission(_uid, 'review') then
    raise exception 'Only a BCMS Coordinator assigned to this department can review this BIA.';
  end if;
  if _uid in (_a.created_by, _a.submitted_by) then raise exception 'You cannot review a BIA you submitted yourself.'; end if;
  if _a.status not in ('submitted','resubmitted') then raise exception 'This BIA is not waiting for BCMS review.'; end if;
  perform public._transition(_id, 'under_review', 'BCMS review started', 'BCMS Coordinator', null);
end $$;

create function public.add_comment(_id uuid, _comment text) returns void
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _a bia_assessments; _dept uuid; _name text; _role text;
begin
  select * into _a from bia_assessments where id = _id;
  if not found then raise exception 'BIA not found.'; end if;
  if btrim(coalesce(_comment, '')) = '' then raise exception 'Write a comment first.'; end if;
  select department_id into _dept from processes where id = _a.process_id;
  _role := case
    when public.is_coordinator_for(_uid, _dept) and public.has_permission(_uid, 'review') then 'BCMS Coordinator'
    when public.is_department_head(_uid, _dept) then 'Department Head'
    when public.is_process_owner(_uid, _a.process_id) then 'Process Owner'
    else null end;
  if _role is null then raise exception 'You do not have access to comment on this BIA.'; end if;
  if _a.status = 'final_approved' then raise exception 'A final-approved BIA is locked.'; end if;
  select coalesce(nullif(full_name, ''), email) into _name from profiles where id = _uid;
  insert into bia_workflow_history (assessment_id, action, from_status, to_status, actor_id, actor_name, actor_role, comment)
  values (_id, 'Comment added', _a.status, _a.status, _uid, coalesce(_name, ''), _role, btrim(_comment));
end $$;

create function public.bcms_decide(_id uuid, _decision text, _comment text default null) returns void
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _a bia_assessments; _dept uuid; _name text;
begin
  select * into _a from bia_assessments where id = _id for update;
  if not found then raise exception 'BIA not found.'; end if;
  select department_id into _dept from processes where id = _a.process_id;
  if not public.is_coordinator_for(_uid, _dept) then
    raise exception 'Only a BCMS Coordinator assigned to this department can review this BIA.';
  end if;
  if _uid in (_a.created_by, _a.submitted_by) then raise exception 'You cannot review or approve a BIA you submitted yourself.'; end if;
  if _a.status not in ('submitted','resubmitted','under_review') then raise exception 'This BIA is not at the BCMS review stage.'; end if;
  select coalesce(nullif(full_name, ''), email) into _name from profiles where id = _uid;
  if _decision = 'approve' then
    if not public.has_permission(_uid, 'approve') then raise exception 'You do not have permission to approve a BIA.'; end if;
    update bia_assessments set bcms_reviewed_by = _uid, bcms_reviewed_by_name = _name, bcms_reviewed_at = now() where id = _id;
    perform public._transition(_id, 'bcms_approved', 'Approved by BCMS Coordinator', 'BCMS Coordinator', _comment);
    perform public._transition(_id, 'pending_head_approval', 'Forwarded to Department Head', 'BCMS Coordinator', null);
    perform public._notify_group(_id, 'heads', 'BIA pending Department Head approval', 'Give final approval or return it');
    perform public._notify_group(_id, 'owners', 'BIA approved by BCMS Coordinator', 'No action needed');
  elsif _decision = 'return' then
    if not public.has_permission(_uid, 'return') then raise exception 'You do not have permission to return a BIA.'; end if;
    if btrim(coalesce(_comment, '')) = '' then raise exception 'A comment is required when returning a BIA.'; end if;
    perform public._transition(_id, 'returned_to_owner', 'Returned to Process Owner', 'BCMS Coordinator', _comment);
    perform public._notify_group(_id, 'owners', 'BIA returned for correction', 'Correct and resubmit the assessment');
  else
    raise exception 'Unknown decision.';
  end if;
end $$;

create function public.head_decide(_id uuid, _decision text, _comment text default null) returns void
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _a bia_assessments; _dept uuid; _name text;
begin
  select * into _a from bia_assessments where id = _id for update;
  if not found then raise exception 'BIA not found.'; end if;
  select department_id into _dept from processes where id = _a.process_id;
  if not public.is_department_head(_uid, _dept) then
    raise exception 'Only the Department Head of this department can give the final decision.';
  end if;
  if _uid in (_a.created_by, _a.submitted_by) then raise exception 'You cannot approve a BIA you submitted yourself.'; end if;
  if _a.status <> 'pending_head_approval' or _a.bcms_reviewed_by is null then
    raise exception 'This BIA must be approved by the BCMS Coordinator before the final decision.';
  end if;
  select coalesce(nullif(full_name, ''), email) into _name from profiles where id = _uid;
  if _decision = 'approve' then
    if not public.has_permission(_uid, 'final_approve') then raise exception 'You do not have permission to give final approval.'; end if;
    update bia_assessments set final_approved_by = _uid, final_approved_by_name = _name, final_approved_at = now() where id = _id;
    perform public._transition(_id, 'final_approved', 'Final approved by Department Head', 'Department Head', _comment);
    perform public._notify_group(_id, 'owners', 'BIA final approved', 'No action needed');
    perform public._notify_group(_id, 'coordinators', 'BIA final approved by Department Head', 'No action needed');
  elsif _decision in ('return','reject') then
    if _decision = 'return' and not public.has_permission(_uid, 'return') then raise exception 'You do not have permission to return a BIA.'; end if;
    if _decision = 'reject' and not public.has_permission(_uid, 'final_approve') then raise exception 'You do not have permission to reject a BIA.'; end if;
    if btrim(coalesce(_comment, '')) = '' then raise exception 'A comment is required when returning or rejecting a BIA.'; end if;
    if _decision = 'return' then
      perform public._transition(_id, 'returned_by_head', 'Returned by Department Head', 'Department Head', _comment);
      perform public._notify_group(_id, 'owners', 'BIA returned by Department Head', 'Correct and resubmit the assessment');
      perform public._notify_group(_id, 'coordinators', 'BIA returned by Department Head', 'Await resubmission');
    else
      perform public._transition(_id, 'rejected', 'Rejected by Department Head', 'Department Head', _comment);
      perform public._notify_group(_id, 'owners', 'BIA rejected by Department Head', 'Revise and resubmit the assessment');
      perform public._notify_group(_id, 'coordinators', 'BIA rejected by Department Head', 'Await resubmission');
    end if;
  else
    raise exception 'Unknown decision.';
  end if;
end $$;

create function public.request_revision(_id uuid, _comment text) returns void
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _a bia_assessments; _dept uuid; _role text;
begin
  select * into _a from bia_assessments where id = _id for update;
  if not found then raise exception 'BIA not found.'; end if;
  select department_id into _dept from processes where id = _a.process_id;
  _role := case
    when public.has_role(_uid, 'system_admin') then 'System Administrator'
    when public.is_coordinator_for(_uid, _dept) and public.has_permission(_uid, 'approve') then 'BCMS Coordinator'
    else null end;
  if _role is null then raise exception 'Only a BCMS Coordinator or System Administrator can open a revision.'; end if;
  if _a.status <> 'final_approved' then raise exception 'Only a final-approved BIA can be reopened for revision.'; end if;
  if btrim(coalesce(_comment, '')) = '' then raise exception 'A reason is required to open a revision.'; end if;
  perform public._transition(_id, 'revision_required', 'Revision opened', _role, _comment);
  perform public._notify_group(_id, 'owners', 'BIA revision required', 'Revise and resubmit the assessment');
end $$;

-- ============ Admin console ============
create function public.admin_save_user(_user_id uuid, _full_name text, _employee_id text, _department_id uuid, _designation text,
  _reporting_manager text, _status text, _roles public.app_role[], _process_ids uuid[], _head_department_ids uuid[],
  _coord_org_wide boolean, _coord_department_ids uuid[], _is_new boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _prev jsonb; _new jsonb; _entity text;
begin
  if not public.has_role(_uid, 'system_admin') then raise exception 'Only a System Administrator can manage users.'; end if;
  if not exists (select 1 from profiles where id = _user_id) then raise exception 'User not found.'; end if;
  if _status not in ('active','inactive') then raise exception 'Unknown account status.'; end if;
  if btrim(coalesce(_full_name, '')) = '' then raise exception 'Full name is required.'; end if;
  if _user_id = _uid and (_status <> 'active' or not ('system_admin' = any(coalesce(_roles, '{}')))) then
    raise exception 'You cannot remove your own administrator access.';
  end if;
  if nullif(btrim(coalesce(_employee_id, '')), '') is not null
     and exists (select 1 from profiles where employee_id = btrim(_employee_id) and id <> _user_id) then
    raise exception 'That Employee ID is already in use.';
  end if;
  _prev := public._user_snapshot(_user_id);
  update profiles set full_name = btrim(_full_name), employee_id = nullif(btrim(coalesce(_employee_id, '')), ''),
    department_id = _department_id, designation = nullif(btrim(coalesce(_designation, '')), ''),
    reporting_manager = nullif(btrim(coalesce(_reporting_manager, '')), ''), status = _status
  where id = _user_id;
  delete from user_roles where user_id = _user_id;
  insert into user_roles (user_id, role) select distinct _user_id, r from unnest(coalesce(_roles, '{}')) r;
  delete from process_owners where user_id = _user_id;
  if 'process_owner' = any(coalesce(_roles, '{}')) then
    insert into process_owners (process_id, user_id) select distinct p, _user_id from unnest(coalesce(_process_ids, '{}')) p;
  end if;
  delete from department_heads where user_id = _user_id;
  if 'department_head' = any(coalesce(_roles, '{}')) then
    insert into department_heads (department_id, user_id) select distinct d, _user_id from unnest(coalesce(_head_department_ids, '{}')) d;
  end if;
  delete from coordinator_scopes where user_id = _user_id;
  if 'bcms_coordinator' = any(coalesce(_roles, '{}')) then
    if coalesce(_coord_org_wide, false) then
      insert into coordinator_scopes (user_id, department_id) values (_user_id, null);
    else
      insert into coordinator_scopes (user_id, department_id) select distinct _user_id, d from unnest(coalesce(_coord_department_ids, '{}')) d;
    end if;
  end if;
  _new := public._user_snapshot(_user_id);
  _entity := coalesce(_new->>'employee_id', _new->>'email');
  if _is_new then
    perform public._audit('User created', _entity, null, _new);
  else
    if _prev->>'status' is distinct from _new->>'status' then
      perform public._audit(case when _status = 'active' then 'User activated' else 'User deactivated' end, _entity,
        jsonb_build_object('status', _prev->>'status'), jsonb_build_object('status', _new->>'status'));
    end if;
    if (_prev - 'status') is distinct from (_new - 'status') then
      perform public._audit(case when _prev->'roles' is distinct from _new->'roles' then 'Role changed' else 'User profile updated' end,
        _entity, _prev - 'status', _new - 'status');
    end if;
  end if;
end $$;

create function public.admin_save_department(_id uuid, _name text, _active boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare _old departments; _new_id uuid;
begin
  if not public.has_role(auth.uid(), 'system_admin') then raise exception 'Only a System Administrator can manage departments.'; end if;
  if btrim(coalesce(_name, '')) = '' then raise exception 'Department name is required.'; end if;
  if exists (select 1 from departments where lower(name) = lower(btrim(_name)) and id is distinct from _id) then
    raise exception 'A department with that name already exists.';
  end if;
  if _id is null then
    insert into departments (name, active) values (btrim(_name), coalesce(_active, true)) returning id into _new_id;
    perform public._audit('Department created', btrim(_name), null, jsonb_build_object('name', btrim(_name), 'active', coalesce(_active, true)));
    return _new_id;
  end if;
  select * into _old from departments where id = _id;
  if not found then raise exception 'Department not found.'; end if;
  update departments set name = btrim(_name), active = coalesce(_active, true) where id = _id;
  perform public._audit('Department updated', btrim(_name), jsonb_build_object('name', _old.name, 'active', _old.active),
    jsonb_build_object('name', btrim(_name), 'active', coalesce(_active, true)));
  return _id;
end $$;

create function public.admin_save_process(_id uuid, _code text, _name text, _department_id uuid, _active boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare _old processes; _new_id uuid; _dept text;
begin
  if not public.has_role(auth.uid(), 'system_admin') then raise exception 'Only a System Administrator can manage business processes.'; end if;
  if btrim(coalesce(_code, '')) = '' or btrim(coalesce(_name, '')) = '' then raise exception 'Process ID and name are required.'; end if;
  select name into _dept from departments where id = _department_id;
  if _dept is null then raise exception 'Choose a department for the process.'; end if;
  if exists (select 1 from processes where lower(code) = lower(btrim(_code)) and id is distinct from _id) then
    raise exception 'That Process ID is already in use.';
  end if;
  if _id is null then
    insert into processes (code, name, department_id, active) values (btrim(_code), btrim(_name), _department_id, coalesce(_active, true))
    returning id into _new_id;
    perform public._audit('Process created', btrim(_code), null,
      jsonb_build_object('name', btrim(_name), 'department', _dept, 'active', coalesce(_active, true)));
    return _new_id;
  end if;
  select * into _old from processes where id = _id;
  if not found then raise exception 'Process not found.'; end if;
  if _old.code <> btrim(_code) and exists (select 1 from bia_assessments where process_id = _id) then
    raise exception 'The Process ID cannot change once a BIA exists for it.';
  end if;
  update processes set code = btrim(_code), name = btrim(_name), department_id = _department_id, active = coalesce(_active, true) where id = _id;
  perform public._audit('Process updated', btrim(_code),
    jsonb_build_object('name', _old.name, 'department', (select name from departments where id = _old.department_id), 'active', _old.active),
    jsonb_build_object('name', btrim(_name), 'department', _dept, 'active', coalesce(_active, true)));
  return _id;
end $$;

create function public.admin_set_permission(_role public.app_role, _permission public.app_permission, _allowed boolean) returns void
language plpgsql security definer set search_path = public as $$
declare _old boolean;
begin
  if not public.has_role(auth.uid(), 'system_admin') then raise exception 'Only a System Administrator can change permissions.'; end if;
  select allowed into _old from role_permissions where role = _role and permission = _permission;
  insert into role_permissions (role, permission, allowed) values (_role, _permission, _allowed)
  on conflict (role, permission) do update set allowed = excluded.allowed;
  if _old is distinct from _allowed then
    perform public._audit('Permission changed', _role::text || ' / ' || _permission::text,
      jsonb_build_object('allowed', coalesce(_old, false)), jsonb_build_object('allowed', _allowed));
  end if;
end $$;

-- ============ New sign-in accounts start with no access ============
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ Function access ============
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
revoke execute on function public._audit(text, text, jsonb, jsonb) from authenticated;
revoke execute on function public._notify_group(uuid, text, text, text) from authenticated;
revoke execute on function public._transition(uuid, public.bia_status, text, text, text) from authenticated;
revoke execute on function public._user_snapshot(uuid) from authenticated;
grant execute on function public.admin_exists() to anon;

-- ============ Default permission matrix ============
insert into public.role_permissions (role, permission, allowed)
select r, p,
  (r = 'process_owner' and p in ('view','create','edit','submit'))
  or (r = 'bcms_coordinator' and p in ('view','review','return','approve','download','history'))
  or (r = 'department_head' and p in ('view','return','final_approve','download','history'))
  or (r = 'system_admin' and p in ('view','download','history'))
from unnest(enum_range(null::public.app_role)) r cross join unnest(enum_range(null::public.app_permission)) p;

-- ============ Departments and processes from the current register ============
insert into public.departments (name) values
  ('Finance'),
  ('Information Technology'),
  ('Operations'),
  ('Human Resources'),
  ('Customer Service'),
  ('Compliance & Legal'),
  ('Procurement'),
  ('Sales & Marketing');
insert into public.processes (code, name, department_id) values
  ('FIN-001', 'Payment Processing & Settlements', (select id from public.departments where name = 'Finance')),
  ('FIN-002', 'Payroll & Benefits Disbursement', (select id from public.departments where name = 'Finance')),
  ('FIN-003', 'Accounts Payable', (select id from public.departments where name = 'Finance')),
  ('FIN-004', 'Accounts Receivable & Collections', (select id from public.departments where name = 'Finance')),
  ('FIN-005', 'Financial Reporting & Close', (select id from public.departments where name = 'Finance')),
  ('FIN-006', 'Budgeting & Forecasting', (select id from public.departments where name = 'Finance')),
  ('FIN-007', 'Tax Filing & Compliance', (select id from public.departments where name = 'Finance')),
  ('FIN-008', 'Fixed Asset Accounting', (select id from public.departments where name = 'Finance')),
  ('IT-001', 'Core Application Hosting', (select id from public.departments where name = 'Information Technology')),
  ('IT-002', 'Network & Connectivity Services', (select id from public.departments where name = 'Information Technology')),
  ('IT-003', 'Cyber Security Monitoring', (select id from public.departments where name = 'Information Technology')),
  ('IT-004', 'Data Backup & Recovery', (select id from public.departments where name = 'Information Technology')),
  ('IT-005', 'Service Desk', (select id from public.departments where name = 'Information Technology')),
  ('IT-006', 'End-User Device Management', (select id from public.departments where name = 'Information Technology')),
  ('IT-007', 'Identity & Access Management', (select id from public.departments where name = 'Information Technology')),
  ('IT-008', 'Cloud Platform Operations', (select id from public.departments where name = 'Information Technology')),
  ('OPS-001', 'Order Fulfilment', (select id from public.departments where name = 'Operations')),
  ('OPS-002', 'Supply Chain & Logistics', (select id from public.departments where name = 'Operations')),
  ('OPS-003', 'Inventory Management', (select id from public.departments where name = 'Operations')),
  ('OPS-004', 'Quality Assurance', (select id from public.departments where name = 'Operations')),
  ('OPS-005', 'Facilities Management', (select id from public.departments where name = 'Operations')),
  ('OPS-006', 'Vendor Onboarding', (select id from public.departments where name = 'Operations')),
  ('OPS-007', 'Production Planning', (select id from public.departments where name = 'Operations')),
  ('OPS-008', 'Business Travel Desk', (select id from public.departments where name = 'Operations')),
  ('OPS-009', 'Third-Party Warehouse Operations', (select id from public.departments where name = 'Operations')),
  ('HR-001', 'Recruitment & Onboarding', (select id from public.departments where name = 'Human Resources')),
  ('HR-002', 'Employee Records Management', (select id from public.departments where name = 'Human Resources')),
  ('HR-003', 'Learning & Development', (select id from public.departments where name = 'Human Resources')),
  ('HR-004', 'Employee Relations', (select id from public.departments where name = 'Human Resources')),
  ('HR-005', 'Workforce Health & Safety', (select id from public.departments where name = 'Human Resources')),
  ('HR-006', 'Performance Management', (select id from public.departments where name = 'Human Resources')),
  ('HR-007', 'Contract Staffing Administration', (select id from public.departments where name = 'Human Resources')),
  ('CS-001', 'Contact Centre Operations', (select id from public.departments where name = 'Customer Service')),
  ('CS-002', 'Complaints Handling', (select id from public.departments where name = 'Customer Service')),
  ('CS-003', 'Customer Onboarding', (select id from public.departments where name = 'Customer Service')),
  ('CS-004', 'Digital Self-Service Channels', (select id from public.departments where name = 'Customer Service')),
  ('CS-005', 'Customer Feedback & Surveys', (select id from public.departments where name = 'Customer Service')),
  ('CS-006', 'Returns & Refunds', (select id from public.departments where name = 'Customer Service')),
  ('CS-007', 'Loyalty Programme Support', (select id from public.departments where name = 'Customer Service')),
  ('CL-001', 'Regulatory Reporting', (select id from public.departments where name = 'Compliance & Legal')),
  ('CL-002', 'Contract Management', (select id from public.departments where name = 'Compliance & Legal')),
  ('CL-003', 'Data Privacy Management', (select id from public.departments where name = 'Compliance & Legal')),
  ('CL-004', 'Internal Audit Coordination', (select id from public.departments where name = 'Compliance & Legal')),
  ('CL-005', 'Policy Management', (select id from public.departments where name = 'Compliance & Legal')),
  ('CL-006', 'Litigation Support', (select id from public.departments where name = 'Compliance & Legal')),
  ('CL-007', 'Sanctions & Third-Party Screening', (select id from public.departments where name = 'Compliance & Legal')),
  ('CL-008', 'Whistleblower Case Handling', (select id from public.departments where name = 'Compliance & Legal')),
  ('PR-001', 'Strategic Sourcing', (select id from public.departments where name = 'Procurement')),
  ('PR-002', 'Purchase Order Processing', (select id from public.departments where name = 'Procurement')),
  ('PR-003', 'Supplier Risk Management', (select id from public.departments where name = 'Procurement')),
  ('PR-004', 'Contract Renewals', (select id from public.departments where name = 'Procurement')),
  ('PR-005', 'Supplier Payments Coordination', (select id from public.departments where name = 'Procurement')),
  ('PR-006', 'Catalogue Management', (select id from public.departments where name = 'Procurement')),
  ('SM-001', 'Sales Order Management', (select id from public.departments where name = 'Sales & Marketing')),
  ('SM-002', 'Pricing & Quotations', (select id from public.departments where name = 'Sales & Marketing')),
  ('SM-003', 'Key Account Management', (select id from public.departments where name = 'Sales & Marketing')),
  ('SM-004', 'Campaign Management', (select id from public.departments where name = 'Sales & Marketing')),
  ('SM-005', 'Website & E-commerce Operations', (select id from public.departments where name = 'Sales & Marketing')),
  ('SM-006', 'Market Research', (select id from public.departments where name = 'Sales & Marketing')),
  ('SM-007', 'Partner Channel Management', (select id from public.departments where name = 'Sales & Marketing')),
  ('SM-008', 'Social Media Response Desk', (select id from public.departments where name = 'Sales & Marketing'));
