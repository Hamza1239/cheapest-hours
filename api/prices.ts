// Vercel function: forwards the day-ahead price request to Energy-Charts
// (Fraunhofer ISE), which does not allow cross-origin browser calls.
export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const params = new URLSearchParams()
  for (const key of ['bzn', 'start', 'end']) {
    const value = url.searchParams.get(key)
    if (value && /^[\w-]{1,20}$/.test(value)) params.set(key, value)
  }
  const upstream = await fetch(`https://api.energy-charts.info/price?${params}`)
  return new Response(await upstream.text(), {
    status: upstream.status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 's-maxage=900',
    },
  })
}

export const config = { runtime: 'edge' }
