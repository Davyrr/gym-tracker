"""The built-in exercise library every user starts with.

Each entry is (name, muscle_group, equipment). Used by the seed data
migration; edit here and add a new migration to change the library.
"""

EXERCISES = [
    # Chest
    ("Bench Press", "chest", "barbell"),
    ("Incline Bench Press", "chest", "barbell"),
    ("Dumbbell Bench Press", "chest", "dumbbell"),
    ("Incline Dumbbell Press", "chest", "dumbbell"),
    ("Chest Fly (Cable)", "chest", "cable"),
    ("Pec Deck", "chest", "machine"),
    ("Chest Press (Machine)", "chest", "machine"),
    ("Push-up", "chest", "bodyweight"),
    ("Dip", "chest", "bodyweight"),
    # Back
    ("Deadlift", "back", "barbell"),
    ("Barbell Row", "back", "barbell"),
    ("Dumbbell Row", "back", "dumbbell"),
    ("Pull-up", "back", "bodyweight"),
    ("Chin-up", "back", "bodyweight"),
    ("Lat Pulldown", "back", "cable"),
    ("Seated Cable Row", "back", "cable"),
    ("T-Bar Row", "back", "barbell"),
    ("Face Pull", "back", "cable"),
    # Shoulders
    ("Overhead Press", "shoulders", "barbell"),
    ("Dumbbell Shoulder Press", "shoulders", "dumbbell"),
    ("Lateral Raise", "shoulders", "dumbbell"),
    ("Cable Lateral Raise", "shoulders", "cable"),
    ("Rear Delt Fly", "shoulders", "dumbbell"),
    ("Shoulder Press (Machine)", "shoulders", "machine"),
    # Biceps
    ("Barbell Curl", "biceps", "barbell"),
    ("Dumbbell Curl", "biceps", "dumbbell"),
    ("Hammer Curl", "biceps", "dumbbell"),
    ("Preacher Curl", "biceps", "machine"),
    ("Cable Curl", "biceps", "cable"),
    # Triceps
    ("Close-Grip Bench Press", "triceps", "barbell"),
    ("Skull Crusher", "triceps", "barbell"),
    ("Triceps Pushdown", "triceps", "cable"),
    ("Overhead Triceps Extension", "triceps", "cable"),
    # Forearms
    ("Wrist Curl", "forearms", "dumbbell"),
    ("Farmer's Carry", "forearms", "dumbbell"),
    # Quads
    ("Back Squat", "quads", "barbell"),
    ("Front Squat", "quads", "barbell"),
    ("Leg Press", "quads", "machine"),
    ("Leg Extension", "quads", "machine"),
    ("Bulgarian Split Squat", "quads", "dumbbell"),
    ("Hack Squat", "quads", "machine"),
    ("Walking Lunge", "quads", "dumbbell"),
    # Hamstrings
    ("Romanian Deadlift", "hamstrings", "barbell"),
    ("Lying Leg Curl", "hamstrings", "machine"),
    ("Seated Leg Curl", "hamstrings", "machine"),
    # Glutes
    ("Hip Thrust", "glutes", "barbell"),
    ("Cable Kickback", "glutes", "cable"),
    # Calves
    ("Standing Calf Raise", "calves", "machine"),
    ("Seated Calf Raise", "calves", "machine"),
    # Core
    ("Plank", "core", "bodyweight"),
    ("Hanging Leg Raise", "core", "bodyweight"),
    ("Cable Crunch", "core", "cable"),
    ("Ab Wheel Rollout", "core", "other"),
]
