import { useState, type FormEvent } from "react";
import { Link } from "react-router";

import { ApiError } from "@/api/client";
import { useLogin } from "@/api/hooks";
import { FormField } from "@/components/FormField";

export function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const login = useLogin();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    // On success the guest-only route redirects back to where the user came from.
    login.mutate({ username, password });
  };

  const error = login.error instanceof ApiError ? login.error : null;

  return (
    <div className="card mx-auto max-w-sm p-6">
      <h1 className="text-xl font-bold">Log in</h1>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error.message}
        </p>
      )}
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <FormField label="Username">
          {(id) => (
            <input
              id={id}
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              required
            />
          )}
        </FormField>
        <FormField label="Password">
          {(id) => (
            <input
              id={id}
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          )}
        </FormField>
        <button type="submit" className="btn-primary w-full" disabled={login.isPending}>
          {login.isPending ? "Logging in…" : "Log in"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">
        No account?{" "}
        <Link to="/signup" className="text-emerald-600 underline">
          Sign up
        </Link>
      </p>
    </div>
  );
}
