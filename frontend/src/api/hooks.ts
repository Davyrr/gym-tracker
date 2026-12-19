import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./client";
import type {
  Exercise,
  ExerciseChoices,
  MeResponse,
  NewExercise,
  User,
  WorkoutSummary,
} from "./types";

export const queryKeys = {
  me: ["me"] as const,
  exercises: (q: string, muscle: string) => ["exercises", { q, muscle }] as const,
  exerciseChoices: ["exercise-choices"] as const,
  workouts: ["workouts"] as const,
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
