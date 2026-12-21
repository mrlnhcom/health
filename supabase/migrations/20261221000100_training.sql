-- Phase 2: training program and workout log.
-- Exercises live in the app's own library (docs/js/lib/exercises.js) and are
-- referenced here by their id, so the library can grow without migrations.

-- A program: a set of training days plus block settings. The days are stored
-- as JSON ([{name, exercises:[{id, sets, rep_min, rep_max, rest_s}]}]) because
-- they are always read and written whole.
create table public.programs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  name           text not null,
  days           jsonb not null,
  session_minutes smallint not null default 60,
  equipment      text[] not null default '{}',
  block_weeks    smallint not null default 6,
  started_on     date not null default current_date,
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);
create index programs_user_active on public.programs (user_id, active);
select public.owner_only('public.programs');

-- A workout session, logged live in the app or imported.
create table public.workouts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  program_id     uuid references public.programs on delete set null,
  day_index      smallint,
  name           text not null,
  started_at     timestamptz not null,
  ended_at       timestamptz,
  notes          text,
  source         text not null default 'app' check (source in ('app','hevy')),
  created_at     timestamptz not null default now()
);
create index workouts_user_started on public.workouts (user_id, started_at desc);
select public.owner_only('public.workouts');

-- One row per set.
create table public.workout_sets (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  workout_id     uuid not null references public.workouts on delete cascade,
  exercise_id    text not null,
  exercise_name  text not null,
  exercise_order smallint not null default 0,
  set_index      smallint not null default 0,
  is_warmup      boolean not null default false,
  weight_lb      numeric(6,2),
  reps           smallint,
  rir            smallint check (rir between 0 and 10),
  load_includes_bodyweight boolean not null default false,
  weight_lb_logged numeric(6,2),
  correction     text,
  created_at     timestamptz not null default now()
);
create index workout_sets_workout on public.workout_sets (workout_id);
create index workout_sets_user_exercise on public.workout_sets (user_id, exercise_id);
select public.owner_only('public.workout_sets');
