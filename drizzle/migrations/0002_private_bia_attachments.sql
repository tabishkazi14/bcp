create function public.can_attach_bia(_id uuid) returns boolean language sql stable security definer set search_path=public as $$
select exists (select 1 from bia_assessments a where a.id=_id and a.status in ('draft','returned_to_owner','returned_by_head','revision_required','rejected') and public.is_process_owner(auth.uid(),a.process_id) and public.has_permission(auth.uid(),'edit'))
$$;
create function public.can_read_bia_attachment(_path text) returns boolean language sql stable security definer set search_path=public as $$
select exists (select 1 from bia_assessments a where a.id::text=split_part(_path,'/',1) and a.process_id in (select public.visible_process_ids()))
$$;
create function public.can_write_bia_attachment(_path text) returns boolean language sql stable security definer set search_path=public as $$
select exists (select 1 from bia_assessments a where a.id::text=split_part(_path,'/',1) and public.can_attach_bia(a.id))
$$;
revoke execute on function public.can_attach_bia(uuid), public.can_read_bia_attachment(text), public.can_write_bia_attachment(text) from public,anon;
grant execute on function public.can_attach_bia(uuid), public.can_read_bia_attachment(text), public.can_write_bia_attachment(text) to authenticated,service_role;
create policy "Read scoped BIA attachments" on storage.objects for select to authenticated using (bucket_id='bia-attachments' and public.can_read_bia_attachment(name));
create policy "Owners add draft BIA attachments" on storage.objects for insert to authenticated with check (bucket_id='bia-attachments' and public.can_write_bia_attachment(name));
create function public.log_attachment_event(_id uuid,_name text,_action text) returns void language plpgsql security definer set search_path=public as $$
declare _a bia_assessments;
begin
select * into _a from bia_assessments where id=_id;
if not found or not public.can_read_bia_attachment(_id::text || '/file') then raise exception 'You cannot access this BIA.'; end if;
if _action='upload' then
 if not public.can_attach_bia(_id) then raise exception 'This BIA is locked for attachments.'; end if;
 perform public._audit('BIA attachment added',_a.bia_code,null,jsonb_build_object('filename',left(_name,200)));
elsif _action='download' then
 perform public._audit('BIA attachment downloaded',_a.bia_code,null,jsonb_build_object('filename',left(_name,200)));
else raise exception 'Unknown action.'; end if;
end $$;
revoke execute on function public.log_attachment_event(uuid,text,text) from public,anon;
grant execute on function public.log_attachment_event(uuid,text,text) to authenticated,service_role;