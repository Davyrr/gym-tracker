import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError, api } from "./client";
import type {
  Exercise,
  ExerciseChoices,
  ExerciseRecord,
  MeResponse,
  NewExercise,
  LastPerformance,
  MuscleSets,
  NewRecord,
  NewWorkoutSet,
  PlannedExercise,
  ProgressPoint,
  Suggestion,
  User,
  WorkoutDetail,
  WorkoutSet,
  WorkoutSummary,
} from "./types";

export const queryKeys = {
  me: ["me"] as const,
  exercises: (q: string, muscle: string) => ["exercises", { q, muscle }] as const,
  exercise: (id: number) => ["exercise", id] as const,
  exerciseProgress: (id: number) => ["exercise-progress", id] as const,
  exerciseRecords: (id: number) => ["exercise-records", id] as const,
  exerciseChoices: ["exercise-choices"] as const,
  workouts: ["workouts"] as const,
  activeWorkout: ["workouts", "active"] as const,
  workout: (id: number) => ["workouts", id] as const,
  workoutRecords: (id: number) => ["workout-records", id] as const,
  weeklyMuscles: ["weekly-muscles"] as const,
  lastPerformance: (exerciseId: number, excludeWorkoutId: number) =>
    ["last-performance", exerciseId, excludeWorkoutId] as const,
  suggestion: (exerciseId: number, excludeWorkoutId: number) =>
    ["suggestion", exerciseId, excludeWorkoutId] as const,
};

// ---- Auth ---------------------------------------------------------------

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => api.get<MeResponse>("/auth/me/"),
    select: (data) => data.user,
    staleTime: Infinity,
  });
}

interface Credentials {
  username: string;
  password: string;
}

function useAuthMutation(path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials: Credentials) => api.post<{ user: User }>(path, credentials),
    onSuccess: (data) => {
      // Nothing cached for a previous user may show up for this one.
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== queryKeys.me[0] });
      // Logging in rotates the CSRF token; the response sets the new cookie.
      queryClient.setQueryData<MeResponse>(queryKeys.me, { user: data.user });
    },
  });
}

export const useLogin = () => useAuthMutation("/auth/login/");
export const useSignup = () => useAuthMutation("/auth/signup/");

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<undefined>("/auth/logout/"),
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData<MeResponse>(queryKeys.me, { user: null });
    },
  });
}

// ---- Exercises ----------------------------------------------------------

export function useExercises(q: string, muscle: string) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (muscle) params.set("muscle", muscle);
  const qs = params.toString();
  return useQuery({
    queryKey: queryKeys.exercises(q, muscle),
    queryFn: () => api.get<Exercise[]>(`/exercises/${qs ? `?${qs}` : ""}`),
    placeholderData: (previous) => previous, // keep the list while typing
  });
}

export function useExercise(id: number) {
  return useQuery({
    queryKey: queryKeys.exercise(id),
    queryFn: () => api.get<Exercise>(`/exercises/${id}/`),
    staleTime: Infinity, // exercises can't be edited
  });
}

/** The best set of each finished workout with this exercise, oldest first. */
export function useExerciseProgress(id: number) {
  return useQuery({
    queryKey: queryKeys.exerciseProgress(id),
    queryFn: () => api.get<{ progress: ProgressPoint[] }>(`/exercises/${id}/progress/`),
    select: (data) => data.progress,
  });
}

/** Your all-time bests for an exercise. */
export function useExerciseRecords(id: number) {
  return useQuery({
    queryKey: queryKeys.exerciseRecords(id),
    queryFn: () => api.get<{ records: ExerciseRecord[] }>(`/exercises/${id}/records/`),
    select: (data) => data.records,
  });
}

export function useExerciseChoices() {
  return useQuery({
    queryKey: queryKeys.exerciseChoices,
    queryFn: () => api.get<ExerciseChoices>("/exercises/choices/"),
    staleTime: Infinity,
  });
}

export function useCreateExercise() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (exercise: NewExercise) => api.post<Exercise>("/exercises/", exercise),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["exercises"] }),
  });
}

// ---- Workouts -----------------------------------------------------------

export function useWorkouts() {
  return useQuery({
    queryKey: queryKeys.workouts,
    queryFn: () => api.get<WorkoutSummary[]>("/workouts/"),
  });
}

/** The workout in progress, or null. */
export function useActiveWorkout() {
  return useQuery({
    queryKey: queryKeys.activeWorkout,
    queryFn: () => api.get<{ workout: WorkoutDetail | null }>("/workouts/active/"),
    select: (data) => data.workout,
  });
}

export function useWorkout(id: number) {
  return useQuery({
    queryKey: queryKeys.workout(id),
    queryFn: () => api.get<WorkoutDetail>(`/workouts/${id}/`),
    // Our own writes keep this cache up to date, so don't refetch on every visit.
    staleTime: 30_000,
  });
}

/** Sets per muscle group since Monday, most first. */
export function useWeeklyMuscles() {
  return useQuery({
    queryKey: queryKeys.weeklyMuscles,
    queryFn: () => api.get<{ muscles: MuscleSets[] }>("/muscles/week/"),
    select: (data) => data.muscles,
  });
}

/** The personal records broken in a workout, each with the old best. */
export function useWorkoutRecords(id: number) {
  return useQuery({
    queryKey: queryKeys.workoutRecords(id),
    queryFn: () => api.get<{ records: NewRecord[] }>(`/workouts/${id}/records/`),
    select: (data) => data.records,
    staleTime: 30_000,
  });
}

/**
 * Starts a workout and resolves to its id. If one is already in progress,
 * the API answers 409 with its id, and we resolve to that one instead.
 */
export function useStartWorkout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<number> => {
      try {
        const workout = await api.post<WorkoutDetail>("/workouts/", {});
        queryClient.setQueryData(queryKeys.workout(workout.id), workout);
        return workout.id;
      } catch (error) {
        const activeId = activeWorkoutIdFrom(error);
        if (activeId !== null) return activeId;
        throw error;
      }
    },
    onSettled: () => refreshWorkoutLists(queryClient),
  });
}

/** Refresh everything on the dashboard, but not the workout detail caches. */
function refreshWorkoutLists(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.workouts, exact: true }),
    queryClient.invalidateQueries({ queryKey: queryKeys.activeWorkout, exact: true }),
    queryClient.invalidateQueries({ queryKey: queryKeys.weeklyMuscles }),
  ]);
}

function activeWorkoutIdFrom(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const body = error.body as { active_workout_id?: unknown } | null;
  return typeof body?.active_workout_id === "number" ? body.active_workout_id : null;
}

// ---- Planned sets ---------------------------------------------------------

/** Adds an exercise to the workout with a planned number of sets, or changes the number. */
export function usePlanSets(workoutId: number, exerciseId: number) {
  const queryClient = useQueryClient();
  const key = queryKeys.workout(workoutId);
  return useMutation({
    // One at a time, so the last tap on plus or minus is also the last one saved.
    scope: { id: `plan-sets:${workoutId}:${exerciseId}` },
    mutationFn: (targetSets: number) =>
      api.put<PlannedExercise>(`/workouts/${workoutId}/exercises/${exerciseId}/`, {
        target_sets: targetSets,
      }),
    // A refetch that is already on its way would bring back the old number.
    onMutate: () => queryClient.cancelQueries({ queryKey: key }),
    onSuccess: (saved) => {
      queryClient.setQueryData<WorkoutDetail>(key, (current) => {
        if (!current) return current;
        const known = current.exercises.some((e) => e.exercise === saved.exercise);
        return {
          ...current,
          exercises: known
            ? current.exercises.map((e) => (e.exercise === saved.exercise ? saved : e))
            : [...current.exercises, saved],
        };
      });
    },
  });
}

/** Takes an exercise out of the workout again. */
export function useRemoveExercise(workoutId: number, exerciseId: number) {
  const queryClient = useQueryClient();
  const key = queryKeys.workout(workoutId);
  return useMutation({
    mutationFn: () => api.delete(`/workouts/${workoutId}/exercises/${exerciseId}/`),
    onMutate: () => queryClient.cancelQueries({ queryKey: key }),
    onSuccess: () => {
      queryClient.setQueryData<WorkoutDetail>(key, (current) =>
        current
          ? {
              ...current,
              exercises: current.exercises.filter((e) => e.exercise !== exerciseId),
            }
          : current,
      );
    },
  });
}

// ---- Sets ---------------------------------------------------------------

/** Your sets from the last workout with this exercise, skipping the current one. */
export function useLastPerformance(exerciseId: number, excludeWorkoutId: number) {
  return useQuery({
    queryKey: queryKeys.lastPerformance(exerciseId, excludeWorkoutId),
    queryFn: () =>
      api.get<LastPerformance>(
        `/exercises/${exerciseId}/last-performance/?exclude_workout=${excludeWorkoutId}`,
      ),
    select: (data) => data.last,
    staleTime: Infinity, // past workouts don't change while you're logging
  });
}

/** The weight and reps to aim for, or null if you haven't done this exercise before. */
export function useSuggestion(exerciseId: number, excludeWorkoutId: number) {
  return useQuery({
    queryKey: queryKeys.suggestion(exerciseId, excludeWorkoutId),
    queryFn: () =>
      api.get<{ suggestion: Suggestion | null }>(
        `/exercises/${exerciseId}/suggestion/?exclude_workout=${excludeWorkoutId}`,
      ),
    select: (data) => data.suggestion,
    staleTime: Infinity, // like last-performance: based on past workouts only
  });
}

/** Any changed set can add or remove records, also in the workouts after it. */
function refreshRecords(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: ["workout-records"] });
}

/** After a past set changes, hints, suggestions and records need to be looked up again. */
function refreshAfterSetChange(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    refreshWorkoutLists(queryClient),
    queryClient.invalidateQueries({ queryKey: ["last-performance"] }),
    queryClient.invalidateQueries({ queryKey: ["suggestion"] }),
    refreshRecords(queryClient),
  ]);
}

let nextTempId = -1;

export interface AddSetInput extends NewWorkoutSet {
  exercise_name: string;
}

/**
 * Logs a set. The set appears instantly (an "optimistic update") with a
 * temporary negative id, and is swapped for the saved one when the API answers.
 * If the request fails, that set disappears again; any others are left alone.
 */
export function useAddSet(workoutId: number) {
  const queryClient = useQueryClient();
  const key = queryKeys.workout(workoutId);

  return useMutation({
    // Save sets one at a time, so quick taps are stored in the order they were made.
    scope: { id: `add-set:${workoutId}` },
    mutationFn: ({ exercise, weight_kg, reps, rpe }: AddSetInput) =>
      api.post<WorkoutSet>(`/workouts/${workoutId}/sets/`, {
        exercise,
        weight_kg,
        reps,
        rpe,
      }),

    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<WorkoutDetail>(key);
      const tempId = nextTempId--;
      if (previous) {
        const lastOrder = Math.max(0, ...previous.sets.map((s) => s.order));
        const optimistic: WorkoutSet = {
          id: tempId,
          exercise: input.exercise,
          exercise_name: input.exercise_name,
          // Only used once the workout is finished, and by then it's saved.
          muscle_group: "",
          muscle_group_label: "",
          order: lastOrder + 1,
          weight_kg: input.weight_kg,
          reps: input.reps,
          rpe: input.rpe ?? null,
          estimated_1rm: "0",
        };
        queryClient.setQueryData<WorkoutDetail>(key, {
          ...previous,
          sets: [...previous.sets, optimistic],
        });
      }
      return { tempId };
    },

    onError: (_error, _input, context) => {
      queryClient.setQueryData<WorkoutDetail>(key, (current) =>
        current
          ? { ...current, sets: current.sets.filter((s) => s.id !== context?.tempId) }
          : current,
      );
    },

    onSuccess: (saved, _input, context) => {
      queryClient.setQueryData<WorkoutDetail>(key, (current) =>
        current
          ? {
              ...current,
              sets: [
                ...current.sets.filter(
                  (s) => s.id !== context.tempId && s.id !== saved.id,
                ),
                saved,
              ],
            }
          : current,
      );
    },

    onSettled: () => {
      // Not awaited: the next set in the queue shouldn't have to wait for this.
      void refreshRecords(queryClient);
      return refreshWorkoutLists(queryClient);
    },
  });
}

type SetChanges = Pick<WorkoutSet, "weight_kg" | "reps" | "rpe">;

/** Fix a typo in a set. The list updates once the API has saved it. */
export function useUpdateSet(workoutId: number) {
  const queryClient = useQueryClient();
  const key = queryKeys.workout(workoutId);
  return useMutation({
    mutationFn: ({ id, changes }: { id: number; changes: SetChanges }) =>
      api.patch<WorkoutSet>(`/sets/${id}/`, changes),
    onSuccess: (saved) => {
      queryClient.setQueryData<WorkoutDetail>(key, (current) =>
        current
          ? { ...current, sets: current.sets.map((s) => (s.id === saved.id ? saved : s)) }
          : current,
      );
    },
    onSettled: () => refreshAfterSetChange(queryClient),
  });
}

/** Delete a set. It disappears once the API has deleted it. */
export function useDeleteSet(workoutId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/sets/${id}/`),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<WorkoutDetail>(queryKeys.workout(workoutId), (current) =>
        current ? { ...current, sets: current.sets.filter((s) => s.id !== id) } : current,
      );
    },
    onSettled: () => refreshAfterSetChange(queryClient),
  });
}

// ---- Finishing ------------------------------------------------------------

/** Saves the notes if they changed, then finishes the workout. */
export function useFinishWorkout(workoutId: number) {
  const queryClient = useQueryClient();
  const key = queryKeys.workout(workoutId);
  return useMutation({
    mutationFn: async (input: string) => {
      const notes = input.trim();
      const saved = queryClient.getQueryData<WorkoutDetail>(key)?.notes ?? "";
      if (notes !== saved) {
        await api.patch<WorkoutDetail>(`/workouts/${workoutId}/`, { notes });
        // Remember what was saved, in case finishing fails and is tried again.
        queryClient.setQueryData<WorkoutDetail>(key, (current) =>
          current ? { ...current, notes } : current,
        );
      }
      return api.post<WorkoutDetail>(`/workouts/${workoutId}/finish/`);
    },
    onSuccess: (workout) => queryClient.setQueryData(key, workout),
    onSettled: () => refreshWorkoutLists(queryClient),
  });
}

/** Deletes a workout and all its sets. */
export function useDiscardWorkout(workoutId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete(`/workouts/${workoutId}/`),
    onSuccess: () =>
      queryClient.removeQueries({ queryKey: queryKeys.workout(workoutId) }),
    onSettled: () => refreshWorkoutLists(queryClient),
  });
}
