-- Enable BOTH functions in Supabase Authentication > Hooks after applying this file.
-- These are independent of the application's profile tables and previous migrations.

create or replace function public.school_email_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if coalesce(lower(trim(event #>> '{user,email}')), '') !~ '^[^[:space:]@]+@aup[.]edu[.]ph$' then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Only AUP school accounts (@aup.edu.ph) can access Sci-Q. Please use your school email.'
    ));
  end if;
  return '{}'::jsonb;
end;
$$;

-- Also deny sign-in and token refresh for existing non-school accounts.
create or replace function public.school_email_access_token(event jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if coalesce(lower(trim(event #>> '{claims,email}')), '') !~ '^[^[:space:]@]+@aup[.]edu[.]ph$' then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Only AUP school accounts (@aup.edu.ph) can access Sci-Q. Please use your school email.'
    ));
  end if;
  return jsonb_build_object('claims', event -> 'claims');
end;
$$;

revoke execute on function public.school_email_before_user_created(jsonb) from public, anon, authenticated;
revoke execute on function public.school_email_access_token(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.school_email_before_user_created(jsonb) to supabase_auth_admin;
grant execute on function public.school_email_access_token(jsonb) to supabase_auth_admin;
