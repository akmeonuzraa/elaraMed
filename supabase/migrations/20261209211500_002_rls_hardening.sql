DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.chat_sessions LIMIT 1)
    OR EXISTS (SELECT 1 FROM public.chat_messages LIMIT 1)
    OR EXISTS (SELECT 1 FROM public.symptom_predictions LIMIT 1)
    OR EXISTS (SELECT 1 FROM public.mri_analyses LIMIT 1)
  THEN
    RAISE EXCEPTION
      'RLS hardening requires empty tables; assign existing records to users before applying this migration';
  END IF;
END
$$;

ALTER TABLE public.chat_sessions
  ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id);

ALTER TABLE public.chat_messages
  ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id);

ALTER TABLE public.symptom_predictions
  ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id);

ALTER TABLE public.mri_analyses
  ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id);

DROP POLICY IF EXISTS "anon_select_chat_sessions" ON public.chat_sessions;
DROP POLICY IF EXISTS "anon_insert_chat_sessions" ON public.chat_sessions;
DROP POLICY IF EXISTS "anon_update_chat_sessions" ON public.chat_sessions;
DROP POLICY IF EXISTS "anon_delete_chat_sessions" ON public.chat_sessions;
DROP POLICY IF EXISTS "anon_select_chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "anon_insert_chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "anon_delete_chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "anon_select_symptom_predictions" ON public.symptom_predictions;
DROP POLICY IF EXISTS "anon_insert_symptom_predictions" ON public.symptom_predictions;
DROP POLICY IF EXISTS "anon_select_mri_analyses" ON public.mri_analyses;
DROP POLICY IF EXISTS "anon_insert_mri_analyses" ON public.mri_analyses;

REVOKE ALL PRIVILEGES ON TABLE
  public.chat_sessions,
  public.chat_messages,
  public.symptom_predictions,
  public.mri_analyses
FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.chat_sessions,
  public.chat_messages,
  public.symptom_predictions,
  public.mri_analyses
TO authenticated;

ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.symptom_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mri_analyses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated_select_own_chat_sessions"
  ON public.chat_sessions FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "authenticated_insert_own_chat_sessions"
  ON public.chat_sessions FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "authenticated_update_own_chat_sessions"
  ON public.chat_sessions FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "authenticated_delete_own_chat_sessions"
  ON public.chat_sessions FOR DELETE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "authenticated_select_own_chat_messages"
  ON public.chat_messages FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.chat_sessions AS session
      WHERE session.id = chat_messages.session_id
        AND session.user_id = auth.uid()
    )
  );

CREATE POLICY "authenticated_insert_own_chat_messages"
  ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.chat_sessions AS session
      WHERE session.id = chat_messages.session_id
        AND session.user_id = auth.uid()
    )
  );

CREATE POLICY "authenticated_update_own_chat_messages"
  ON public.chat_messages FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.chat_sessions AS session
      WHERE session.id = chat_messages.session_id
        AND session.user_id = auth.uid()
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.chat_sessions AS session
      WHERE session.id = chat_messages.session_id
        AND session.user_id = auth.uid()
    )
  );

CREATE POLICY "authenticated_delete_own_chat_messages"
  ON public.chat_messages FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.chat_sessions AS session
      WHERE session.id = chat_messages.session_id
        AND session.user_id = auth.uid()
    )
  );

CREATE POLICY "authenticated_select_own_symptom_predictions"
  ON public.symptom_predictions FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "authenticated_insert_own_symptom_predictions"
  ON public.symptom_predictions FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "authenticated_update_own_symptom_predictions"
  ON public.symptom_predictions FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "authenticated_delete_own_symptom_predictions"
  ON public.symptom_predictions FOR DELETE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "authenticated_select_own_mri_analyses"
  ON public.mri_analyses FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "authenticated_insert_own_mri_analyses"
  ON public.mri_analyses FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "authenticated_update_own_mri_analyses"
  ON public.mri_analyses FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "authenticated_delete_own_mri_analyses"
  ON public.mri_analyses FOR DELETE TO authenticated
  USING (user_id = auth.uid());

CREATE INDEX idx_chat_sessions_user_id ON public.chat_sessions (user_id);
CREATE INDEX idx_chat_messages_user_id ON public.chat_messages (user_id);
CREATE INDEX idx_symptom_predictions_user_id ON public.symptom_predictions (user_id);
CREATE INDEX idx_mri_analyses_user_id ON public.mri_analyses (user_id);
