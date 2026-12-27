import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
// Select the transport once per page load. A demo never falls through to fetch.
export const demoMode = /^\/demo(?:\/|$)/.test(window.location.pathname);
export const agreement = z.object({
  revision: z.number(),
  id: z.string(),
  name: z.string(),
  title: z.string().nullable(),
  status: z.string(),
  analysis: z.string(),
  parties: z.string().nullable(),
  effective: z.string().nullable(),
  expiration: z.string().nullable(),
  law: z.string().nullable(),
  updated: z.string(),
  finding_count: z.number(),
  documents: z
    .array(z.object({ id: z.string(), filename: z.string() }))
    .optional(),
});
export const issue = z.object({
  version_id: z.string(),
  id: z.string(),
  contract_id: z.string(),
  description: z.string(),
  category: z.string(),
  severity: z.string(),
  status: z.string(),
  observed: z.string().nullable(),
  expected: z.string(),
  policy_ref: z.string(),
  clause_id: z.string().nullable(),
  method: z.string(),
  evidence: z.string(),
});
export const clause = z.object({
  version_id: z.string(),
  id: z.string(),
  document_id: z.string(),
  section: z.string(),
  original: z.string(),
  page: z.number().nullable(),
  category: z.string(),
  uncertain: z.boolean(),
});
export const policy = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  category: z.string(),
  description: z.string(),
  requirement: z.string(),
  active: z.boolean(),
  kind: z.string(),
  severity: z.string(),
  threshold: z.number().nullable(),
  version: z.number(),
});
export const event = z.object({
  sequence: z.number(),
  actor_id: z.string().nullable(),
  event_hash: z.string(),
  id: z.string(),
  created_at: z.string(),
  actor: z.string(),
  action: z.string(),
  previous: z.string().nullable(),
  current: z.string(),
  justification: z.string().nullable(),
  contract_id: z.string(),
  finding_id: z.string().nullable(),
});
export const overview = z.object({
  agreements: z.number(),
  awaiting: z.number(),
  open: z.number(),
  high: z.number(),
  recent: z.array(agreement),
  activity: z.array(event),
});
export type Issue = z.infer<typeof issue>;
export type Agreement = z.infer<typeof agreement>;
type SessionSource = {
  getToken: () => Promise<string | null>;
  expire: () => void;
};
let source: SessionSource | undefined;
export function connectSession(
  getToken: SessionSource["getToken"],
  expire: SessionSource["expire"],
) {
  const current = { getToken, expire };
  source = current;
  return () => {
    if (source === current) source = undefined;
  };
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
  method = "POST",
): Promise<T> {
  if (demoMode) {
    const { demo } = await import("./demo");
    return schema.parse(demo().read(path, body, method));
  }
  if (import.meta.env.MODE === "portfolio")
    throw new ApiError(403, "Private workspace unavailable.");
  const current = source;
  const token = await current?.getToken().catch(() => {
    throw new ApiError(503, "Session service unavailable. Try again.");
  });
  if (!current || !token || current !== source) {
    current?.expire();
    throw new ApiError(401, "Sign in required");
  }
  const form = body instanceof FormData;
  const response = await fetch("/api/v1/" + path, {
    method: body === undefined ? "GET" : method,
    credentials: "omit",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + token,
      ...(body === undefined || form
        ? {}
        : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(
      503,
      "Connection interrupted. Reload to check changes before retrying.",
    );
  });
  if (response.status === 401) {
    current.expire();
    throw new ApiError(401, "Session expired");
  }
  if (response.status === 403)
    throw new ApiError(
      403,
      "ARCE access denied. Contact a workspace administrator.",
    );
  if (!response.ok)
    throw new ApiError(
      response.status,
      (await response.json().catch(() => null))?.detail ||
        "Request failed (" + response.status + ")",
    );
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success)
    throw new ApiError(
      502,
      "Unexpected response. Reload to check the latest records.",
    );
  return parsed.data;
}
export function useRead<T>(path: string, schema: z.ZodType<T>) {
  return useQuery({
    queryKey: [path],
    queryFn: () => request(path, schema),
    retry: false,
  });
}
export function useWrite<T, R>(fn: (input: T) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => client.invalidateQueries(),
  });
}
export const collection = <T>(model: z.ZodType<T>) =>
  z.object({ items: z.array(model), total: z.number() });
export function useList<T>(
  path: string,
  model: z.ZodType<T>,
  page: number,
  filters: Record<string, string> = {},
) {
  const search = new URLSearchParams({
    limit: "20",
    offset: String(page * 20),
    ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
  });
  return useRead(path + "?" + search, collection(model));
}
