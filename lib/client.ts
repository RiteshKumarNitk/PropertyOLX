export async function api<T = unknown>(path: string, method = "GET", data?: unknown): Promise<T> {
  const upload = data instanceof FormData;
  const response = await fetch("/api/v1/"+path, {
    method, headers: data === undefined || upload ? undefined : {"Content-Type":"application/json"},
    body: data === undefined ? undefined : upload ? data : JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || "Request failed.");
  return result.data;
}
