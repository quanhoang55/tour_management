-- Run after 001_initial_schema.sql for Google/Supabase Auth customers.
ALTER TABLE "NGUOI_DUNG" ALTER COLUMN mat_khau_hash DROP NOT NULL;
ALTER TABLE "NGUOI_DUNG" ALTER COLUMN so_dien_thoai DROP NOT NULL;

CREATE TABLE IF NOT EXISTS "SUPABASE_IDENTITY" (
  auth_user_id uuid PRIMARY KEY,
  ma_nd integer NOT NULL UNIQUE REFERENCES "NGUOI_DUNG"(ma_nd) ON DELETE RESTRICT,
  email varchar(254) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS supabase_identity_email_idx
  ON "SUPABASE_IDENTITY" (lower(email));
