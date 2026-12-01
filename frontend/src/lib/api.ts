export async function getValidToken(): Promise<string | null> {
  const response = await fetch("/api/auth/token", {
    credentials: "same-origin",
    cache: "no-store",
  });

  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Unable to retrieve an authentication token.");

  const data = await response.json();
  return data.token ?? null;
}
