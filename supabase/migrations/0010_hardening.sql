-- Fixes reported by the Supabase security advisor. Safe to run more than once.
-- Trigger functions must not be callable through the REST API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_price_change() from public, anon, authenticated;
-- Pin the search_path so these functions cannot be redirected to objects in another schema.
alter function public.set_updated_at() set search_path = public;
do $$
declare f regprocedure;
begin
  for f in select oid::regprocedure from pg_proc where proname = 'search_products' and pronamespace = 'public'::regnamespace loop
    execute format('alter function %s set search_path = public', f);
  end loop;
end $$;
