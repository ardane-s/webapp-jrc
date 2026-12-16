// Supabase Edge Function: order-notify
// Triggered for order notifications or webhook integration for Juragan Roti Canai.

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const body = await req.json().catch(() => ({}));
    return new Response(
      JSON.stringify({
        ok: true,
        service: "juragan-roti-canai-order-notify",
        orderCode: body.orderCode || null,
        status: body.status || "received",
        timestamp: new Date().toISOString(),
      }),
      {
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
});
