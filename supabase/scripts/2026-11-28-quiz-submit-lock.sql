-- Run once in Supabase dashboard > SQL Editor on the live project. All-or-nothing: on any error nothing is kept.
-- Safe to run twice. Changes one function (submit_quiz); no data is touched.
begin;

-- Quiz double-submit fix: two submits of the same attempt at the same moment (two tabs, double click) were both graded,
-- saving the answers twice. Locking the attempt row makes the second submit wait, then see it was already submitted.
-- Same function as in 20261030000003_student_api.sql; the only change is 'for update' on the attempt select.

create or replace function public.submit_quiz(p_quiz_id uuid, p_answers jsonb, p_attempt_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  u public.profiles := private.require_student();
  q public.quizzes := private.quiz_for(u, p_quiz_id);
  a public.quiz_attempts;
  v_grace interval := interval '60 seconds';
  v_score int := 0; v_total int := 0; v_results jsonb := '[]'::jsonb;
  qq record; v_selected uuid; v_correct uuid; v_ok boolean;
begin
  if not exists (select 1 from public.quiz_questions where quiz_id = q.id) then
    perform private.err('empty_quiz', 'This quiz has no questions yet');
  end if;
  if p_attempt_id is not null then
    select * into a from public.quiz_attempts where id = p_attempt_id for update;  -- serialise concurrent submits
    if not found or a.user_id <> u.id or a.quiz_id <> q.id then perform private.not_found('Attempt'); end if;
    if a.submitted_at is not null then perform private.err('already_submitted', 'This attempt was already submitted'); end if;
    if q.time_limit_minutes > 0 and now() > a.started_at + make_interval(mins => q.time_limit_minutes) + v_grace then
      -- The expired attempt stays unsubmitted (submitted_at null), which every listing already ignores.
      perform private.err('time_expired', 'Time limit exceeded. Please start a new attempt.');
    end if;
  else
    if q.time_limit_minutes > 0 then
      perform private.err('attempt_required', 'Start the quiz first so the timer can be tracked');
    end if;
    insert into public.quiz_attempts (quiz_id, user_id, started_at) values (q.id, u.id, now()) returning * into a;
  end if;

  for qq in select * from public.quiz_questions where quiz_id = q.id order by position, created_at loop
    v_total := v_total + qq.marks;
    select (x ->> 'option_id')::uuid into v_selected
      from jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) x
      where (x ->> 'question_id')::uuid = qq.id limit 1;
    if v_selected is not null and not exists (select 1 from public.quiz_options where id = v_selected and question_id = qq.id) then
      v_selected := null;  -- an option from another question counts as unanswered
    end if;
    select id into v_correct from public.quiz_options where question_id = qq.id and is_correct limit 1;
    v_ok := v_selected is not null and v_selected = v_correct;
    if v_ok then v_score := v_score + qq.marks; end if;
    insert into public.quiz_answers (attempt_id, question_id, option_id, is_correct) values (a.id, qq.id, v_selected, v_ok);
    v_results := v_results || jsonb_build_object('question_id', qq.id, 'selected_option_id', v_selected,
                                                 'correct_option_id', v_correct, 'is_correct', v_ok);
    v_selected := null; v_correct := null;
  end loop;

  update public.quiz_attempts set score = v_score, total_marks = v_total, submitted_at = now() where id = a.id;
  return jsonb_build_object(
    'attempt_id', a.id, 'score', v_score, 'total_marks', v_total,
    'percentage', case when v_total > 0 then round(v_score::numeric / v_total * 100, 1)::float8 else 0 end,
    'show_results', q.show_results,
    'results', case when q.show_results then v_results end);
end $$;

commit;

-- Check: should return 1.
select count(*) from pg_proc where proname = 'submit_quiz' and prosrc like '%for update%';
