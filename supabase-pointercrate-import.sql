-- Import a reviewed batch atomically. Existing placements shift using save_ranked_level.
create function public.import_pointercrate_levels(entries jsonb, start_rank integer, start_percent integer, start_points numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare item jsonb; n integer; i integer := 0; gid text; level_name text;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if jsonb_typeof(entries) is distinct from 'array' then raise exception 'Invalid import'; end if;
  n := jsonb_array_length(entries);
  if n not between 1 and 100 or start_rank is null or start_rank < 1 or start_rank+n-1 > 100
     or start_percent is null or start_percent not between 1 and 100 or start_percent-5*(n-1)<1 or start_points is null or start_points < 0 then
    raise exception 'Invalid import settings';
  end if;
  lock table public.levels in exclusive mode;
  for item in select value from jsonb_array_elements(entries) loop
    gid := coalesce(item->>'gd_id',''); level_name := btrim(coalesce(item->>'name',''));
    if gid !~ '^[0-9]+$' or char_length(level_name) not between 1 and 100 then
      raise exception 'Invalid level details';
    end if;
    if exists(select 1 from public.levels where gd_id=gid or lower(btrim(name))=lower(level_name)) then
      raise exception 'Level already exists: %', level_name;
    end if;
    perform public.save_ranked_level(null, jsonb_build_object(
      'rank',start_rank+i,'name',level_name,'creator',coalesce(item->>'creator',''),
      'verifier',coalesce(item->>'verifier',''),'gd_id',gid,'thumbnail',coalesce(item->>'thumbnail',''),
      'video_url',coalesce(item->>'video_url',''),'points',greatest(0,start_points-40*i),
      'list_percent',greatest(1,start_percent-5*i),'list_points',null));
    i := i+1;
  end loop;
end;
$$;
revoke all on function public.import_pointercrate_levels(jsonb,integer,integer,numeric) from public;
grant execute on function public.import_pointercrate_levels(jsonb,integer,integer,numeric) to authenticated;
