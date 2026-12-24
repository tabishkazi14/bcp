alter table public.bia_assessments add column review_due_date date;
create function public.set_bia_review_due_date(_id uuid,_date date) returns void language plpgsql security definer set search_path=public as $$
declare _a bia_assessments;
begin
select * into _a from bia_assessments where id=_id for update;
if not found or not public.is_process_owner(auth.uid(),_a.process_id) or not public.has_permission(auth.uid(),'edit') then raise exception 'Only the assigned Process Owner can set the review due date.'; end if;
if _a.status not in ('draft','returned_to_owner','returned_by_head','revision_required','rejected') then raise exception 'The review due date cannot change while submitted or approved.'; end if;
if _a.review_due_date is distinct from _date then
update bia_assessments set review_due_date=_date where id=_id;
perform public._audit('Review due date changed',_a.bia_code,jsonb_build_object('date',_a.review_due_date),jsonb_build_object('date',_date));
end if;
end $$;
create function public.my_review_reminders() returns jsonb language sql stable security invoker set search_path=public as $$
select coalesce(jsonb_agg(jsonb_build_object('id','overdue-'||a.id,'title','BIA review overdue','requiredAction','Complete your review; due '||a.review_due_date,'readAt',null,'createdAt',a.review_due_date::timestamptz,'assessmentId',a.id,'biaCode',a.bia_code,'status',a.status,'submittedBy',a.submitted_by_name,'processName',p.name,'department',d.name) order by a.review_due_date,a.id),'[]'::jsonb)
from bia_assessments a join processes p on p.id=a.process_id join departments d on d.id=p.department_id
where a.review_due_date<current_date and a.created_by is distinct from auth.uid() and a.submitted_by is distinct from auth.uid()
and ((a.status in ('submitted','resubmitted','under_review') and public.is_coordinator_for(auth.uid(),p.department_id) and public.has_permission(auth.uid(),'review')) or (a.status='pending_head_approval' and public.is_department_head(auth.uid(),p.department_id) and public.has_permission(auth.uid(),'final_approve')))
$$;
revoke execute on function public.set_bia_review_due_date(uuid,date),public.my_review_reminders() from public,anon;
grant execute on function public.set_bia_review_due_date(uuid,date),public.my_review_reminders() to authenticated,service_role;