-- Only lance@mrlnh.com can ever have an account in this project.
-- Any other sign-up attempt is rejected inside the database.

create or replace function public.enforce_signup_allowlist() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if lower(coalesce(new.email, '')) <> 'lance@mrlnh.com' then
    raise exception 'Sign-ups are closed';
  end if;
  return new;
end $$;

drop trigger if exists signup_allowlist on auth.users;
create trigger signup_allowlist before insert on auth.users
  for each row execute function public.enforce_signup_allowlist();

revoke all on function public.enforce_signup_allowlist() from public, anon, authenticated;
