-- Import Pointercrate metadata with individually reviewed Global Demonlist percentages.
create function public.import_pointercrate_levels_from_catalog(entries jsonb, start_rank integer, start_points numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare item jsonb; n integer; i integer := 0; gid text; level_name text; pct integer;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if jsonb_typeof(entries) is distinct from 'array' then raise exception 'Invalid import'; end if;
  n := jsonb_array_length(entries);
  if n not between 1 and 100 or start_rank is null or start_rank < 1 or start_rank+n-1 > 100
     or start_points is null or start_points < 0 then raise exception 'Invalid import settings'; end if;
  lock table public.levels in exclusive mode;
  for item in select value from jsonb_array_elements(entries) loop
    gid := coalesce(item->>'gd_id',''); level_name := btrim(coalesce(item->>'name',''));
    pct := (item->>'list_percent')::integer;
    if gid !~ '^[0-9]+$' or char_length(level_name) not between 1 and 100
       or (pct is not null and pct not between 1 and 100) then raise exception 'Invalid level details'; end if;
    if exists(select 1 from public.levels where gd_id=gid or lower(btrim(name))=lower(level_name)) then
      raise exception 'Level already exists: %', level_name;
    end if;
    perform public.save_ranked_level(null, jsonb_build_object(
      'rank',start_rank+i,'name',level_name,'creator',coalesce(item->>'creator',''),
      'verifier',coalesce(item->>'verifier',''),'gd_id',gid,'thumbnail',coalesce(item->>'thumbnail',''),
      'video_url',coalesce(item->>'video_url',''),'points',greatest(0,start_points-40*i),
      'list_percent',pct,'list_points',null));
    i := i+1;
  end loop;
end;
$$;
revoke all on function public.import_pointercrate_levels_from_catalog(jsonb,integer,numeric) from public;
grant execute on function public.import_pointercrate_levels_from_catalog(jsonb,integer,numeric) to authenticated;
