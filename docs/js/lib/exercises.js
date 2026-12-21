// Exercise library. Each exercise has a movement pattern (used for swaps and
// program slots), the muscles it trains (primary counts as 1 set toward weekly
// volume, secondary as half), equipment, short form cues, and the names Hevy
// uses for it (for imports).
//
// Weights: barbell exercises are logged as the full bar total; dumbbell
// exercises as the weight of one dumbbell.

export const MUSCLES = {
  chest: 'Chest', back: 'Back', side_delts: 'Side delts', front_delts: 'Front delts', rear_delts: 'Rear delts',
  biceps: 'Biceps', triceps: 'Triceps', quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes',
  calves: 'Calves', abs: 'Abs',
};

export const EQUIPMENT = {
  barbell: 'Barbell', dumbbell: 'Dumbbells', cable: 'Cable station', machine: 'Machines',
  smith: 'Smith machine', pullup: 'Pull-up bar', bench: 'Adjustable bench',
};

// [id, name, pattern, kind, equipment[], primary[], secondary[], cues[], hevy names[]]
const RAW = [
  // Squat and leg press
  ['back_squat', 'Back Squat (Barbell)', 'squat', 'compound', ['barbell'], ['quads', 'glutes'], ['hamstrings'],
    ['Bar on upper back, brace your core before each rep', 'Knees track over toes; sit down between your hips', 'Drive up through the whole foot, chest stays up'], ['Squat (Barbell)']],
  ['front_squat', 'Front Squat (Barbell)', 'squat', 'compound', ['barbell'], ['quads'], ['glutes'],
    ['Bar on front of shoulders, elbows high', 'Stay upright and sit straight down', 'Push knees forward and out'], ['Front Squat']],
  ['goblet_squat', 'Goblet Squat', 'squat', 'compound', ['dumbbell'], ['quads', 'glutes'], [],
    ['Hold one dumbbell at your chest', 'Sit down between your heels, elbows inside knees', 'Stand tall without leaning forward'], ['Goblet Squat']],
  ['hack_squat', 'Hack Squat (Machine)', 'squat', 'compound', ['machine'], ['quads'], ['glutes'],
    ['Back flat on the pad, feet shoulder width', 'Lower until thighs pass parallel', 'Do not lock knees hard at the top'], ['Hack Squat', 'Hack Squat (Machine)']],
  ['leg_press', 'Leg Press', 'squat', 'compound', ['machine'], ['quads', 'glutes'], [],
    ['Feet mid-platform, shoulder width', 'Lower until knees reach about 90 degrees, hips stay down', 'Press without locking knees'], ['Leg Press', 'Leg Press (Machine)']],
  ['smith_squat', 'Squat (Smith Machine)', 'squat', 'compound', ['smith'], ['quads', 'glutes'], [],
    ['Feet slightly in front of the bar', 'Sit down and back to parallel', 'Drive through mid-foot'], ['Squat (Smith Machine)']],
  // Single leg
  ['bulgarian_split_squat', 'Bulgarian Split Squat (Dumbbell)', 'lunge', 'compound', ['dumbbell', 'bench'], ['quads', 'glutes'], [],
    ['Rear foot on a bench, front foot far enough forward', 'Drop the back knee straight down', 'Drive through the front heel'], ['Bulgarian Split Squat', 'Bulgarian Split Squat (Dumbbell)']],
  ['walking_lunge', 'Walking Lunge (Dumbbell)', 'lunge', 'compound', ['dumbbell'], ['quads', 'glutes'], [],
    ['Long step, torso tall', 'Back knee nearly touches the floor', 'Push off the front foot into the next step'], ['Walking Lunge (Dumbbell)', 'Lunge (Dumbbell)']],
  ['reverse_lunge', 'Reverse Lunge (Dumbbell)', 'lunge', 'compound', ['dumbbell'], ['quads', 'glutes'], [],
    ['Step back, lower the back knee', 'Keep weight on the front foot', 'Stand up through the front heel'], ['Reverse Lunge (Dumbbell)']],
  ['step_up', 'Step Up (Dumbbell)', 'lunge', 'compound', ['dumbbell', 'bench'], ['quads', 'glutes'], [],
    ['Whole foot on a knee-height box', 'Drive up with the top leg only', 'Lower slowly'], ['Step Up', 'Dumbbell Step Up']],
  // Hinge
  ['deadlift', 'Deadlift (Barbell)', 'hinge', 'compound', ['barbell'], ['hamstrings', 'glutes', 'back'], [],
    ['Bar over mid-foot, shins close', 'Brace, pull the slack out, then push the floor away', 'Hips and shoulders rise together'], ['Deadlift (Barbell)']],
  ['rdl_barbell', 'Romanian Deadlift (Barbell)', 'hinge', 'compound', ['barbell'], ['hamstrings', 'glutes'], ['back'],
    ['Soft knees, push hips back', 'Bar slides down the thighs to mid-shin', 'Feel the hamstrings stretch, then squeeze hips forward'], ['Romanian Deadlift (Barbell)']],
  ['rdl_dumbbell', 'Romanian Deadlift (Dumbbell)', 'hinge', 'compound', ['dumbbell'], ['hamstrings', 'glutes'], ['back'],
    ['Dumbbells close to the legs', 'Hips back until you feel the hamstring stretch', 'Back flat the whole time'], ['Romanian Deadlift (Dumbbell)']],
  ['hip_thrust', 'Hip Thrust (Barbell)', 'hinge', 'compound', ['barbell', 'bench'], ['glutes'], ['hamstrings'],
    ['Upper back on a bench, bar over hips', 'Chin tucked, drive hips up', 'Pause and squeeze at the top'], ['Hip Thrust (Barbell)']],
  // Quad and hamstring isolation
  ['leg_extension', 'Leg Extension (Machine)', 'knee_ext', 'isolation', ['machine'], ['quads'], [],
    ['Knee lined up with the machine pivot', 'Straighten fully and pause', 'Lower under control'], ['Leg Extension (Machine)']],
  ['leg_curl_seated', 'Seated Leg Curl (Machine)', 'knee_flex', 'isolation', ['machine'], ['hamstrings'], [],
    ['Lean slightly forward', 'Curl all the way back', 'Slow on the way up'], ['Seated Leg Curl (Machine)']],
  ['leg_curl_lying', 'Lying Leg Curl (Machine)', 'knee_flex', 'isolation', ['machine'], ['hamstrings'], [],
    ['Hips pressed into the pad', 'Curl to full bend', 'Lower slowly'], ['Lying Leg Curl (Machine)']],
  ['calf_raise_standing', 'Standing Calf Raise', 'calf', 'isolation', ['machine'], ['calves'], [],
    ['Full stretch at the bottom with a pause', 'Rise as high as you can', 'No bouncing'], ['Standing Calf Raise', 'Standing Calf Raise (Machine)', 'Standing Calf Raise (Dumbbell)']],
  ['calf_raise_seated', 'Seated Calf Raise', 'calf', 'isolation', ['machine'], ['calves'], [],
    ['Pad on lower thighs', 'Deep stretch, pause', 'Drive up onto the big toe'], ['Seated Calf Raise']],
  // Horizontal push
  ['bench_press', 'Bench Press (Barbell)', 'h_push', 'compound', ['barbell', 'bench'], ['chest'], ['triceps', 'front_delts'],
    ['Shoulder blades pinched, feet planted', 'Lower to lower chest, elbows about 45 degrees', 'Press up and slightly back'], ['Bench Press (Barbell)']],
  ['bench_press_db', 'Bench Press (Dumbbell)', 'h_push', 'compound', ['dumbbell', 'bench'], ['chest'], ['triceps', 'front_delts'],
    ['Dumbbells over the chest, shoulders back', 'Lower until a good chest stretch', 'Press up and together'], ['Bench Press (Dumbbell)']],
  ['bench_press_smith', 'Bench Press (Smith Machine)', 'h_push', 'compound', ['smith', 'bench'], ['chest'], ['triceps', 'front_delts'],
    ['Bar lines up with lower chest', 'Shoulder blades back and down', 'Controlled touch, press up'], ['Bench Press (Smith Machine)']],
  ['chest_press_machine', 'Chest Press (Machine)', 'h_push', 'compound', ['machine'], ['chest'], ['triceps'],
    ['Handles at mid-chest height', 'Shoulders back on the pad', 'Full stretch, press without locking out'], ['Chest Press (Machine)']],
  ['push_up', 'Push Up', 'h_push', 'compound', [], ['chest'], ['triceps', 'front_delts'],
    ['Body in one straight line', 'Chest to the floor', 'Elbows about 45 degrees'], ['Push Up']],
  // Incline push
  ['incline_bench_db', 'Incline Bench Press (Dumbbell)', 'incline_push', 'compound', ['dumbbell', 'bench'], ['chest', 'front_delts'], ['triceps'],
    ['Bench at about 30 degrees', 'Lower to upper chest with a stretch', 'Press up over the shoulders'], ['Incline Bench Press (Dumbbell)']],
  ['incline_bench', 'Incline Bench Press (Barbell)', 'incline_push', 'compound', ['barbell', 'bench'], ['chest', 'front_delts'], ['triceps'],
    ['Bench at about 30 degrees', 'Bar touches upper chest', 'Shoulder blades stay pinched'], ['Incline Bench Press (Barbell)']],
  ['incline_bench_smith', 'Incline Bench Press (Smith Machine)', 'incline_push', 'compound', ['smith', 'bench'], ['chest', 'front_delts'], ['triceps'],
    ['Bench at about 30 degrees', 'Bar to upper chest', 'Smooth press'], ['Incline Bench Press (Smith Machine)']],
  // Chest isolation
  ['cable_fly', 'Seated Chest Fly (Cable)', 'chest_iso', 'isolation', ['cable'], ['chest'], [],
    ['Slight bend in the elbows, fixed', 'Open wide for a deep stretch', 'Bring hands together in front of the chest'], ['Seated Chest Flys (Cable)', 'Cable Fly Crossovers', 'Single Arm Cable Crossover']],
  ['pec_deck', 'Pec Deck (Machine)', 'chest_iso', 'isolation', ['machine'], ['chest'], [],
    ['Handles at chest height', 'Stretch back, then squeeze together', 'Shoulders stay down'], ['Butterfly (Pec Deck)', 'Chest Fly (Machine)']],
  ['db_fly', 'Chest Fly (Dumbbell)', 'chest_iso', 'isolation', ['dumbbell', 'bench'], ['chest'], [],
    ['Slight elbow bend', 'Lower wide until a stretch', 'Hug the dumbbells up'], ['Chest Fly (Dumbbell)']],
  // Vertical push
  ['ohp', 'Overhead Press (Barbell)', 'v_push', 'compound', ['barbell'], ['front_delts'], ['triceps', 'side_delts'],
    ['Squeeze glutes, ribs down', 'Press straight up, head through at the top', 'Bar lowers to the collarbone'], ['Overhead Press (Barbell)']],
  ['db_shoulder_press', 'Shoulder Press (Dumbbell)', 'v_push', 'compound', ['dumbbell', 'bench'], ['front_delts'], ['triceps', 'side_delts'],
    ['Seated, back supported', 'Lower to ear level', 'Press up without clanking'], ['Shoulder Press (Dumbbell)', 'Seated Shoulder Press (Dumbbell)']],
  ['machine_shoulder_press', 'Shoulder Press (Machine)', 'v_push', 'compound', ['machine'], ['front_delts'], ['triceps', 'side_delts'],
    ['Handles at shoulder height', 'Press up smoothly', 'Lower under control'], ['Shoulder Press (Machine Plates)', 'Shoulder Press (Machine)']],
  // Lateral and rear delts
  ['lateral_raise', 'Lateral Raise (Dumbbell)', 'side_delt', 'isolation', ['dumbbell'], ['side_delts'], [],
    ['Slight lean forward, soft elbows', 'Lead with the elbows out to the side', 'Stop at shoulder height, lower slowly'], ['Lateral Raise (Dumbbell)']],
  ['cable_lateral_raise', 'Lateral Raise (Cable)', 'side_delt', 'isolation', ['cable'], ['side_delts'], [],
    ['Cable from low, behind the body', 'Raise out to shoulder height', 'Constant tension, slow lowering'], ['Single Arm Lateral Raise (Cable)', 'Lateral Raise (Cable)']],
  ['reverse_fly', 'Reverse Fly (Machine)', 'rear_delt', 'isolation', ['machine'], ['rear_delts'], [],
    ['Chest on the pad', 'Sweep arms back wide', 'Pause, lower slowly'], ['Rear Delt Reverse Fly (Machine)', 'Reverse Fly (Machine)']],
  ['face_pull', 'Face Pull (Cable)', 'rear_delt', 'isolation', ['cable'], ['rear_delts'], ['back'],
    ['Rope at face height', 'Pull to the forehead, elbows high', 'Rotate hands back at the end'], ['Face Pull']],
  // Horizontal pull
  ['chest_supported_row', 'Chest Supported Incline Row (Dumbbell)', 'h_pull', 'compound', ['dumbbell', 'bench'], ['back'], ['biceps', 'rear_delts'],
    ['Chest on an incline bench', 'Row elbows toward the hips', 'Full stretch at the bottom'], ['Chest Supported Incline Row (Dumbbell)']],
  ['cable_row', 'Seated Cable Row', 'h_pull', 'compound', ['cable'], ['back'], ['biceps', 'rear_delts'],
    ['Chest tall, slight lean at the stretch', 'Pull to the lower ribs', 'Squeeze shoulder blades, return slowly'], ['Seated Cable Row - Bar Wide Grip', 'Seated Cable Row - Bar Grip', 'Seated Cable Row - V Grip (Cable)']],
  ['barbell_row', 'Bent Over Row (Barbell)', 'h_pull', 'compound', ['barbell'], ['back'], ['biceps', 'rear_delts'],
    ['Hinge to about 45 degrees, back flat', 'Pull the bar to the belly button', 'Lower with control'], ['Bent Over Row (Barbell)']],
  ['db_row', 'Single Arm Row (Dumbbell)', 'h_pull', 'compound', ['dumbbell', 'bench'], ['back'], ['biceps'],
    ['Hand and knee on a bench', 'Pull the dumbbell to the hip', 'Full stretch at the bottom'], ['Dumbbell Row', 'Single Arm Row (Dumbbell)']],
  ['landmine_row', 'Landmine Row', 'h_pull', 'compound', ['barbell'], ['back'], ['biceps'],
    ['Straddle the bar, hinge forward', 'Row to the chest', 'Lower slowly'], ['Landmine Row']],
  ['machine_row', 'Row (Machine)', 'h_pull', 'compound', ['machine'], ['back'], ['biceps', 'rear_delts'],
    ['Chest on the pad', 'Drive elbows back', 'Stretch forward fully'], ['Iso-Lateral Row (Machine)', 'Seated Row (Machine)']],
  // Vertical pull
  ['lat_pulldown', 'Lat Pulldown (Cable)', 'v_pull', 'compound', ['cable'], ['back'], ['biceps'],
    ['Grip a little wider than shoulders', 'Pull the bar to the upper chest', 'Let the lats stretch at the top'], ['Lat Pulldown (Cable)']],
  ['pull_up', 'Pull Up', 'v_pull', 'compound', ['pullup'], ['back'], ['biceps'],
    ['Start from a dead hang', 'Pull chest toward the bar', 'Lower all the way down'], ['Pull Up']],
  ['weighted_pull_up', 'Pull Up (Weighted)', 'v_pull', 'compound', ['pullup'], ['back'], ['biceps'],
    ['Dead hang to start', 'Chest to the bar', 'Log body weight plus the added weight'], ['Pull Up (Weighted)']],
  ['assisted_pull_up', 'Assisted Pull Up (Machine)', 'v_pull', 'compound', ['machine'], ['back'], ['biceps'],
    ['Knees on the pad', 'Pull chest to the bar', 'Less assistance = harder'], ['Assisted Pull Up']],
  // Biceps
  ['incline_curl', 'Seated Incline Curl (Dumbbell)', 'biceps', 'isolation', ['dumbbell', 'bench'], ['biceps'], [],
    ['Bench at about 45-60 degrees, arms hang back', 'Curl without moving the elbows forward', 'Full stretch at the bottom'], ['Seated Incline Curl (Dumbbell)']],
  ['hammer_curl', 'Hammer Curl (Dumbbell)', 'biceps', 'isolation', ['dumbbell'], ['biceps'], [],
    ['Palms face each other', 'Elbows pinned to the sides', 'Lower slowly'], ['Hammer Curl (Dumbbell)']],
  ['db_curl', 'Bicep Curl (Dumbbell)', 'biceps', 'isolation', ['dumbbell'], ['biceps'], [],
    ['Palms up, elbows still', 'Squeeze at the top', 'Full extension at the bottom'], ['Bicep Curl (Dumbbell)']],
  ['cable_curl', 'Bicep Curl (Cable)', 'biceps', 'isolation', ['cable'], ['biceps'], [],
    ['Stand close to the stack', 'Curl with elbows fixed', 'Slow lowering'], ['Bicep Curl (Cable)']],
  ['preacher_curl', 'Preacher Curl (Dumbbell)', 'biceps', 'isolation', ['dumbbell', 'bench'], ['biceps'], [],
    ['Arm flat on the pad', 'Curl up, do not let the elbow lift', 'Nearly straighten at the bottom'], ['Preacher Curl (Dumbbell)']],
  ['ez_curl', 'EZ Bar Curl', 'biceps', 'isolation', ['barbell'], ['biceps'], [],
    ['Grip on the angled part', 'Elbows at your sides', 'No swinging'], ['EZ Bar Biceps Curl', 'Bicep Curl (Barbell)']],
  // Triceps
  ['rope_pushdown', 'Triceps Rope Pushdown', 'triceps', 'isolation', ['cable'], ['triceps'], [],
    ['Elbows pinned to your sides', 'Push down and spread the rope', 'Let the forearms rise fully'], ['Triceps Rope Pushdown']],
  ['overhead_cable_ext', 'Overhead Triceps Extension (Cable)', 'triceps', 'isolation', ['cable'], ['triceps'], [],
    ['Face away from the stack, rope behind the head', 'Elbows point forward', 'Full stretch, then straighten'], ['Triceps Extension (Cable)', 'Overhead Triceps Extension (Cable)']],
  ['single_arm_db_ext', 'Single Arm Tricep Extension (Dumbbell)', 'triceps', 'isolation', ['dumbbell'], ['triceps'], [],
    ['Dumbbell overhead, elbow pointing up', 'Lower behind the head for a stretch', 'Straighten without moving the elbow'], ['Single Arm Tricep Extension (Dumbbell)']],
  ['skullcrusher', 'Skullcrusher (EZ Bar)', 'triceps', 'isolation', ['barbell', 'bench'], ['triceps'], [],
    ['Lower the bar behind the forehead', 'Elbows stay in', 'Straighten fully'], ['Skullcrusher (Barbell)', 'Skullcrusher (Dumbbell)']],
  ['dip', 'Dip', 'triceps', 'compound', ['pullup'], ['triceps', 'chest'], [],
    ['Slight forward lean', 'Lower until shoulders are at elbow height', 'Press up to straight arms'], ['Triceps Dip', 'Chest Dip']],
  // Abs
  ['cable_crunch', 'Cable Crunch', 'abs', 'isolation', ['cable'], ['abs'], [],
    ['Kneel, rope by the head', 'Curl ribs toward hips', 'Hips stay still'], ['Cable Crunch']],
  ['hanging_leg_raise', 'Hanging Leg Raise', 'abs', 'isolation', ['pullup'], ['abs'], [],
    ['Dead hang, no swinging', 'Curl the pelvis up', 'Lower slowly'], ['Hanging Leg Raise', 'Leg Raise Parallel Bars']],
  ['reverse_crunch', 'Reverse Crunch', 'abs', 'isolation', [], ['abs'], [],
    ['Lie flat, knees bent', 'Roll hips off the floor', 'Lower slowly'], ['Reverse Crunch']],
  ['weighted_crunch', 'Crunch (Weighted)', 'abs', 'isolation', ['dumbbell'], ['abs'], [],
    ['Weight on chest', 'Curl shoulders up', 'Exhale at the top'], ['Crunch (Weighted)', 'Crunch']],
  ['plank', 'Plank', 'abs', 'isolation', [], ['abs'], [],
    ['Elbows under shoulders', 'Squeeze glutes, ribs down', 'Hold a straight line'], ['Plank']],
];

export const EXERCISES = RAW.map(([id, name, pattern, kind, equipment, primary, secondary, cues, hevy]) => ({
  id, name, pattern, kind, equipment, primary, secondary, cues, hevy,
  barbell: equipment.includes('barbell') && !['landmine_row', 'ez_curl', 'skullcrusher'].includes(id),
  bodyweight: equipment.length === 0 || id === 'pull_up' || id === 'dip',
}));

export const BY_ID = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
const BY_HEVY = new Map(EXERCISES.flatMap((e) => e.hevy.map((h) => [h.toLowerCase(), e.id])));

export const exerciseById = (id) => BY_ID[id] || null;
export const exerciseByHevyName = (name) => BY_HEVY.get(String(name).toLowerCase()) || null;

/** Usable with the gym's equipment (exercises needing nothing always qualify). */
export const available = (ex, equipment) => ex.equipment.every((e) => e === 'bench' ? true : equipment.includes(e));

/** Other exercises for the same movement pattern, usable with this equipment. */
export function swapsFor(id, equipment) {
  const ex = BY_ID[id];
  if (!ex) return [];
  return EXERCISES.filter((e) => e.pattern === ex.pattern && e.id !== id && available(e, equipment));
}

/** A YouTube search for a form demo (no copied videos). */
export const demoUrl = (ex) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} proper form`)}`;
