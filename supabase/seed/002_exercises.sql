-- =====================================================================
-- FitSync — Seed 002: 66 Foundational Exercises + Equipment + 3 Swaps
-- =====================================================================
-- Run AFTER 0004_phase_1_4_workouts.sql in the Supabase SQL Editor.
-- Covers all 8 movement patterns + conditioning, tagged for Home/Gym,
-- and populates 3 ranked alternatives per exercise (prioritizing
-- movement-pattern match & home/bodyweight compatibility). Idempotent.
-- =====================================================================

with ex_data (
  slug, name, muscle_group, pattern, difficulty, is_compound, instructions, equipment
) as (
  values
  -- ===== HORIZONTAL PUSH (10) =====
  ('push-ups', 'Push-Ups', 'chest', 'h_push', 'beginner', true, 'Hands slightly wider than shoulders, brace core, lower chest near floor and press up.', 'bodyweight'),
  ('incline-push-ups', 'Incline Push-Ups', 'chest', 'h_push', 'beginner', true, 'Hands on elevated bench or sturdy table, keep straight body line, press smoothly.', 'bodyweight'),
  ('decline-push-ups', 'Decline Push-Ups', 'chest', 'h_push', 'intermediate', true, 'Feet elevated on bench/chair, hands on floor, target upper chest.', 'bodyweight'),
  ('diamond-push-ups', 'Diamond Push-Ups', 'arms', 'h_push', 'intermediate', true, 'Hands close together forming diamond under chest, emphasize triceps.', 'bodyweight'),
  ('db-floor-press', 'Dumbbell Floor Press', 'chest', 'h_push', 'beginner', true, 'Lie on floor with bent knees, lower elbows until triceps gently touch floor, press up.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-bench-press', 'Dumbbell Bench Press', 'chest', 'h_push', 'beginner', true, 'Press dumbbells from mid-chest to full lockout with controlled 2s lowering.', 'adjustable_dumbbells,dumbbells_5kg'),
  ('db-incline-bench-press', 'Incline Dumbbell Press', 'chest', 'h_push', 'intermediate', true, 'Bench at 30 degrees, press dumbbells up and slightly inward for upper chest.', 'adjustable_dumbbells'),
  ('db-chest-fly', 'Dumbbell Chest Fly', 'chest', 'h_push', 'beginner', false, 'Soft bend in elbows, open arms wide until gentle chest stretch, squeeze together.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('barbell-bench-press', 'Barbell Bench Press', 'chest', 'h_push', 'intermediate', true, 'Arch lightly, retract shoulder blades, lower bar to mid-chest, drive feet and press.', 'barbell'),
  ('machine-chest-press', 'Machine Chest Press', 'chest', 'h_push', 'beginner', true, 'Adjust seat so handles align with mid-chest, press without locking elbows hard.', 'machines'),

  -- ===== VERTICAL PUSH (8) =====
  ('pike-push-ups', 'Pike Push-Ups', 'shoulders', 'v_push', 'intermediate', true, 'Hips high in inverted V, lower head gently ahead of hands, press overhead.', 'bodyweight'),
  ('db-shoulder-press', 'Dumbbell Shoulder Press', 'shoulders', 'v_push', 'beginner', true, 'Brace core, press dumbbells overhead without overarching lower back.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-arnold-press', 'Arnold Press', 'shoulders', 'v_push', 'intermediate', true, 'Start palms facing you, rotate palms forward smoothly as you press overhead.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-lateral-raise', 'Dumbbell Lateral Raise', 'shoulders', 'v_push', 'beginner', false, 'Lift dumbbells out to shoulder height with soft elbow bend, lower slowly.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-front-raise', 'Dumbbell Front Raise', 'shoulders', 'v_push', 'beginner', false, 'Raise dumbbells forward to eye level with controlled torso.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('barbell-overhead-press', 'Barbell Overhead Press', 'shoulders', 'v_push', 'intermediate', true, 'Stand tall, squeeze glutes, press bar straight up past face, lock overhead.', 'barbell'),
  ('band-shoulder-press', 'Band Shoulder Press', 'shoulders', 'v_push', 'beginner', true, 'Stand on resistance band, press handles overhead with steady tempo.', 'resistance_bands'),
  ('machine-shoulder-press', 'Machine Shoulder Press', 'shoulders', 'v_push', 'beginner', true, 'Set handles at chin level, press overhead with controlled eccentric.', 'machines'),

  -- ===== HORIZONTAL PULL (9) =====
  ('backpack-row', 'Weighted Backpack Row', 'back', 'h_pull', 'beginner', true, 'Hinge hips back, hold loaded backpack, pull toward lower ribs, squeeze shoulder blades.', 'backpack,bodyweight'),
  ('towel-isometric-row', 'Doorframe / Towel Row', 'back', 'h_pull', 'beginner', true, 'Wrap sturdy towel securely around pillar/doorframe, lean back and row chest forward.', 'bodyweight'),
  ('db-row', 'Bent-Over Dumbbell Row', 'back', 'h_pull', 'beginner', true, 'Flat back hinged at hips, pull dumbbells to hip crease, squeeze lats.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-single-arm-row', 'Single-Arm Dumbbell Row', 'back', 'h_pull', 'beginner', true, 'Brace free hand on bench/chair, row dumbbell toward hip with zero torso twist.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-rear-delt-fly', 'Dumbbell Rear Delt Fly', 'shoulders', 'h_pull', 'beginner', false, 'Hinge torso near parallel, raise light dumbbells wide to upper back height.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('band-row', 'Seated Band Row', 'back', 'h_pull', 'beginner', true, 'Loop band around feet, sit tall, drive elbows back past torso.', 'resistance_bands'),
  ('barbell-row', 'Barbell Bent-Over Row', 'back', 'h_pull', 'intermediate', true, 'Hinge to ~45°, pull bar firmly to lower chest/upper abdomen.', 'barbell'),
  ('cable-seated-row', 'Cable Seated Row', 'back', 'h_pull', 'beginner', true, 'Keep chest proud, pull handle to waist, pause 1s squeezing mid-back.', 'cables'),
  ('cable-face-pull', 'Cable Face Pull', 'shoulders', 'h_pull', 'beginner', false, 'Rope at face height, pull toward ears with elbows high and external rotation.', 'cables'),

  -- ===== VERTICAL PULL (6) =====
  ('pull-ups', 'Pull-Ups', 'back', 'v_pull', 'intermediate', true, 'Overhand grip just wider than shoulders, pull chest toward bar with control.', 'pullup_bar'),
  ('chin-ups', 'Chin-Ups', 'back', 'v_pull', 'intermediate', true, 'Underhand shoulder-width grip, drive elbows down, engage lats & biceps.', 'pullup_bar'),
  ('negative-pull-ups', 'Negative Pull-Ups', 'back', 'v_pull', 'beginner', true, 'Jump or step to top of bar, lower down smoothly over 4–5 seconds.', 'pullup_bar'),
  ('band-lat-pulldown', 'Band Lat Pulldown', 'back', 'v_pull', 'beginner', true, 'Anchor band high, pull elbows down toward ribs keeping torso tall.', 'resistance_bands'),
  ('lat-pulldown', 'Cable Lat Pulldown', 'back', 'v_pull', 'beginner', true, 'Slight lean back, pull bar smoothly to upper chest, control the return.', 'cables,machines'),
  ('superman-hold', 'Superman Back Extension', 'back', 'v_pull', 'beginner', false, 'Lie face down, gently lift chest and legs, pause 2s to activate upper/lower back.', 'bodyweight'),

  -- ===== SQUAT & QUAD DOMINANT (10) =====
  ('bodyweight-squat', 'Bodyweight Squat', 'legs', 'squat', 'beginner', true, 'Feet shoulder-width, sit hips back and down keeping heels flat and chest proud.', 'bodyweight'),
  ('reverse-lunge', 'Bodyweight Reverse Lunge', 'legs', 'squat', 'beginner', true, 'Step one foot back, lower back knee softly, drive through front heel.', 'bodyweight'),
  ('bulgarian-split-squat-bw', 'Bodyweight Bulgarian Split Squat', 'legs', 'squat', 'intermediate', true, 'Rear foot on chair/bench, lower front thigh near parallel, press back up.', 'bodyweight'),
  ('db-goblet-squat', 'Dumbbell Goblet Squat', 'legs', 'squat', 'beginner', true, 'Hold dumbbell at chest height, squat deep between knees with upright torso.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-reverse-lunge', 'Dumbbell Reverse Lunge', 'legs', 'squat', 'beginner', true, 'Hold dumbbells at sides, step back smoothly, keep front knee tracking toes.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-split-squat', 'Dumbbell Split Squat', 'legs', 'squat', 'beginner', true, 'Static staggered stance, descend straight down and drive strongly through front leg.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-step-up', 'Dumbbell Step-Up', 'legs', 'squat', 'beginner', true, 'Step onto sturdy chair/box driving through full lead foot without pushing off back toe.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('barbell-back-squat', 'Barbell Back Squat', 'legs', 'squat', 'intermediate', true, 'Bar across upper traps, brace hard, squat to parallel or below, drive up.', 'barbell'),
  ('leg-press', 'Machine Leg Press', 'legs', 'squat', 'beginner', true, 'Feet shoulder-width on sled, lower knees deeply without lifting hips off pad.', 'machines'),
  ('leg-extension-machine', 'Leg Extension Machine', 'legs', 'squat', 'beginner', false, 'Extend knees smoothly squeezing quads at top, lower with 2s control.', 'machines'),

  -- ===== HINGE / POSTERIOR CHAIN (8) =====
  ('glute-bridge', 'Glute Bridge', 'glutes_hamstrings', 'hinge', 'beginner', true, 'Feet flat near glutes, drive hips up squeezing glutes firmly at top.', 'bodyweight'),
  ('single-leg-rdl-bw', 'Single-Leg RDL (Bodyweight)', 'glutes_hamstrings', 'hinge', 'beginner', true, 'Hinge forward on one leg keeping flat back and square hips.', 'bodyweight'),
  ('db-glute-bridge', 'Weighted Glute Bridge', 'glutes_hamstrings', 'hinge', 'beginner', true, 'Rest dumbbell across hips, drive up and hold 1s squeeze.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-rdl', 'Dumbbell Romanian Deadlift', 'glutes_hamstrings', 'hinge', 'beginner', true, 'Soft knees, push hips back gliding dumbbells close to thighs until hamstring stretch.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('good-morning-bw', 'Bodyweight / Band Good Morning', 'glutes_hamstrings', 'hinge', 'beginner', true, 'Hands behind head or band over shoulders, hinge hips back keeping neutral spine.', 'bodyweight,resistance_bands'),
  ('barbell-deadlift', 'Barbell Deadlift', 'glutes_hamstrings', 'hinge', 'intermediate', true, 'Mid-foot under bar, flat back, push floor away and lock hips cleanly.', 'barbell'),
  ('leg-curl-machine', 'Hamstring Leg Curl Machine', 'glutes_hamstrings', 'hinge', 'beginner', false, 'Curl heels smoothly under pad, pause briefly, return slowly.', 'machines'),
  ('calf-raise-bw', 'Standing Calf Raise', 'legs', 'hinge', 'beginner', false, 'Rise slowly onto balls of feet, hold 1s at peak, lower for full stretch.', 'bodyweight'),

  -- ===== ARMS (ACCESSORIES) (6) =====
  ('db-bicep-curl', 'Dumbbell Bicep Curl', 'arms', 'h_pull', 'beginner', false, 'Keep elbows pinned beside torso, curl dumbbells smoothly without swinging.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-hammer-curl', 'Dumbbell Hammer Curl', 'arms', 'h_pull', 'beginner', false, 'Neutral palms facing each other, curl to target biceps & forearms.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('db-overhead-tricep-ext', 'Overhead Dumbbell Tricep Ext', 'arms', 'v_push', 'beginner', false, 'Hold one dumbbell overhead, bend elbows behind head, extend smoothly.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('cable-tricep-pushdown', 'Cable Tricep Pushdown', 'arms', 'v_push', 'beginner', false, 'Keep elbows tucked, extend forearms fully down, squeeze triceps.', 'cables'),
  ('db-calf-raise', 'Dumbbell Calf Raise', 'legs', 'hinge', 'beginner', false, 'Hold dumbbells at sides, pause at top & bottom of every rep.', 'dumbbells_5kg,adjustable_dumbbells'),
  ('calf-raise-machine', 'Machine Calf Raise', 'legs', 'hinge', 'beginner', false, 'Full stretch at bottom, powerful controlled rise.', 'machines'),

  -- ===== CORE, CARRY & CONDITIONING (9) =====
  ('plank', 'Forearm Plank', 'core', 'core', 'beginner', false, 'Elbows under shoulders, squeeze glutes & abs, keep straight head-to-heel line.', 'bodyweight'),
  ('dead-bug', 'Dead Bug', 'core', 'core', 'beginner', false, 'Lower opposite arm & leg slowly while keeping lower back glued to floor.', 'bodyweight'),
  ('russian-twist', 'Russian Twist', 'core', 'core', 'beginner', false, 'Lean slightly back with tall chest, rotate torso side to side slowly.', 'bodyweight,dumbbells_5kg'),
  ('side-plank', 'Side Plank', 'core', 'core', 'beginner', false, 'Stack feet or drop bottom knee, hold hips high in straight line.', 'bodyweight'),
  ('hanging-knee-raise', 'Hanging Knee Raise', 'core', 'core', 'intermediate', false, 'Hang tall from bar, curl pelvis & knees up smoothly without swinging.', 'pullup_bar'),
  ('db-farmers-carry', 'Dumbbell Farmers Carry', 'full_body', 'carry', 'beginner', true, 'Hold heavy dumbbells or loaded bags, stand tall, walk steadily bracing core.', 'dumbbells_5kg,adjustable_dumbbells,backpack'),
  ('mountain-climbers', 'Mountain Climbers', 'core', 'cardio', 'beginner', true, 'High plank position, drive knees alternately toward chest with steady pace.', 'bodyweight'),
  ('jumping-jacks', 'Jumping Jacks', 'full_body', 'cardio', 'beginner', true, 'Smooth rhythmic warm-up / conditioning jack.', 'bodyweight'),
  ('brisk-march', 'Indoor High-Knee March', 'full_body', 'cardio', 'beginner', true, 'Low-impact indoor cardio alternative to keep heart rate up without joint stress.', 'bodyweight')
),
inserted as (
  insert into public.exercises (slug, owner_id, name, muscle_group, movement_pattern, difficulty, is_compound, instructions)
  select slug, null, name, muscle_group, pattern, difficulty, is_compound, instructions
  from ex_data
  on conflict (slug) do nothing
  returning id, slug
),
all_ex as (
  select id, slug from inserted
  union
  select e.id, e.slug from public.exercises e join ex_data d on d.slug = e.slug
)
insert into public.exercise_equipment (exercise_id, equipment_type)
select ae.id, trim(eq)
from all_ex ae
join ex_data d on d.slug = ae.slug
cross join lateral unnest(string_to_array(d.equipment, ',')) as eq
on conflict (exercise_id, equipment_type) do nothing;

-- Auto-populate 3 ranked alternatives per exercise matching movement_pattern
-- (prioritizing bodyweight & home-friendly alternatives first for Gym->Home swaps!)
with ranked as (
  select
    e1.id as exercise_id,
    e2.id as alternative_exercise_id,
    row_number() over (
      partition by e1.id
      order by
        case
          when exists (
            select 1 from public.exercise_equipment ee
            where ee.exercise_id = e2.id and ee.equipment_type = 'bodyweight'
          ) then 0
          when exists (
            select 1 from public.exercise_equipment ee
            where ee.exercise_id = e2.id and ee.equipment_type = 'dumbbells_5kg'
          ) then 1
          else 2
        end,
        case when e2.muscle_group = e1.muscle_group then 0 else 1 end,
        e2.name
    ) as rnk
  from public.exercises e1
  join public.exercises e2
    on e2.movement_pattern = e1.movement_pattern
   and e2.id <> e1.id
   and e2.owner_id is null
  where e1.owner_id is null
)
insert into public.exercise_alternatives (exercise_id, alternative_exercise_id, rank)
select exercise_id, alternative_exercise_id, rnk
from ranked
where rnk <= 3
on conflict (exercise_id, alternative_exercise_id) do nothing;
