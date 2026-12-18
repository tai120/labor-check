-- ============================================================
-- 卫生检查登记系统 · 数据库初始化脚本
-- 用法：Supabase 控制台 → SQL Editor → 粘贴本文件全部内容 → Run
-- 换环境重建：同样执行一次即可（语句全部可重复执行）
-- ============================================================

-- ---------- 1. 基础表 ----------

-- 班级表
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  grade text,
  head_teacher text,   -- 班主任
  monitor text,        -- 劳动委员
  created_at timestamptz not null default now()
);

-- 老师表（一个老师可负责多个教室）
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  phone text,
  class_id uuid references public.classes(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 教室表（一个班级可负责多个教室）
create table if not exists public.classrooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,   -- 如 A302
  name text not null,          -- 如 A302教室
  building text not null,      -- 如 教学楼 / 实验楼
  floor text,
  class_id uuid references public.classes(id) on delete set null,
  teacher_id uuid references public.teachers(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_classrooms_building on public.classrooms(building);

-- 检查员账号表（id 关联 Supabase 登录账号）
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  email text,
  role text not null default 'inspector' check (role in ('admin', 'inspector')),
  building text,   -- 检查员负责的楼栋；管理员为 null（全校）
  created_at timestamptz not null default now()
);

-- 检查记录表
-- 整改状态只存两种："逾期未改"由 deadline 自动算出，到期不用人工改
create table if not exists public.inspections (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  date date not null,                       -- 检查日期（补登可填历史日期）
  result text not null check (result in ('优秀', '合格', '不合格')),
  photos jsonb not null default '[]',       -- 照片 URL 数组（1-3 张，复查可追加）
  items jsonb not null default '[]',        -- 扣分项数组
  note text,                                -- 问题描述（不合格必填）
  deadline date,                            -- 整改期限（不合格必填）
  status text check (status in ('待整改', '已整改')),   -- 优秀/合格为 null
  inspector_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint one_inspection_per_day unique (classroom_id, date)   -- 同一教室同一天只允许一条
);
create index if not exists idx_inspections_date on public.inspections(date);
create index if not exists idx_inspections_classroom on public.inspections(classroom_id);
create index if not exists idx_inspections_status on public.inspections(status);

-- 非检查日表（节假日等，周末自动不算）
create table if not exists public.holidays (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  note text,
  created_at timestamptz not null default now()
);

-- ---------- 2. 权限（Row Level Security） ----------

-- 新用户注册时自动创建 profile；第一个注册的账号自动成为管理员
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  is_first boolean;
begin
  select count(*) = 0 into is_first from public.profiles;
  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    case when is_first then 'admin' else 'inspector' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 判断当前登录人是否是管理员
create or replace function public.is_admin()
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
$$;

-- 判断当前登录人是否有权访问某间教室（管理员全校；检查员只限自己楼栋）
create or replace function public.can_access_classroom(cid uuid)
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.classrooms c on c.id = cid
    where p.id = auth.uid()
      and (p.role = 'admin' or p.building = c.building)
  )
$$;

alter table public.classes enable row level security;
alter table public.teachers enable row level security;
alter table public.classrooms enable row level security;
alter table public.profiles enable row level security;
alter table public.inspections enable row level security;
alter table public.holidays enable row level security;

-- 班级：登录即可读，管理员可增删改
create policy "classes_read" on public.classes
  for select using (auth.role() = 'authenticated');
create policy "classes_admin_insert" on public.classes
  for insert with check (public.is_admin());
create policy "classes_admin_update" on public.classes
  for update using (public.is_admin()) with check (public.is_admin());
create policy "classes_admin_delete" on public.classes
  for delete using (public.is_admin());

-- 老师：同上
create policy "teachers_read" on public.teachers
  for select using (auth.role() = 'authenticated');
create policy "teachers_admin_insert" on public.teachers
  for insert with check (public.is_admin());
create policy "teachers_admin_update" on public.teachers
  for update using (public.is_admin()) with check (public.is_admin());
create policy "teachers_admin_delete" on public.teachers
  for delete using (public.is_admin());

-- 教室：登录即可读，管理员可增删改
create policy "classrooms_read" on public.classrooms
  for select using (auth.role() = 'authenticated');
create policy "classrooms_admin_insert" on public.classrooms
  for insert with check (public.is_admin());
create policy "classrooms_admin_update" on public.classrooms
  for update using (public.is_admin()) with check (public.is_admin());
create policy "classrooms_admin_delete" on public.classrooms
  for delete using (public.is_admin());

-- 检查员账号：登录即可读（下拉选择需要），管理员可改
create policy "profiles_read" on public.profiles
  for select using (auth.role() = 'authenticated');
create policy "profiles_admin_update" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());

-- 检查记录：核心权限——管理员全校，检查员只能看/录/改/删自己楼栋教室的记录
create policy "inspections_read" on public.inspections
  for select using (public.can_access_classroom(classroom_id));
create policy "inspections_insert" on public.inspections
  for insert with check (public.can_access_classroom(classroom_id));
create policy "inspections_update" on public.inspections
  for update using (public.can_access_classroom(classroom_id))
  with check (public.can_access_classroom(classroom_id));
create policy "inspections_delete" on public.inspections
  for delete using (public.can_access_classroom(classroom_id));

-- 非检查日：登录即可读，管理员可增删
create policy "holidays_read" on public.holidays
  for select using (auth.role() = 'authenticated');
create policy "holidays_admin_insert" on public.holidays
  for insert with check (public.is_admin());
create policy "holidays_admin_delete" on public.holidays
  for delete using (public.is_admin());

-- 显式授权（保险起见，RLS 之外的表级权限）
grant select on public.classes, public.teachers, public.classrooms, public.profiles, public.holidays to authenticated;
grant insert, update, delete on public.classes, public.teachers, public.classrooms, public.holidays to authenticated;
grant select, insert, update, delete on public.inspections to authenticated;
grant update on public.profiles to authenticated;

-- ---------- 3. 照片存储桶 ----------

-- 公开读（Excel 里的照片链接不需要登录也能打开）
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

create policy "photos_public_read" on storage.objects
  for select using (bucket_id = 'photos');
create policy "photos_auth_insert" on storage.objects
  for insert with check (bucket_id = 'photos' and auth.role() = 'authenticated');
create policy "photos_auth_update" on storage.objects
  for update using (bucket_id = 'photos' and auth.role() = 'authenticated');
create policy "photos_auth_delete" on storage.objects
  for delete using (bucket_id = 'photos' and auth.role() = 'authenticated');

-- ---------- 4. 初始数据（示例，可在设置页修改） ----------

insert into public.classes (name, grade, head_teacher, monitor) values
  ('高一(1)班', '高一', '王老师', '张同学'),
  ('高一(2)班', '高一', '李老师', '刘同学'),
  ('高二(3)班', '高二', '陈老师', '杨同学')
on conflict (name) do nothing;

insert into public.teachers (name, phone, class_id) values
  ('王老师', '13800000001', (select id from public.classes where name = '高一(1)班')),
  ('李老师', '13800000002', (select id from public.classes where name = '高一(2)班')),
  ('陈老师', '13800000003', (select id from public.classes where name = '高二(3)班'))
on conflict (name) do nothing;

insert into public.classrooms (code, name, building, floor, class_id, teacher_id) values
  ('A301', '教学楼A301教室', '教学楼', '3', (select id from public.classes where name = '高一(1)班'), (select id from public.teachers where name = '王老师')),
  ('A302', '教学楼A302教室', '教学楼', '3', (select id from public.classes where name = '高一(1)班'), (select id from public.teachers where name = '王老师')),
  ('A303', '教学楼A303教室', '教学楼', '3', (select id from public.classes where name = '高一(2)班'), (select id from public.teachers where name = '李老师')),
  ('B201', '教学楼B201教室', '教学楼', '2', (select id from public.classes where name = '高一(2)班'), (select id from public.teachers where name = '李老师')),
  ('B202', '教学楼B202教室', '教学楼', '2', (select id from public.classes where name = '高二(3)班'), (select id from public.teachers where name = '陈老师')),
  ('101', '实验楼101教室', '实验楼', '1', (select id from public.classes where name = '高二(3)班'), (select id from public.teachers where name = '陈老师')),
  ('102', '实验楼102教室', '实验楼', '1', (select id from public.classes where name = '高一(1)班'), (select id from public.teachers where name = '王老师')),
  ('201', '实验楼201教室', '实验楼', '2', (select id from public.classes where name = '高一(2)班'), (select id from public.teachers where name = '李老师'))
on conflict (code) do nothing;
