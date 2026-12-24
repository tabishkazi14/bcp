alter table public.bia_workflow_history add column assessment_snapshot jsonb;
create or replace function public._transition(_id uuid, _to public.bia_status, _action text, _role text, _comment text) returns void
language plpgsql security definer set search_path = public as $$
declare _a bia_assessments; _name text;
begin
select * into _a from bia_assessments where id=_id;
select coalesce(nullif(full_name,''),email) into _name from profiles where id=auth.uid();
insert into bia_workflow_history(assessment_id,action,from_status,to_status,actor_id,actor_name,actor_role,comment,assessment_snapshot)
values(_id,_action,_a.status,_to,auth.uid(),coalesce(_name,''),_role,nullif(btrim(coalesce(_comment,'')),''),
case when _to='final_approved' or _a.status='final_approved' then to_jsonb(_a)||jsonb_build_object('status',_to) else null end);
update bia_assessments set status=_to where id=_id;
perform public._audit(_action,_a.bia_code,jsonb_build_object('status',_a.status),jsonb_strip_nulls(jsonb_build_object('status',_to,'comment',nullif(btrim(coalesce(_comment,'')),''))));
end $$;
revoke execute on function public._transition(uuid,public.bia_status,text,text,text) from public,anon,authenticated;
grant execute on function public._transition(uuid,public.bia_status,text,text,text) to service_role;
create function public._audit_bia_comment() returns trigger language plpgsql security definer set search_path=public as $$
begin
if new.action='Comment added' then perform public._audit('BIA comment added',(select bia_code from bia_assessments where id=new.assessment_id),null,jsonb_build_object('comment',new.comment)); end if;
return new;
end $$;
revoke execute on function public._audit_bia_comment() from public,anon,authenticated;
create trigger audit_bia_comment after insert on public.bia_workflow_history for each row execute function public._audit_bia_comment();