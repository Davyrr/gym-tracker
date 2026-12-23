import { useId, type ReactNode } from "react";

/** Spread these onto the input. */
interface FieldProps {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
}

interface FormFieldProps {
  label: string;
  errors?: string[] | undefined;
  children: (field: FieldProps) => ReactNode;
}

/** A label + input + error messages, wired together for accessibility. */
export function FormField({ label, errors, children }: FormFieldProps) {
  const id = useId();
  const errorsId = `${id}-errors`;
  const invalid = errors !== undefined && errors.length > 0;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": invalid,
        "aria-describedby": invalid ? errorsId : undefined,
      })}
      {invalid && (
        <div id={errorsId}>
          {errors.map((error) => (
            <p key={error} className="mt-1 text-sm text-red-600">
              {error}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
