-- Buyzen SmartShop E-Commerce Schema
create extension if not exists pgcrypto;

-- 1. Products catalog
create table if not exists public.products (
  id integer primary key,
  brand text not null,
  name text not null,
  description text not null default '',
  price integer not null check (price > 0),
  old_price integer not null check (old_price > 0),
  category text not null,
  rating numeric(2,1) not null default 4.5,
  reviews integer not null default 0,
  is_new boolean not null default false,
  deal boolean not null default false,
  img text not null,
  color text not null default 'Buyzen pick',
  stock integer not null default 25,
  created_at timestamptz not null default now()
);

create index if not exists idx_products_category on public.products (category);

alter table public.products enable row level security;

create policy "Products are publicly readable"
  on public.products for select
  to anon, authenticated
  using (true);

-- 2. Customer profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text not null default '',
  default_address jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 3. Wishlists
create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id integer not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create index if not exists idx_wishlists_user_id on public.wishlists (user_id);
create index if not exists idx_wishlists_product_id on public.wishlists (product_id);

alter table public.wishlists enable row level security;

create policy "Users can view own wishlist"
  on public.wishlists for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add to own wishlist"
  on public.wishlists for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can remove from own wishlist"
  on public.wishlists for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Cart items
create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id integer not null references public.products(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  updated_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create index if not exists idx_cart_items_user_id on public.cart_items (user_id);
create index if not exists idx_cart_items_product_id on public.cart_items (product_id);

alter table public.cart_items enable row level security;

create policy "Users can view own cart"
  on public.cart_items for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add to own cart"
  on public.cart_items for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own cart"
  on public.cart_items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete from own cart"
  on public.cart_items for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 5. Orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'Confirmed',
  payment_method text not null,
  payment_status text not null default 'Paid',
  transaction_id text not null,
  subtotal integer not null,
  discount integer not null default 0,
  delivery_fee integer not null default 0,
  total integer not null,
  promo_code text,
  shipping_address jsonb not null,
  billing_address jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_user_created on public.orders (user_id, created_at desc);

alter table public.orders enable row level security;

create policy "Users can view own orders"
  on public.orders for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create own orders"
  on public.orders for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own orders"
  on public.orders for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 6. Order items
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id integer not null,
  product_name text not null,
  product_brand text not null,
  product_img text not null,
  unit_price integer not null,
  quantity integer not null check (quantity > 0),
  line_total integer not null
);

create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_order_items_user_id on public.order_items (user_id);

alter table public.order_items enable row level security;

create policy "Users can view own order items"
  on public.order_items for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create own order items"
  on public.order_items for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
