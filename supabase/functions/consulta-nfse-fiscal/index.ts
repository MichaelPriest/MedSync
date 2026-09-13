import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const clean = (v: unknown) => String(v ?? "").trim();

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  try {
    const body = await req.json();
    const chaveAcesso = clean(body?.chaveAcesso || body?.identificadorNacional);
    const municipioIbge = digits(body?.municipioIbge);
    const numero = clean(body?.numero);
    const codigoVerificacao = clean(body?.codigoVerificacao);
    const cnpjPrestador = digits(body?.cnpjPrestador);
    if (!chaveAcesso && !numero && !codigoVerificacao) return json({ error: "identificador_obrigatorio" }, 400);

    if (municipioIbge === "3550308") {
      return json({ provider: "SAO_PAULO_SP", status: "requires_signed_request", lookup: { numero, codigoVerificacao, cnpjPrestador }, fallback: "PDF_STRUCTURED_TEXT" });
    }
    if (chaveAcesso) {
      const base = clean(Deno.env.get("NFSE_NACIONAL_API_URL"));
      if (!base) return json({ provider: "NFSE_NACIONAL", status: "requires_configuration", chaveAcesso, fallback: "PDF_STRUCTURED_TEXT" });
      const endpoint = `${base.replace(/\/$/, "")}/nfse/${encodeURIComponent(chaveAcesso)}`;
      const response = await fetch(endpoint, { headers: { Accept: "application/json, application/xml, text/xml" } });
      const raw = await response.text();
      if (!response.ok) return json({ provider: "NFSE_NACIONAL", status: "upstream_error", httpStatus: response.status, fallback: "PDF_STRUCTURED_TEXT" });
      return json({ provider: "NFSE_NACIONAL", status: "found", httpStatus: response.status, contentType: response.headers.get("content-type"), raw });
    }
    return json({ provider: "UNKNOWN", status: "not_resolved", fallback: "PDF_STRUCTURED_TEXT" });
  } catch (error) {
    console.error("consulta-nfse-fiscal", error);
    return json({ error: "internal_error", message: error instanceof Error ? error.message : "Erro interno" }, 500);
  }
});
