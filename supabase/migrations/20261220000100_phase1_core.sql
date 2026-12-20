-- Phase 1: profile, targets, food, body weight, daily habits.
-- Every table is private to its owner through Row Level Security.

create extension if not exists pgcrypto;

-- Helper: make a table owner-only.
create or replace function public.owner_only(tbl regclass) returns void
language plpgsql as $$
begin
  execute format('alter table %s enable row level security', tbl);
  execute format('drop policy if exists owner_all on %s', tbl);
  execute format(
    'create policy owner_all on %s for all to authenticated
       using (user_id = (select auth.uid()))
       with check (user_id = (select auth.uid()))', tbl);
end $$;

-- Profile: one row per user.
create table public.profiles (
  user_id        uuid primary key default auth.uid() references auth.users on delete cascade,
  display_name   text,
  sex            text check (sex in ('male','female')),
  birth_date     date,
  height_in      numeric(5,2),
  units          text not null default 'imperial' check (units in ('imperial','metric')),
  activity_level text not null default 'moderate'
                 check (activity_level in ('sedentary','light','moderate','active','very_active')),
  goal           text not null default 'lean_bulk' check (goal in ('lean_bulk','maintain','cut')),
  goal_rate_lb_per_week numeric(4,2) not null default 0.25,
  coaching_mode  text not null default 'collaborative' check (coaching_mode in ('coached','collaborative','manual')),
  checkin_day    smallint not null default 0 check (checkin_day between 0 and 6),
  years_lifting  numeric(4,1),
  injuries       text,
  diet_notes     text,
  water_target_oz   int not null default 100,
  caffeine_limit_mg int not null default 400,
  caffeine_cutoff   time not null default '14:00',
  onboarded_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
select public.owner_only('public.profiles');

-- Daily nutrition targets; the newest row whose start date has passed applies.
create table public.targets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  starts_on   date not null default current_date,
  calories    int not null,
  protein_g   int not null,
  carbs_g     int not null,
  fat_g       int not null,
  fiber_g     int not null default 30,
  source      text not null default 'estimate' check (source in ('estimate','checkin','manual')),
  note        text,
  created_at  timestamptz not null default now()
);
create index on public.targets (user_id, starts_on desc);
select public.owner_only('public.targets');

-- Foods: your own library (from barcode, label, AI or typed).
create table public.foods (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  name          text not null,
  brand         text,
  barcode       text,
  serving_desc  text not null default '1 serving',
  serving_g     numeric(7,2),
  calories      numeric(7,1) not null default 0,
  protein_g     numeric(6,1) not null default 0,
  carbs_g       numeric(6,1) not null default 0,
  fat_g         numeric(6,1) not null default 0,
  fiber_g       numeric(6,1) not null default 0,
  caffeine_mg   numeric(6,1) not null default 0,
  source        text not null default 'manual' check (source in ('manual','barcode','label','ai','import')),
  favorite      boolean not null default false,
  last_used_at  timestamptz,
  created_at    timestamptz not null default now()
);
create index on public.foods (user_id, last_used_at desc nulls last);
create unique index foods_user_barcode on public.foods (user_id, barcode) where barcode is not null;
select public.owner_only('public.foods');

-- Saved meals: a named set of foods logged in one tap.
create table public.saved_meals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  created_at  timestamptz not null default now()
);
select public.owner_only('public.saved_meals');

create table public.saved_meal_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  saved_meal_id uuid not null references public.saved_meals on delete cascade,
  food_id       uuid not null references public.foods on delete cascade,
  servings      numeric(6,2) not null default 1
);
select public.owner_only('public.saved_meal_items');

-- Food log: what you ate. Macros are copied in so later edits to a food
-- never rewrite history.
create table public.food_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  eaten_on    date not null default current_date,
  eaten_at    timestamptz not null default now(),
  meal        text not null default 'snack' check (meal in ('breakfast','lunch','dinner','snack')),
  food_id     uuid references public.foods on delete set null,
  name        text not null,
  servings    numeric(6,2) not null default 1,
  calories    numeric(7,1) not null default 0,
  protein_g   numeric(6,1) not null default 0,
  carbs_g     numeric(6,1) not null default 0,
  fat_g       numeric(6,1) not null default 0,
  fiber_g     numeric(6,1) not null default 0,
  caffeine_mg numeric(6,1) not null default 0,
  source      text not null default 'manual',
  created_at  timestamptz not null default now()
);
create index on public.food_logs (user_id, eaten_on);
select public.owner_only('public.food_logs');

-- Body weight: one weigh-in per day (latest wins).
create table public.weigh_ins (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  measured_on date not null default current_date,
  weight_lb   numeric(6,2) not null check (weight_lb between 50 and 600),
  body_fat_pct numeric(4,1),
  source      text not null default 'manual',
  created_at  timestamptz not null default now(),
  unique (user_id, measured_on)
);
select public.owner_only('public.weigh_ins');

create table public.measurements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  measured_on date not null default current_date,
  site        text not null check (site in ('waist','chest','hips','neck','arm_l','arm_r','thigh_l','thigh_r','calf')),
  inches      numeric(5,2) not null,
  created_at  timestamptz not null default now()
);
create index on public.measurements (user_id, measured_on);
select public.owner_only('public.measurements');

-- Water and caffeine logs.
create table public.water_logs (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users on delete cascade,
  logged_on date not null default current_date,
  logged_at timestamptz not null default now(),
  oz        numeric(5,1) not null check (oz > 0)
);
create index on public.water_logs (user_id, logged_on);
select public.owner_only('public.water_logs');

create table public.caffeine_logs (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users on delete cascade,
  logged_on date not null default current_date,
  logged_at timestamptz not null default now(),
  label     text not null default 'Coffee',
  mg        numeric(6,1) not null check (mg > 0)
);
create index on public.caffeine_logs (user_id, logged_on);
select public.owner_only('public.caffeine_logs');

-- Supplements: your list, and a daily check-off.
create table public.supplements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  dose        text,
  time_of_day text not null default 'any' check (time_of_day in ('morning','midday','evening','any')),
  active      boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
select public.owner_only('public.supplements');

create table public.supplement_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  supplement_id uuid not null references public.supplements on delete cascade,
  taken_on      date not null default current_date,
  taken_at      timestamptz not null default now(),
  unique (user_id, supplement_id, taken_on)
);
select public.owner_only('public.supplement_logs');

-- Keep profiles.updated_at current.
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- The helper is only for migrations.
revoke all on function public.owner_only(regclass) from public, anon, authenticated;
