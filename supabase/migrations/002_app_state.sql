-- Persistensi state operasional EnegmaGym untuk antarmuka admin.
-- Hanya admin aktif yang bisa membaca dan menulis state.
CREATE TABLE IF NOT EXISTS public.app_state (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  state JSONB NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_all_app_state" ON public.app_state;
CREATE POLICY "admin_all_app_state"
  ON public.app_state FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP TRIGGER IF EXISTS trg_app_state_updated_at ON public.app_state;
CREATE TRIGGER trg_app_state_updated_at
  BEFORE UPDATE ON public.app_state
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
