import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError, api } from "./client";
import type {
  Exercise,
  ExerciseChoices,
  MeResponse,
  NewExercise,
  User,
  WorkoutDetail,
  WorkoutSummary,
} from "./types";

export const queryKeys = {
  me: ["me"] as const,
  exercises: (q: string, muscle: string) => ["exercises", { q, muscle }] as const,
  exerciseChoices: ["exercise-choices"] as const,
  workouts: ["workouts"] as const,
  activeWorkout: ["workouts", "active"] as const,
  workout: (id: number) => ["workouts", id] as const,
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

/** Refresh the dashboard's lists, but not the workout detail caches. */
function refreshWorkoutLists(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.workouts, exact: true }),
    queryClient.invalidateQueries({ queryKey: queryKeys.activeWorkout, exact: true }),
  ]);
}

function activeWorkoutIdFrom(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const body = error.body as { active_workout_id?: unknown } | null;
  return typeof body?.active_workout_id === "number" ? body.active_workout_id : null;
}
