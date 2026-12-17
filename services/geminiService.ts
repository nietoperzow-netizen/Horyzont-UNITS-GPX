export const generateRoute = async (prompt: string): Promise<string> => {
  const response = await fetch('/api/gemini/route', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ prompt })
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.gpx) {
    throw new Error(data?.error || 'Failed to generate GPX route.');
  }

  return data.gpx;
};