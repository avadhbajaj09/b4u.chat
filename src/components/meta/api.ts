export async function metaFetch<T>(url: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(url, {
    method,
    ...(body ? {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    } : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The request could not be completed');
  return data as T;
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'The request could not be completed';
}

export const fieldClass = 'h-9 w-full rounded-md border border-input bg-background px-3 text-sm';
