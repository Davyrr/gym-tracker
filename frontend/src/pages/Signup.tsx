import { useState, type FormEvent } from "react";
import { Link } from "react-router";

import { ApiError, formErrorMessage } from "@/api/client";
import { useSignup } from "@/api/hooks";
import { FormField } from "@/components/FormField";

export function Signup() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const signup = useSignup();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (password !== confirm) {
      setMismatch(true);
      return;
    }
    setMismatch(false);
    signup.mutate({ username, password });
  };

  const fieldErrors = signup.error instanceof ApiError ? signup.error.fieldErrors : {};
  const formError = formErrorMessage(signup.error);
  // Password validators may report under "password" or "non_field_errors".
  const passwordErrors = [
    ...(fieldErrors.password ?? []),
    ...(fieldErrors.non_field_errors ?? []),
  ];

  return (
    <div className="card mx-auto max-w-sm p-6">
      <h1 className="text-xl font-bold">Create an account</h1>
      {formError && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {formError}
        </p>
      )}
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <FormField label="Username" errors={fieldErrors.username}>
          {(field) => (
            <input
              {...field}
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              autoFocus
              required
            />
          )}
        </FormField>
        <FormField label="Password" errors={passwordErrors}>
          {(field) => (
            <input
              {...field}
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          )}
        </FormField>
        <FormField
          label="Confirm password"
          errors={mismatch ? ["Passwords don't match."] : undefined}
        >
          {(field) => (
            <input
              {...field}
              type="password"
              className="input"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
            />
          )}
        </FormField>
        <button type="submit" className="btn-primary w-full" disabled={signup.isPending}>
          {signup.isPending ? "Creating account…" : "Sign up"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link to="/login" className="text-emerald-600 underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
