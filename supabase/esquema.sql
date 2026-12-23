-- Esquema completo de la base (pegar entero en Supabase > SQL Editor > Run, en un proyecto nuevo y vacío).
-- Nota: en proyectos nuevos Supabase no da permisos automáticos sobre tablas nuevas; los GRANT del final son necesarios.

create table public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null default '',
  email text,
  admin boolean not null default false,
  activo boolean not null default false,
  creado timestamptz not null default now(),
  areas text[] not null default '{}',  -- áreas de "Mis pendientes"
  insp text                             -- nombre de inspector, si inspecciona
);

create table public.exps (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

create table public.meta (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

create table public.exps_versiones (
  vid bigint generated always as identity primary key,
  exp_id text not null,
  data jsonb,
  operacion text not null,
  cambiado timestamptz not null default now(),
  cambiado_por uuid default auth.uid()
);
create index on public.exps_versiones (exp_id, cambiado desc);

create or replace function public.tocar() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;

create or replace function public.versionar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.exps_versiones (exp_id, data, operacion) values (old.id, old.data, tg_op);
  return null;
end $$;

create trigger exps_tocar before update on public.exps for each row execute function public.tocar();
create trigger meta_tocar before update on public.meta for each row execute function public.tocar();
create trigger exps_versionar after update or delete on public.exps for each row execute function public.versionar();

create or replace function public.habilitado() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select activo from public.perfiles where id = auth.uid()), false)
$$;
create or replace function public.es_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select admin and activo from public.perfiles where id = auth.uid()), false)
$$;
create or replace function public.hay_usuarios() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles)
$$;

-- Cada cuenta nueva queda deshabilitada salvo la primera (administradora).
create or replace function public.nuevo_usuario() returns trigger language plpgsql security definer set search_path = '' as $$
declare primero boolean;
begin
  select not exists (select 1 from public.perfiles) into primero;
  insert into public.perfiles (id, email, nombre, activo, admin)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email,'@',1)), primero, primero);
  return new;
end $$;
create trigger al_crear_usuario after insert on auth.users for each row execute function public.nuevo_usuario();

create or replace function public.proteger_admin() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.id = auth.uid() and (not new.admin or not new.activo) then
    raise exception 'No podés quitarte tu propio acceso de administrador';
  end if;
  return new;
end $$;
create trigger perfiles_proteger before update on public.perfiles for each row execute function public.proteger_admin();

alter table public.perfiles enable row level security;
alter table public.exps enable row level security;
alter table public.meta enable row level security;
alter table public.exps_versiones enable row level security;

create policy "ver perfiles" on public.perfiles for select to authenticated using (id = (select auth.uid()) or (select public.habilitado()));
create policy "admin edita perfiles" on public.perfiles for all to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
create policy "ver exps" on public.exps for select to authenticated using ((select public.habilitado()));
create policy "alta exps" on public.exps for insert to authenticated with check ((select public.habilitado()));
create policy "editar exps" on public.exps for update to authenticated using ((select public.habilitado())) with check ((select public.habilitado()));
create policy "admin borra exps" on public.exps for delete to authenticated using ((select public.es_admin()));
create policy "ver meta" on public.meta for select to authenticated using ((select public.habilitado()));
create policy "alta meta" on public.meta for insert to authenticated with check ((select public.habilitado()));
create policy "editar meta" on public.meta for update to authenticated using ((select public.habilitado())) with check ((select public.habilitado()));
create policy "admin ve versiones" on public.exps_versiones for select to authenticated using ((select public.es_admin()));

revoke execute on function public.es_admin() from anon;
revoke execute on function public.habilitado() from anon;
grant execute on function public.hay_usuarios() to anon, authenticated;
revoke execute on function public.nuevo_usuario() from anon, authenticated, public;
revoke execute on function public.versionar() from anon, authenticated, public;

alter publication supabase_realtime add table public.exps, public.meta;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 2097152, array['image/jpeg']); -- las fotos se comprimen en el navegador (JPEG, 1600 px)
create policy "ver fotos" on storage.objects for select to authenticated using (bucket_id = 'fotos' and (select public.habilitado()));
create policy "subir fotos" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and (select public.habilitado()));
create policy "borrar fotos" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and (select public.habilitado()));

revoke execute on function public.es_admin() from public, anon;
revoke execute on function public.habilitado() from public, anon;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.habilitado() to authenticated;

grant select, insert, update, delete on public.exps, public.meta, public.perfiles to authenticated;
grant select on public.exps_versiones to authenticated;
grant select, insert, update, delete on public.exps, public.meta, public.perfiles, public.exps_versiones to service_role;
grant usage on sequence public.exps_versiones_vid_seq to service_role;
