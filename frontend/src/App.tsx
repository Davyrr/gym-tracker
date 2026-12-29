import { Route, Routes } from "react-router";

import { Layout } from "./components/Layout";
import { RequireAuth, RequireGuest } from "./components/RouteGuards";
import { Dashboard } from "./pages/Dashboard";
import { ExerciseDetail } from "./pages/ExerciseDetail";
import { Exercises } from "./pages/Exercises";
import { History } from "./pages/History";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { NotFound } from "./pages/NotFound";
import { Signup } from "./pages/Signup";
import { WorkoutLog } from "./pages/WorkoutLog";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />

        <Route element={<RequireGuest />}>
          <Route path="login" element={<Login />} />
          <Route path="signup" element={<Signup />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="exercises" element={<Exercises />} />
          <Route path="exercises/:id" element={<ExerciseDetail />} />
          <Route path="history" element={<History />} />
          <Route path="workouts/:id" element={<WorkoutLog />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
