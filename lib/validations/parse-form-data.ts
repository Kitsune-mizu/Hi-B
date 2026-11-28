import type { z } from "zod";

export type ActionValidationResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: string;
      fieldErrors: Record<string, string[] | undefined>;
    };

export function validateWithSchema<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  input: unknown
): ActionValidationResult<z.infer<TSchema>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const flattened = parsed.error.flatten();
    const firstIssue = parsed.error.issues[0]?.message ?? "Data tidak valid";
    return {
      success: false,
      error: firstIssue,
      fieldErrors: flattened.fieldErrors as Record<string, string[] | undefined>,
    };
  }

  return {
    success: true,
    data: parsed.data,
  };
}

export function formDataToObject(formData: FormData): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") {
      result[key] = value;
    }
  }
  return result;
}
