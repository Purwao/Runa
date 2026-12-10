const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders })

  const apiKey = Deno.env.get("GROQ_API_KEY")
  if (!apiKey) return Response.json({ error: "Chat service is not configured" }, { status: 503, headers: corsHeaders })

  try {
    const { messages, model, temperature, max_tokens, top_p, response_format } = await request.json()
    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: "Messages are required" }, { status: 400, headers: corsHeaders })
    }
    const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messages, model, temperature, max_tokens, top_p, stream: false, response_format }),
    })
    const result = await upstream.json()
    return Response.json(result, { status: upstream.status, headers: corsHeaders })
  } catch {
    return Response.json({ error: "Chat service could not process the request" }, { status: 500, headers: corsHeaders })
  }
})
