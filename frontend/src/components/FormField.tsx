import { useId, type ReactNode } from "react";

interface FormFieldProps {
  label: string;
  errors?: string[] | undefined;
  children: (id: string) => ReactNode;
}

/** A label + input + error messages, wired together for accessibility. */
export function FormField({ label, errors, children }: FormFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children(id)}
      {errors?.map((error) => (
        <p key={error} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      ))}
    </div>
  );
}
