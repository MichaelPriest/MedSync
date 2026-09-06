// supabase/functions/tiss-sync-worker/index.ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.102.1";

// supabase/functions/_shared/auth.ts
var HttpError = class extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};

// supabase/functions/_shared/tissProviders/orizon.ts
var ORIZON_SUPPORTED_VERSIONS = ["4.02.00", "4.03.00"];
var trim = (value) => String(value ?? "").trim();
var upper = (value) => trim(value).toUpperCase();
var badRequest = (message) => Object.assign(new Error(message), { status: 400 });
var isOrizonProvider = (config) => {
  if (upper(config?.integration_provider) === "ORIZON") return true;
  const urls = [config?.url_base, config?.url_lote_guias, config?.url_solicitacao_demonstrativo, config?.url_recurso_glosa].map((value) => trim(value).toLowerCase());
  return urls.some((value) => value.includes("orizonbrasil.com.br") || value.includes("orizon.com.br"));
};
var orizonRequiresGzip = (config) => isOrizonProvider(config);
var normalizeOrizonEnvironment = (value) => upper(value) === "HOMOLOG" ? "HOMOLOG" : "PRODUCTION";
var assertOrizonVersion = (value) => {
  const version = trim(value);
  if (!ORIZON_SUPPORTED_VERSIONS.includes(version)) {
    throw badRequest("O adapter Orizon/Fature suporta TISS 4.02.00 e 4.03.00 conforme os manuais t\xE9cnicos dispon\xEDveis.");
  }
  return version;
};
var versionToken = (version) => version === "4.03.00" ? "40300" : "40200";
var orizonEndpointPreset = (versionInput, environmentInput, kind) => {
  const version = assertOrizonVersion(versionInput);
  const environment = normalizeOrizonEnvironment(environmentInput);
  const token = versionToken(version);
  const homolog = environment === "HOMOLOG";
  const host = homolog ? "wsp.hom.orizonbrasil.com.br" : "wsp.orizonbrasil.com.br";
  const recursoHost = homolog && version === "4.02.00" ? "wsp-hom.orizonbrasil.com.br" : host;
  const endpoints = {
    lote_guias: `https://${host}:6281/fature/tiss/v${token}/tissLoteGuias`,
    status_protocolo: `https://${host}:6281/fature/tiss/v${token}/tissSolicitacaoStatusProtocolo`,
    cancelamento: `https://${host}:6281/tiss/v${token}/tissCancelaGuia`,
    comprovante: homolog ? `https://${host}:6280/wsGeraPDF/wsGerarProtocolo` : `https://${host}:6290/gerapdf/wsGerarProtocolo`,
    solicitacao_demonstrativo: `https://${host}:6281/fature/tiss/v${token}/tissSolicitaDemonstrativo`,
    recurso_glosa: `https://${recursoHost}:6281/tiss/v${token}/tissEnviaRecursoGlosa`,
    status_recurso_glosa: `https://${recursoHost}:6281/tiss/v${token}/tissSolicitaStatusRecurso`,
    documentos: homolog ? `https://tiss-hml-documentos.orizon.com.br/EnvioDocumentosV${token}.asmx` : `https://tiss-documentos.orizon.com.br/EnvioDocumentosV${token}.asmx`
  };
  return endpoints[kind];
};
var stripXmlText = (value) => value.replace(/<[^>]+>/g, "").trim();
var xmlTagValues = (xml, tag) => {
  const pattern = new RegExp(`<(?:[\\w.-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${tag}>`, "gi");
  return [...String(xml || "").matchAll(pattern)].map((match) => stripXmlText(match[1] || "")).filter(Boolean);
};
var inspectOrizonResourceBatch = (xml) => {
  const source = String(xml || "");
  const resourceCount = [...source.matchAll(/<(?:[\w.-]+:)?recursoGuia\b/gi)].length;
  const lots = [...new Set(xmlTagValues(source, "numeroLote"))];
  return {
    resource_count: resourceCount,
    lotes: lots,
    dentro_limite: resourceCount > 0 && resourceCount <= 100,
    mesmo_lote: lots.length <= 1
  };
};
var assertOrizonResourceBatch = (xml) => {
  const batch = inspectOrizonResourceBatch(xml);
  if (!batch.resource_count) throw badRequest("O XML de recurso Orizon n\xE3o cont\xE9m recursoGuia.");
  if (batch.resource_count > 100) throw badRequest("A Orizon aceita no m\xE1ximo 100 recursos por mensagem RECURSO_GLOSA.");
  if (!batch.mesmo_lote) throw badRequest("As guias do RECURSO_GLOSA Orizon devem pertencer ao mesmo lote de cobran\xE7a.");
  return batch;
};
var extractOrizonFault = (xml) => {
  const source = String(xml || "");
  const code = source.match(/<(?:[\w.-]+:)?tissFault\b[^>]*>\s*([^<]+?)\s*<\/(?:[\w.-]+:)?tissFault>/i)?.[1]?.trim() || "";
  const faultString = source.match(/<(?:[\w.-]+:)?faultstring\b[^>]*>\s*([\s\S]*?)\s*<\/(?:[\w.-]+:)?faultstring>/i)?.[1]?.replace(/<[^>]+>/g, "").trim() || "";
  if (!code && !faultString) return null;
  const labels = {
    SchemaInvalido: "Schema inv\xE1lido",
    DestinatarioInvalido: "Destinat\xE1rio inv\xE1lido",
    RemetenteInvalido: "Remetente inv\xE1lido",
    LoginInvalido: "Login inv\xE1lido",
    VersaoInvalida: "Vers\xE3o inv\xE1lida"
  };
  return {
    code: code || "SOAP_FAULT",
    message: labels[code] || faultString || code,
    faultString
  };
};

// supabase/functions/_shared/tiss.ts
var TISS_SUPPORTED_VERSIONS = [
  "3.05.00",
  "4.00.00",
  "4.00.01",
  "4.01.00",
  "4.02.00",
  "4.03.00"
];
var TISS_DEFAULT_VERSION = "4.03.00";
var normalizeTissVersion = (value) => {
  const raw = String(value || "").trim().replace(/^v/i, "").replaceAll("_", ".");
  const match = raw.match(/^0?([34])\.(\d{2})\.(\d{2})$/);
  if (!match) return null;
  const normalized = `${Number(match[1])}.${match[2]}.${match[3]}`;
  return TISS_SUPPORTED_VERSIONS.includes(normalized) ? normalized : null;
};
var assertTissVersion = (value) => {
  const version = normalizeTissVersion(value);
  if (!version) throw Object.assign(new Error("Vers\xE3o TISS n\xE3o suportada. O MedSync aceita vers\xF5es a partir da 3.05.00 at\xE9 4.03.00."), { status: 400 });
  return version;
};
var escapeXml = (value) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
var rotl = (value, shift) => value << shift | value >>> 32 - shift;
var add = (a, b) => a + b | 0;
var iso88591Bytes = (value) => {
  const bytes = [];
  for (const char of String(value ?? "")) {
    const codePoint = char.codePointAt(0) ?? 0;
    if (codePoint > 255) {
      throw Object.assign(
        new Error(`Conte\xFAdo TISS possui caractere fora do ISO-8859-1: ${JSON.stringify(char)}.`),
        { status: 400 }
      );
    }
    bytes.push(codePoint);
  }
  return Uint8Array.from(bytes);
};
var md5 = (value) => {
  const bytes = iso88591Bytes(value);
  const size = ((bytes.length + 8 >>> 6) + 1) * 16;
  const words = new Uint32Array(size);
  bytes.forEach((byte, index) => {
    words[index >> 2] |= byte << index % 4 * 8;
  });
  words[bytes.length >> 2] |= 128 << bytes.length % 4 * 8;
  words[size - 2] = bytes.length * 8;
  const shifts = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const constants = Array.from({ length: 64 }, (_, index) => Math.floor(Math.abs(Math.sin(index + 1)) * 4294967296) | 0);
  let a0 = 1732584193;
  let b0 = 4023233417 | 0;
  let c0 = 2562383102 | 0;
  let d0 = 271733878;
  for (let block = 0; block < words.length; block += 16) {
    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;
    for (let index = 0; index < 64; index += 1) {
      let f;
      let wordIndex;
      if (index < 16) {
        f = b & c | ~b & d;
        wordIndex = index;
      } else if (index < 32) {
        f = d & b | ~d & c;
        wordIndex = (5 * index + 1) % 16;
      } else if (index < 48) {
        f = b ^ c ^ d;
        wordIndex = (3 * index + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        wordIndex = 7 * index % 16;
      }
      const previousD = d;
      d = c;
      c = b;
      const shift = shifts[Math.floor(index / 16) * 4 + index % 4];
      b = add(b, rotl(add(add(a, f), add(constants[index], words[block + wordIndex])), shift));
      a = previousD;
    }
    a0 = add(a0, a);
    b0 = add(b0, b);
    c0 = add(c0, c);
    d0 = add(d0, d);
  }
  return [a0, b0, c0, d0].map((number) => Array.from({ length: 4 }, (_, index) => (number >>> index * 8 & 255).toString(16).padStart(2, "0")).join("")).join("");
};
var sha256Hex = async (value) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
};
var normalizeDigits = (value) => String(value || "").replace(/\D/g, "");
var normalizeProviderCodeKey = (value) => {
  const digits2 = normalizeDigits(value);
  return digits2.replace(/^0+/, "") || digits2;
};
var configuredProviderCodes = (config) => {
  const items = Array.isArray(config?.prestador_codigos) ? config.prestador_codigos : [];
  const unique = /* @__PURE__ */ new Map();
  for (const item of items) {
    const codigo = String(item?.codigo || "").trim();
    const key = normalizeProviderCodeKey(codigo);
    if (!codigo || !key || item?.ativo === false || unique.has(key)) continue;
    unique.set(key, {
      codigo,
      escopo: String(item?.escopo || "").trim().toUpperCase(),
      descricao: String(item?.descricao || "").trim(),
      ativo: true
    });
  }
  return [...unique.values()];
};
var resolveProviderCode = (config, requested) => {
  const mappings = configuredProviderCodes(config);
  const explicit = String(requested ?? config?._codigo_prestador_resolvido ?? "").trim();
  if (explicit) {
    const key = normalizeProviderCodeKey(explicit);
    const mapped = mappings.find((item) => normalizeProviderCodeKey(item.codigo) === key);
    if (mappings.length && !mapped) {
      throw Object.assign(new Error(`C\xF3digo do prestador ${explicit} n\xE3o est\xE1 configurado para este conv\xEAnio.`), { status: 400 });
    }
    return mapped?.codigo || explicit;
  }
  const legacy = String(config?.codigo_prestador_operadora || "").trim();
  if (legacy) {
    const key = normalizeProviderCodeKey(legacy);
    const mapped = mappings.find((item) => normalizeProviderCodeKey(item.codigo) === key);
    return mapped?.codigo || legacy;
  }
  if (mappings.length === 1) return mappings[0].codigo;
  if (mappings.length > 1) {
    throw Object.assign(new Error("Este conv\xEAnio possui m\xFAltiplos c\xF3digos de prestador. Informe o c\xF3digo da guia/concilia\xE7\xE3o ou o escopo assistencial antes de gerar a mensagem TISS."), { status: 400 });
  }
  return "";
};
var withProviderCode = (config, code) => ({
  ...config,
  _codigo_prestador_resolvido: resolveProviderCode(config, code)
});
var providerIdentityXml = (config) => {
  const code = resolveProviderCode(config);
  const cnpj = normalizeDigits(config?.cnpj_prestador);
  if (code) return { xml: `<tiss:codigoPrestadorNaOperadora>${escapeXml(code)}</tiss:codigoPrestadorNaOperadora>`, values: [code] };
  if (cnpj) return { xml: `<tiss:CNPJ>${escapeXml(cnpj)}</tiss:CNPJ>`, values: [cnpj] };
  throw Object.assign(new Error("Informe o c\xF3digo do prestador na operadora ou o CNPJ do prestador."), { status: 400 });
};
var providerContractXml = (config) => {
  const version = assertTissVersion(config?.versao_padrao || TISS_DEFAULT_VERSION);
  const code = resolveProviderCode(config);
  const cnpj = normalizeDigits(config?.cnpj_prestador);
  let identityXml = "";
  let identityValue = "";
  if (code) {
    identityXml = `<tiss:codigoPrestadorNaOperadora>${escapeXml(code)}</tiss:codigoPrestadorNaOperadora>`;
    identityValue = code;
  } else if (cnpj) {
    identityXml = version.startsWith("3.") ? `<tiss:CNPJ>${escapeXml(cnpj)}</tiss:CNPJ>` : `<tiss:cnpjContratado>${escapeXml(cnpj)}</tiss:cnpjContratado>`;
    identityValue = cnpj;
  } else {
    throw Object.assign(new Error("Informe o c\xF3digo do prestador na operadora ou o CNPJ do prestador."), { status: 400 });
  }
  if (version.startsWith("3.")) {
    const name = String(config?.nome_prestador || "").trim();
    if (!name) throw Object.assign(new Error("Informe o nome/raz\xE3o social do prestador para mensagens TISS 3.05."), { status: 400 });
    return {
      xml: `<tiss:dadosPrestador>${identityXml}<tiss:nomeContratado>${escapeXml(name)}</tiss:nomeContratado></tiss:dadosPrestador>`,
      values: [identityValue, name]
    };
  }
  return {
    xml: `<tiss:dadosPrestador>${identityXml}</tiss:dadosPrestador>`,
    values: [identityValue]
  };
};
var orizonTransmissionKeyHash = (value) => {
  const secret = String(value ?? "").trim();
  if (!secret) throw Object.assign(new Error("Chave de Transmiss\xE3o Orizon n\xE3o configurada."), { status: 400 });
  return /^[a-f0-9]{32}$/i.test(secret) ? secret.toLowerCase() : md5(secret);
};
var buildTissHeader = (config, operatorAns, transactionType) => {
  const version = assertTissVersion(config?.versao_padrao || TISS_DEFAULT_VERSION);
  const origin = providerIdentityXml(config);
  const now = /* @__PURE__ */ new Date();
  const sequence = String(Date.now()).slice(-12);
  const date = now.toISOString().slice(0, 10);
  const time = now.toISOString().slice(11, 19);
  const ans = normalizeDigits(operatorAns);
  if (!ans) throw Object.assign(new Error("Registro ANS da operadora n\xE3o configurado no conv\xEAnio."), { status: 400 });
  let credentialsXml = "";
  let credentialValues = [];
  const authType = String(config?.auth_type || "BASIC").toUpperCase();
  if (isOrizonProvider(config)) {
    assertOrizonVersion(version);
    if (!["BASIC", "CERTIFICATE"].includes(authType)) {
      throw Object.assign(new Error("A integra\xE7\xE3o Orizon/Fature suporta Login + Chave de Transmiss\xE3o ou Certificado Digital."), { status: 400 });
    }
    if (authType === "BASIC") {
      const login = String(config?.login || "").trim();
      if (!login) throw Object.assign(new Error("Login Web Services Orizon n\xE3o configurado."), { status: 400 });
      const keyHash = orizonTransmissionKeyHash(config?.senha);
      credentialsXml = `<tiss:loginSenhaPrestador><tiss:loginPrestador>${escapeXml(login)}</tiss:loginPrestador><tiss:senhaPrestador>${keyHash}</tiss:senhaPrestador></tiss:loginSenhaPrestador>`;
      credentialValues = [login, keyHash];
    }
  } else if (authType === "BASIC") {
    const basicMode = String(config?.basic_auth_mode || "HTTP_BASIC").toUpperCase();
    if (basicMode === "TISS_HEADER" || basicMode === "BOTH") {
      const login = String(config?.login || "").trim();
      const password = String(config?.senha || "").trim();
      if (!login || !password) throw Object.assign(new Error("Login e senha/chave do prestador n\xE3o configurados para o cabe\xE7alho TISS."), { status: 400 });
      credentialsXml = `<tiss:loginSenhaPrestador><tiss:loginPrestador>${escapeXml(login)}</tiss:loginPrestador><tiss:senhaPrestador>${escapeXml(password)}</tiss:senhaPrestador></tiss:loginSenhaPrestador>`;
      credentialValues = [login, password];
    }
  }
  return {
    version,
    sequence,
    date,
    time,
    values: [transactionType, sequence, date, time, ...origin.values, ans, version, ...credentialValues],
    xml: `<tiss:cabecalho><tiss:identificacaoTransacao><tiss:tipoTransacao>${escapeXml(transactionType)}</tiss:tipoTransacao><tiss:sequencialTransacao>${escapeXml(sequence)}</tiss:sequencialTransacao><tiss:dataRegistroTransacao>${date}</tiss:dataRegistroTransacao><tiss:horaRegistroTransacao>${time}</tiss:horaRegistroTransacao></tiss:identificacaoTransacao><tiss:origem><tiss:identificacaoPrestador>${origin.xml}</tiss:identificacaoPrestador></tiss:origem><tiss:destino><tiss:registroANS>${escapeXml(ans)}</tiss:registroANS></tiss:destino><tiss:Padrao>${escapeXml(version)}</tiss:Padrao>${credentialsXml}</tiss:cabecalho>`
  };
};
var buildTissWebServiceEnvelope = ({
  wrapper,
  bodyElement,
  bodyXml,
  bodyValues,
  header
}) => {
  const hashBase = [...header.values, ...bodyValues].map((value) => String(value ?? "")).join("");
  const hash = md5(hashBase);
  return `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas"><soap:Header/><soap:Body><tiss:${wrapper}>${header.xml}<tiss:${bodyElement}>${bodyXml}</tiss:${bodyElement}><tiss:hash>${hash}</tiss:hash></tiss:${wrapper}></soap:Body></soap:Envelope>`;
};
var detectTissVersion = (xml) => {
  const padrao = xml.match(/<(?:[\w.-]+:)?Padrao\b[^>]*>\s*([^<]+?)\s*<\/(?:[\w.-]+:)?Padrao>/i)?.[1];
  const direct = normalizeTissVersion(padrao);
  if (direct) return direct;
  const token = xml.match(/(?:tiss(?:webservices|guias)?v?)0?([34])[_\.](\d{2})[_\.](\d{2})/i);
  return token ? normalizeTissVersion(`${token[1]}.${token[2]}.${token[3]}`) : null;
};
var detectTissMessageType = (xml) => {
  const text = String(xml || "").toLowerCase();
  if (text.includes("demonstrativoanaliseconta")) return "DEMONSTRATIVO_ANALISE_CONTA";
  if (text.includes("demonstrativopagamento")) return "DEMONSTRATIVO_PAGAMENTO";
  if (text.includes("respostarecursoglosa") || text.includes("situacaoprotocolorecurso")) return "RETORNO_RECURSO_GLOSA";
  if (text.includes("recursoglosa")) return "RECURSO_GLOSA";
  if (text.includes("demonstrativoretornows") || text.includes("demonstrativosretorno")) return "DEMONSTRATIVOS_RETORNO";
  return "DESCONHECIDO";
};
var extractXmlTag = (xml, tag) => {
  const pattern = new RegExp(`<[^>]*${tag}[^>]*>(.*?)<\\/[^>]*${tag}>`, "is");
  return xml.match(pattern)?.[1]?.replace(/<[^>]+>/g, "").trim() || "";
};

// supabase/functions/_shared/tissTransport.ts
import forgeImport from "npm:node-forge@1.3.1";

// supabase/functions/_shared/tissSchemaValidation.ts
import {
  XmlDocument,
  XsdValidator,
  xmlRegisterInputProvider
} from "npm:libxml2-wasm@0.7.1";
import { ungzip } from "npm:pako@2.1.0";

// supabase/functions/_shared/tissSchemas401.generated.ts
var TISS_XSD_401_VERSION = "4.01.00";
var TISS_XSD_401_MAIN = "tissWebServicesV4_01_00.xsd";
var TISS_XSD_401_SOURCE_MANIFEST_SHA256 = "20c0e74fb725e469b031e5e84d52d33df99203442677333675948085259342c1";
var TISS_XSD_401_GZIP_BASE64_CHUNKS = Object.freeze({
  "tissV4_01_00.xsd": [
    "H4sIAAAAAAACA81Y3W7bNhS+zoC9A6fdtANs2VkHtIG9Imi8IkDaBFYW7M6gKUYmIJEqSTnJXm+P0os9wF5gh/qlKCmRg2xogRSWeP74ne+cQ2rx/j6J0Z5KxQRfevPpzEOUExEyHi298+By8vbtL+8mc+/9r99/t/hhMkE0ZJqG6I7pHfrj00WQPqD98Ww+Ryqdo1c7rdMT37+7u5viWIs9nhKRvEbbB7TiIfpdUYle3UpKp0JGr9FkYqwqsqMJRhAIV0vPsnD3sxHzj2ezuW9c5XJeIXiCHWF4nkZiP91KP8WhFFT5minlF9ZVpRYOuZj5s3c+yISKRT96SGMZUf0ZJ1SlmNDDXNGYJpTr34RMzugtzmK99L5kOGa3jIYe7PnIQHmzWgd/XaLr8yBAb6YzwH6GJugT5QpH8B8KBboC819FLpJjdbRgSSqkRrw3sMHdFJFdCIJ1nudyZUKEpJNicXqvQs8vfHASZyHtaJlNBhBATK8fUqpu3mxm881sNlLzgzCa989R/Zgx3Kdj+LhSWmY6kxiFGCUFeInBLse1RK1MSA7b0qukjESejaMFaYLLXxwtFP2SQSWUj64JgreU4HgngCmgs/SAEyf1y2sJj5hgUcRp1MlOsNqYa02kVOJQSHyF4U9Spc2TbbqRaFYTxi8JySQwelY7ck2nlbwxfVlZsU3XEtZqr+mF39qE44imLBZRC4/qle9qSHq79EJ1ErCIY8gd7fe48FtJAP/tLC380mBNBqg2xhkAbwhQpwOYoSpqQF2VnLCMuUlt8lc4bnPB2TgL4TdUNjEKjmYfs7rc6pjULLUsWYiGyaa95g+ZKF0wHPcaUnqj6b0W8+NhEyHWeE0jBgUmhowYmWELOyDTUxaMjMVe3607v1uadto7Pm8hgfgzjQRhfdB9jIUaILhblJJBj3g0j+2iLihYqCHoZA3j4KGuMqpQCqWIgJJ1UVec7MOwRa+m+mvx3sis1x8E1zVWlYd7eGUmPtpiVTUvvaljPLd9Wum10tEx25Oobq6eAMkCJMdIqBZuwyDJkmSnnwOHXvaKxbJ2JzuUYyHExLg4mBuoVHxy49auTxDjt3CQwBKRf0IWiWYRomk0D6eQPblGJD/fwdAGHqe3tYcqHwgSYib2mPj/5+yaQ1en7ZojcgOHowFTjvGA8h0eQreR6O097bbXHXQG+p8O/GefJDG6vFqtT88u16dlZaGr9Sq4Nm8cw8PjsecMUh6eLLg7qSN0y8wLcSE0dVDprI5oy5bOKaf3wlE6pCT7T4UrKYUTZyI025ejY3DYpVJoQUQs1p0IW8aweWfJvBxxLWjAPgBSTbsh0EupUbiHNBEcag0bKNSaaiG5u7WWTC0ywrhiOiuaU4mhY7hnvddq+0KQMx24mgoewsUTIyViRpjGf38VRdMSBK6zORToFdHJphQAT4aPr+ue5ISLM9ga+9NEFFC5Z0SogYBPG8mDgGjpvYjlHAco21UMPXPLYhbikH4zxQOkZFvhxNYyQ+21dS7+opUD9j5gaMAxNrfNbs246+NaldESScbLadpr1V4/IJGPlngh8thh15RKfudmcFWCg4QZcFAWb6ZwwzYfIiZPtZgzQbL8h/rGWFQH1gu3Ffaz6WPL/xfDupnNxVnKmt5jh3XPrf7JYR1Dz8s/tbSBSzYRvBw9oI2VfO6pvsE32kzVq6EsznrHyvDkCRrVQ10FGutMDY2hesQHrsahfq6s0eM2+CGpAzwUQQ0PEXuAtVRGeYFWkd8PRrfrm1JhlHUy2IUNDcsePB4S0rTXc7iySt6F",
    "I9lsKacQIMOSPaMfD/ZhE3DZpp/D+yIlj/T5g/n4vKZP+Z612n070+5q7/3msYbZ7V7Vl8MRn992WO2qiKABMB6NulMtyq/18PNfW+t38AQZAAA="
  ],
  "tissSimpleTypesV4_01_00.xsd": [
    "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"
  ],
  "tissComplexTypesV4_01_00.xsd": [
    "H4sIAAAAAAACA+0923LbOJbP2ar9B62fZh4cyYnTt0pmyrHijKfSscdyUvuWgihYRhdFKATpuOf39ku2+mF/YwHwBpK4EqBsdzQ11eWIxCFwcHBuOJfXf7/fxJM7mBKEkzcHR89nBxOYRHiFkvWbg/PFxeFPP736+fDo4O9/+8//eP1fh4cTuEIZXE2+oex28t+/flhsf5/cvZgdHU3I9mjyl9ss2/4ynX779u05iDN8B55HePPXyfL3ybtkNflEYDr5y00K4XOcrv86OTysoM7hDUrQ//2BJytMJhna0v/SkdsY3tO/DieXYJXSh9fni0U5ikS3cAMmdPoJeXMgfPfbSwZ8+mI2O5qyCfL3DooXfwGdl+m/n6/x3fNlOt3ST2BIphkiZFpAJweTDKRrmH0EG0i2IIJug2EMNzDJznC6oQsEeZy9OfiagxjdILg6oKt4xhb/+d3V4n8uirUdP5/RPZjRFV9TSKcFBq5/30Ly+fjL7OjLbMZX/+w1SqI4X8FJ8a0POAIZ30E2gQViw1qjnt+T1cHUOPJ9joBsTNRMZJJQXLw5iLIvIKGbcwqWMALxLebLefaawK85JSDI//XsdYmBclAK14hkKT75uKCYpcDeHFAc/kKyL+KTqXRskm9gitkET9h3O+MzeJ/hFzPj2Ct4A1M6PwRWYCCIiy1MwQqnqvGTDUouoihPKaWpoK1ABhY4RhHKQAS6i2FPFQMJTG59P3ySZzhF/1Z9WAbm9VTc19dTgR4M9HEFI7hEbAYVhYAkwRmnuXKGKxzl7IXitwmkdJBneQomlEhTGKElYwrsrwoQe5BvJjHOIPuTf4dwxrFN6Wi2OZC8nrbhFsvofFxPrkl6meIMRzhuLUOC/aMXGny/S+4QlhGtZp8LcvtAV+j0OZ8DtqJ4I5cVAsXhdC8jnGQpYE/m7DUFiK8ZXyY5jSkzjzDpzIEviv7+UjEctAcX77SIq/ypu2/8rVuMhH9LYV9c/vquvbDNF9CcBv54qgfxrxxtENYAKV8wgLkCKy2U4rkByAJlOXv5nOILgZieXHBfndyj2eygGS1Fovj7Kd1fCl18RD95T39jisFkCUg9T/xF+vHWUMkGSZeR4A18CxMq/CmMFEnP1o8zEQ8qKAvMZmEBS8ola8BT6bxfT2tUtJA3VWKvxyJrQMXMG7qdtgm3NwMJpA6UDjbwkmpZdxLuzjHwajYLyOEbgi3Ygg1TrQWplNfsWBCDnHBt4BSvPlO9bNVF24qdStkrFrAjBcyai48qssfQHIrlrOBCAiuw7tAseHEyv3YjrFAamgHrjwzPT4C0fUnhnLLZNOEf/XMQxJ4EnLlBaTUtqBafWwkctKJ/U4s7Eod3Jk2/saZ00hizGhVZpWNQGEvhkU5P5nBOa5XaStcehLj+hKzPzSlIM4hSN8oFVA1aFWbS1ccOpRG0+QhUmGUen3O2UZ1Bwu8WNNlsNT3ssn1ieuwPx29RAtLfFRCZNyqFGWIMg1C43Dn2B2aemRn9vxRhTlqsHNs9g604RK+s1p1BuvcU928RnUnGTCz7BRf+pGHkxSgV/ApXFOFXkOQbSxM/z1BMTzM16hNmy29wQhjBoztcmPP/GyPCLXsOP4QhX1vTWp1TaVYX42tngLMHQDVSIzXex5jIx1G8bzBDFn/FTvcrbTUpPHY0OTNtnqqcCzEDwn2Enc+KlmeeLHGerEoHp70B72kmBJf/AVS7Lj9RsJMAdnF5ip/5cXM59XILH5+BTEO9/ZG3FN2qkbd8K+yQzr5yhjaKz1sCYR+UAnGZiXDqGFFZ",
    "n0n54VBTWXlYu99Qn1MJ0mBG1RhIChj2R1XtKZI6dHrng7+CQHxOJZLC+Xfc9rlIdvsKgtioZEtHb1McwVXfTUu3R3zUUs2kgNYpyC/pkaHku5UozdVjnTOpA/EOxDg9T25wuulofGxhMEIbEP90+EIL42u2encPozzrX16UEH4+PDbP4pKhgpDB0+BAPqAl56nDQFSixPq0tN1xCmemtduRr6D8uNX05QprD0KpsBa/27oWVZ7ZnqtQDkMOQOJoZIIo/P+uL65PzheT+cnk/afzk4laDrUPQJe5Nbg/mrWQrydgLzAVCXsBkYqDDgQFlxji6rXfxGpjLiaXVxfXF6cXHy7q3dFujVJZ7eNEvzmegKrt8QSjVqQtdmmwVSTa7wUk0c3fd6WgNa713I96ffXoWOWR2d7IfQp05OnlmWpUsv1NPezj5T9rVAgrYHTY8NrKhLRQdSV6rvLjHS1X+IqwLWU4xKCd+Ui/LneItO5kAu3WwO0aul+dm6XhiPc8A/To3SDCrs5AbO+CotMTB7rc5fW2KyEwvsUqcFRmS1/RemsMMAX3jRzMp7POFD6pjufp24tF513+k8/epCyGC1+scBOUod0NzkdPi1FGhalniZCIqv1yH/GxF41xL2rhd5qLTiSbJQ30yvg4ggaGdNgYDvYy2U8Ue0hgV/Woa5Axp9O8xJ48zOH7djP1rZNLsAY9S7i0UJpne01bqmkPZ0hFzCZ3V1OKajnxLPjSFhLFKXulPGQgZtFyrqNITqmVTY3qAemWEm0sh3CshMDvJx1DvEgnCo45tdhP09GwXkRSWd0TPo7liKJsx9G1bTHqFJVDFTYt+zPef1HFVaPLSqIqN1Tz0rkI/bF/BTOcJthswNE/CVjDzbs01V3VqDQk4ZMnVJNEhKvmoBseqHlRkIgvZzbfkQqH3kd6YsIKZKlYtgDjNuDilRivETBcWc2VGzJQ4rfCAVQkKzkwYQJmPVVKqcu7GChENhiPsQ4gUw+UAEr1of1ce3WzkO2j00USMUHQXYwMkfzNQR/CNMQIE6vb8CbefQvof0g5nufCwP71+LY6Znb34hqupTjqPocrzJGwz44IQL4WqjBlEgivsMUlWTcIXW53ynivzfUW+yjM+A1bZ6j4ZNoOQ+6GxdtdF/iHIcuk1ROnrZrXkjD3pXasXy7cfe+DdsMYEVgnmGQsIMlCgc2othuDuTCoc3b5cyK+MNU41BWAaueTyWNlGH/0ys971UC/SCKuC0XWriv11KxjQ4Xvn57PO5huP+yFcookqUIjP6dI6oFoPZKPvkFJGQDbGds8uGbnXQcDRnjd/TL7yYiPfyCyBVm1JdLY1pmd8xklN1RpjeEdSDJInEANNF8I44R2TnaUrIpIye7mwyXKcOnvPa9fUgduzsUBOmDX9GXjqVueplpfsdQ5JBnVc00Pw2iK14BUEmMFiIN3+Q7cwdjeudyyTGzDV3ohInNMepRWouJHpSsnT/iRYqGcq25EQ/uZYg8QOFlRImZGkyRepvdYcejTKoBI4Ybx2kn6rTVaooJ5XPG80t14VYZFUj/+xKS7khEr1mctiRzDpwfcMg8JsVbESvjnGj6JyPcKsUCL2ABx5/3jRrZUCqt0dFMeQeFuIx/hmtkdXfrzMT8KyA1gTfCnNtxzR3cRazaXFpczuCGqTHuec08nz//kUAIE4Icp/ECXU0bz+CWOVnBCpIUNd3zj5W8wY4UFGLI7NN5+NrWJGnIKFVLeRVeSdmAqhHE43rLk9nJduuPY8Vv06IlDaKYRxB4vMKoOGFOHd3YA",
    "/ZaTghkzVqG171k6tj5Qli/0JOrF6fQ4oXkmF5eLBFSw2LRcEsQDRKBKl1aGqA8LSjf62ypxIgnYrx9V98pFIpNhOxpw56wigA4mC4LnMHEon1w7LM3ZI8dj63vsRm+UcOvqmnL6uBg6OAqEw5DQsRSCr8hrxTYZBR+/VCprzLQkH/sDc1B/FhnoeU0bWnruZeBeBgaXgU9VRl01H5NdoX9Rvze1h86Ekg104b298NqB8Gp5pz5TBsKOjp2v0btsl5ObaliQv71/p/YLPKyfZ++WGcXX92epSHLDKn6xi3yuABlDLXx0v9a1wKfCGV9/2Spdx1Z/blVACa7Rsrydjr+/hcQ252o/m/5N5Y51riYmTqN9qekazl1Papi1wrFNx8Ri3M3ovJ7xr/5nBymgXVBclQ4YGGFOlfCKqtiBi6OLIS890gJvXDPvlw2ofzajzS0TYoxkiEe1oe5aa5/L8UMr8T+12e0kLDfZzf1mAH5Uel/Ecl6DmBErBlwiYIUfDRfaDibaXhQsR1CLc8tCYFsvjMTVeC5WhWsQKBZOOCU7KADhxCiD8cqR2GV4jjkC/T18BQxXXj6YD+9L4Y5XCjdU/UVTlSGr+JdYWc6EzqXxG9kluDbZjYFDFnrpt2PHK+iqMpES7Wxvwi1U/EL9geEOW2VJdEVF9FZ0XlWhCXdEllwwyaiAXLbKWMmwZBaEalE4DpmYSy1dKopzKZOA9WJDIzjkokMFSV7cXV3bfcQAex+BUzSYeHJSJyRLL1NCvwixY45tN6xZuoaJl598XFy8v9D3wlzNhzGwFKjjqUcTA80XxnS4BCs4yO+Ez8CShcAnWTfpoffU2mz8mq2a2HVjiQA1BxfRqYqyd5pVVUrda1Y1kIFlCCXiNqydGVK0BhasD26N7VY82lc72ltljlbZburF7++dH8G98x87v3fe29h7G1ttY4tcfW9p7y3tsVWJVtSmfWGPquEFYA0vNPHGwVpdDK5QyEpjlMUaLsE6c7o60EUMS+L2rLWoFK171eT1g8ssMPNBsy3T70swTWiEiWiqpqbDSEMTgiTMpgjfllZpSvtvTK3AdetIiYD8QpI+N0LetlapyACJZ+XJIr2cKU8gCKhrcA/ISZyvc4iCAPyValx0coGA8RyYcIjrdlwdCuc9VQUInxzVIcMslZPUe6gsfOidjtKiXdsuhuPQ757ovhOiu6VmYgYJbArE2AWRy+vJdEr4TDVlRJivPeJmZ9d5WZcZqZ97rI9DePc1R1tos66mUYu8f4vSL9Kq7D08KmlwrfjB1eK9Ey2q0utO2WFVBfXvu7C6QJy27N5EoJZuvD257snVnVxZN10mlU5RFNtFLDEPHzYU51HUFpJXFbpmAPn3fVbCjKZWQ1hjym+R6zahpvmmV3KTFxwt/64DOAOY5t0ipUN6MD5AAwJ+s57cIdlIq9y77jirm3QWY3p9vlh4cDMOo9AtyZiXwOu8Yxq24gDHDMKtbPgHWps0P/Rxx2cyTsGDHvbs4nGxC8A2hZzGKKGixCcRgAPqWoDMIyU0EeePp1oI/8rRBmENjPIFPZSi+YAaSPF8utMjIHpALchQKAhgqgOgKukoawCjrTUzaF14u4HWodftKvA9arGut8jUT3nYTpg+WnRRn6rLA5t10aUErI5PgY0oWwbvgTymKKc7oOvh8cJQW5uR+VuQBkhY49rNp4SKiH7UwaB4KfGe2x3aTqN01FPn1OQy+2EHJqdGJ5lTiQ2JZbHW4t0Repg790OWl7Gu5tcOCWyvU9NMKr1jErW+MieaU9bcq3Po",
    "aqiIruczSqI87pv3zcIethtT3SjBWijYFufvpbGnG6DqttV5KIewBImqRrlVjNhaVjS3kD52V7Up7yNzesuw48D+/PalaN1nH5J3BiR9rtxvpJ01Wh8l2s0KHobPyl133qofbbwQdmu5xJx21i1lh7kRB9wPsxLtyYL3y7MgI/72sKBO3pNPO/TlC79NbLiwENVsYyY6CZkA8etKvUsZaG7qotaAUEaFm0D4BakPjS23KnHnH9mvzNj/fL44cYk5lZ7TK3ijt2B+sI1Urs3as5wSJE6kgrQ4LHYg99WcJeyh0+vwkfcjUFllvTQPb7xYq3kF2V/zZjLSDjMGsaYMrqyC5g3uECMEv8YymmTUESUJd/uxr+mbKnVG3VKd4Dxhseldurzl2oIFj2AvnqFkOIAAMtC+fYbNhJozU22fIkfq58NjTT8O1rhX0ohjDqsnNs0JYER3BzQuqM5x6T22la5m74hJn3Yd6WBM26ziBlBpdwVXOQ98oXyYfl6xmpch/RvGMPjHrS3yAKArqsAAlxRZY9TCXBJ3JMYayUdV82gNS4sfgwUo8GmcgajXyIr/ZMMOMhbeESm9mpYwPi0CKMWSiQwBc5aC5Kuyk7ctKCDV0JvMMbv0c1MlkOBntXCtWWptT1OkPpCGFUBw+jbCSq0lwqMSjgN00+/HKg139s+TbK+Ij6mImzmA0ZH0iDXnJ8pcxJhtm5SrYPfX1TdbpCTO5iHdODVT+AdOcMrabN7tecOeN3xnvGHbRE4jMgI/qALpKfVuJaUzuokg1sH1Pv0+PKLsPQLtfZp3qILudTHvP850SNXHzRti8cOF4ztF5EuD8tUx+Q8sVhZgtVc29wLlexMosEi/YsSv1Pt4ctbIyf+KWnQWB3Kn9xHB7vSHIqmIqZlDutW38GDkAhcNWanGm/tBrTut0QJfSRMhMNs3wDZUuZmAaStl3UkH9IcIQq2Ly5Net7wB9w0NNGXSj2M1zgaitDVbN+HGGJOwgywCnt5gX9Zk0hTDWYFJnVBD/8aV8suzayZV/ZMiHyRYQRznoD+eJFTsiWcaGl/JgiUJUXEqUXtY2RX5O8I2H81mhlQToeitPOtE+pI1TEU+jPwta6jSPB3ZO7sl7q5ccqyt/MDCSZ4zNrj2kQcLty4AreWmVUHl8BpasQCnol7OjIxnUMoqOrE/NmVxkQkM2mrYhwzXys0NRkHaLa+LhY2un9e7D5dl4O0ujnk760nm+ZF0vxu18WfQFE/DyIKfqshLzncD7/ITaIq129Rbx00JvR9t9rs/dw+2v+1W6377K+hvrUz73bQytqMQzxU6FBCYSEuBqtQHgpcpNYCEwgI4aGEB80mw7uDqcyBd6xsoKkQHIJpYaFw6xB9QnC9JgpdQl0ZpEtE/CVjDzbs01WlbD2QAOdfK2JP6oyd1Qc31pfde/xhJiZWnRfli3VpHpTFJLzuiVFn4wizi5TWTdVKeR7L2tCrr8QN1kofWlLs479+Cm+bP8TSGQ1+onKI6+r0SKn0ov+Wk4GAsUU3Lfl7NZiGd5l8zbqLLCam5/rFqvNACpDTsmZPTB+FuNcPH6MYqyxr2A8ETRCt2wkLmAwSgpAK4XXTbpQfhfdN6w3gAzMfgfS6vdiBEJ4dscySpfpHsrlexcxURxRVTVsRc6ESCbvAZ2lg3StW1S5PwE3OtnwGJRFadO2SHxSfHSDPcKtnomTpUy9iJQ9GKI0BCkulcd+nS5VzzWw+V6Fa1cTOwB8k56QvIkF3QBobV+ctovGT1fVT9u1Tl1dQ3T4aN8K1Onjb6qXB1",
    "rKlR4mYi9LlN3/mr9n3VrwyuRpKqnJoPuEKVPeOzSLTEZZ/3RiMZbY397/XvjMSu81f8fe/14U2eqCvpuPdGc8OBwgEQApHCwjoX72KrXeE1f4QWnp93MRV2SxQX1SCMRKOoO6lY6gNtSIHT9srasKD4LBQqxeKdGhQWs5OhcF2yg2Y2mrHymKQGgrZPkABHdCMOtfCGuFi8vCwBHC3DfS2e7pYwHhftLlQxS767UcFxQiMpBznWSA6heDlxD9+TzqReUcf86fWvdXaBKGwMx9rDHa+ZBg+CUaB2k5xEvfyafodazQwuLhcJi6XnUFTei6DVkFsExAwiTkD4+yMg2woPvj6P0IVWHP0kYY6NozU+wqErau/xg+I7Ay31jXLYBD/tU+03Hopf2/h6h7h4jexawWS77DrEPrOT/b3uc3NvJjZQfmwVtK2Z/zAHs08KsKU7ebgjOVi27yCHsU91/iC3Bgq+1K1gZXcJ6+6lDiEatdLRexaDxOPukpor4+6kKeAzsqdRKBV0zlqjJTInmfwlI8BFUYZfA616wwiKUjBd3dowOfEt29nJW0Ir5zjArO1b7ONuafW9OTZGv7ajlUyeBlngkzRozgZVLNhMii7ebu+Ewr2nR9sue1jXoe/l4A59FkpT4SHVb3vR3smuIy0TOmNUBCn/hee8fjLCrlUjeTfbeiW9ohWtpzvnmU3UdUsxKw9ZMYSVCxHcWvcsmAHhZLIERGAlAijup6zpuAfElZ7nmK4KPFy3SSGfcCg9czF8mlL8Mjoika0JwDSNDyCJpJ1COg8NhfrkhRG1VvU4d7pCqQan9ubE6ppZ3pdb4mW2HPoBLbnW440LduGEkijOkezCSUc8kF08zMvIZruK5cb7AvvuJ6YAZntINpasG7QQdm0BrUavm4XNGszAfyt9F+xnTQugTP7ZqgmQ+FjpM7yCNzDlFq/W4LVyfHYnwxj8D8dvUQLS31WFZNBWuYj2s2nAeJTxzlpx+7g/bI/wsDVphb2S0vqBY9AYfRrdwg2gf/4/Q+ihLhIBAQA="
  ],
  "tissGuiasV4_01_00.xsd": [
    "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"
  ],
  "tissWebServicesV4_01_00.xsd": [
    "H4sIAAAAAAACA+2b3W7bNhTHrzNg78DpKgFiy1k7oAvsFVnSFgHSJZiCdncBTTE2AYlUSMrJ+rZDL4a9xUjqi6LpNraDVc50E8QUz+Hh4U9/kRQ1fv2QJmCBuSCMToKj4SgAmCIWEzqbBOfR5eDVq59+HhwFr3/5/rvxD4MBuD6PImPwmYGXw5GyGIEBeI+pgDP1B+SSJOQTjKEAlAnwEU9BhPmCICzAYKC9CDTHKQSqYSomwVzK7DgM7+/vh/cvhozPwh9Ho6Pwj/cXkakXFBWPoVNZ/R7O2GI45WEGY86wCCURIiy8iwBIyGdY/gZTLDKI8HrGOMEppvIt4+kZvoV5IifBXQ4TcktwHKhe7I0JRUkeY1DYXDAEpcmhdnTK0izBD9d/Zlh8eHkzOroZjYYPIg7Cr5q+ywlc1yYiurlNWvNUL7sOqMrcJECQIpxAHdXHyHR8bwwpZdI4Mb/3xjFDubYpysAVx0LCmHEgWEIQkRCUbnQlBlQsM+VvHLbtjO/QcT5GTSrL1gS+yxWj5c/lgKcYwWTOFAHKZhKosT6uC6+5+gkRZEVnfeZ1f1sO5I0O+dTqxioPcyjmlamQXN1Iq2pGZEahzDm2W7IKU0IvEcq5An/U+FA3oeMHCkGMDTwjM5XtxPbnuej4NXel9hy2MjsOndSPw7JZDyYcIzJlp+vDcplhrlGBQEGTMarYgDU2f382sOwMPEtZcBBavt4zZCWfpTklSCf4V0zxrUIAcsIeS1KjOpguCASE3ir1NgwJNuVYFUjMqS4IYaI0SZE0Ldv5S7XTTTny56TNVXozta6dNibPBi/t9QllqsnQVjJlERbvJl5L+fAL1jMk6iloSpjEZrq2qURpB9UDTSigWEVZJ2Gpu+uqjw7/Ql3s4bBCyDiTDLGE/Y4RnhIzeVlfbQpOal8aFt74A3qVZeDpqrpUkRo8lrSldbWHp32rKW6UT/YuYQJuJTCqXQ2NdmbERjvsrMCUvfasvcorPSuPEJoyV0+vN3g3SOJLqVgtPlWFnqkmhGoBrlJ8hlNGVcfVYC5UriTjdIMlWb0RFNvuCp6MS/1vBmfFIr+bj7OvJMUhrNXRqDHtObNCiLeAyxWtli/R4gnsQ/kPeDE66CRX8ZowVVV6kLz35hVnCMfrTbg9QgVzlWXyqVrdZ5ZXsB9l0cnZ9SE4r9f8gOW6DudstrwhcNB1PbNz5qC3qlZPnxVCycqG9Hk3l77An8YPxvLQIszBr5vArUiTCxyRua5y0tTuYfPftpEazFxYidpC74TxZVBTAxMb6CwGu65gS6lwqLLYqyZjhUnPlp3Q5XtvCxFrkOo8SB7N6VVpK1W6qvYQnkaTKm/74mA3pKjuvwNS3ZPIteh58tyRa2Pk0yHty8yjND47wJLb9xVa1FzvybH2Q8305U2CZ2RKEhLDGG8hQdj2owACGUREGeBOkuPpu8NOqz8fMCe3BPXHUNp7x0o2FAYbEeRTH3P4ZNdI8mZhaRPdV+fpWBLP40XeCcUPG59ico7C3eUkJewQKMgIAxiwLMWdfZdnOu6uw3RZ/w7vEe/w1sLm8W/wmABmDMSO4lRe90RgCueMoOa36yYtjqmnbzh3wUyZ3ls3b9vrIDwP2FUD5cPcqmO5VGC0glwCxZRZrPRaumKJtd0JiS+tMnfmRffqZaf/vXe/+txs9bnxgQrfInQXOVuRkBUzwraM/j+J0h9LmU9v9GY6hdY3UyPzzdTAw51+eLOzcvgb2v7jwS6iuCyjcBeQrRBFP8hrD3JxqLpJ4bcaZmtaWAfzjadXbmq8",
    "x9E98PWzqo0fdforwLf6A8eNMaw92MELedOUh+uHOS6/xVT//gtwipwZpDoAAA=="
  ],
  "tissAssinaturaDigital_v1.01.xsd": [
    "H4sIAAAAAAACA7WSwU7cMBCGzyDxDlP3UpAcZ1tVKqsEpFJVQqIV0nLg6o1ng6vEk3ocdvs8fZS+GE68itjSloJETo7n+2fmH09xumkbuEXPllwpZlkuAF1Fxrq6FH1YyQ/i9ORgv3glJRw9/ZPynhgAFtUNtho67TVoZut06L1muP5yAfCAH8FgPRiECuNpZSttiMFQjBj/6yfBm+v3+fEh/EF9fnYpP8bktgEJl56+YSC4Ol8sfiefb2prZ0V+dLCw9WgIeUIKTkgcs+NS3ITQzZVar9fZ+l1GvlZv83ymojilEgmcm7+xucqPVWQM2/q1gKB9jeGrbpE7XeH/ibDBFl34TL79hCvdN6EU33vdxPGiEaBD8HbZB9wBencPmRYmz2biJJl9WaOJdjzbwbXjrKbbbOnVsA+ErIJlVqkX/vd8HhU/MqfdIRzs7xW27cgHcE97jlTvgiodxnTbiKzIo0zBbMNGqLFGRW3X4ObqR4djoVJMWzc2MRFn5ELsfrzbK3ATf4Z2Yak5igzPJ92QS4BKavVQPt0N4PDU2xHF4x2GDdSkQAQAAA=="
  ],
  "xmldsig-core-schema.xsd": [
    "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"
  ]
});
var TISS_XSD_401_SHA256 = Object.freeze({
  "tissV4_01_00.xsd": "3293d4a0b0e053b89c1b6eebe57f282c217dfbac3fa6e74848f07717639258f1",
  "tissSimpleTypesV4_01_00.xsd": "54f3bfdc387d24539674e4bbb64c32a5cb7ebd6a7509f79ed385566e673c1309",
  "tissComplexTypesV4_01_00.xsd": "98a7626e341f5ebc7ec0da2bc8252cdc32879faa58376dfd3c62d62610319ef1",
  "tissGuiasV4_01_00.xsd": "0546c15b0f100ae9a1f1d0e840ed0e5e602ae9dff415dcf86f814745f2823cb1",
  "tissWebServicesV4_01_00.xsd": "d470cdf1b492673b00b2c9b684383496b5ca63988b0881b0f9068cdbd3771f38",
  "tissAssinaturaDigital_v1.01.xsd": "8567690a0eb05b9681fdc575ca7c867f75bf5cb33573175b8d333617ef035221",
  "xmldsig-core-schema.xsd": "b6388292d746c6cc8f932ce3b6bf7c7fc0bf6cba58ec385b38988887bcf5fdbb"
});

// supabase/functions/_shared/tissSchemaValidation.ts
var TISS_NAMESPACE = "http://www.ans.gov.br/padroes/tiss/schemas";
var trim2 = (value) => String(value ?? "").trim();
var schemaNames = new Set(Object.keys(TISS_XSD_401_GZIP_BASE64_CHUNKS));
var schemaBytes = /* @__PURE__ */ new Map();
var fileDescriptors = /* @__PURE__ */ new Map();
var nextDescriptor = 1;
var inputProviderReady = false;
var validator401 = null;
var decodeBase64 = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
var basename = (value) => {
  const clean = String(value || "").split(/[?#]/, 1)[0].replaceAll("\\", "/");
  const encoded = clean.slice(clean.lastIndexOf("/") + 1);
  try {
    return decodeURIComponent(encoded);
  } catch {
    return encoded;
  }
};
var bytesForSchema = (name) => {
  const file = basename(name);
  if (!schemaNames.has(file)) return null;
  const cached = schemaBytes.get(file);
  if (cached) return cached;
  const encoded = TISS_XSD_401_GZIP_BASE64_CHUNKS[file].join("");
  const bytes = ungzip(decodeBase64(encoded));
  schemaBytes.set(file, bytes);
  return bytes;
};
var ensureInputProvider = () => {
  if (inputProviderReady) return;
  const provider = {
    match: (filename) => Boolean(bytesForSchema(filename)),
    open: (filename) => {
      const bytes = bytesForSchema(filename);
      if (!bytes) return void 0;
      const descriptor = nextDescriptor++;
      fileDescriptors.set(descriptor, { bytes, offset: 0 });
      return descriptor;
    },
    read: (descriptor, buffer) => {
      const state = fileDescriptors.get(descriptor);
      if (!state) return -1;
      if (state.offset >= state.bytes.byteLength) return 0;
      const length = Math.min(buffer.byteLength, state.bytes.byteLength - state.offset);
      buffer.set(state.bytes.subarray(state.offset, state.offset + length));
      state.offset += length;
      return length;
    },
    close: (descriptor) => fileDescriptors.delete(descriptor)
  };
  if (!xmlRegisterInputProvider(provider)) {
    throw new Error("N\xE3o foi poss\xEDvel registrar o provedor local dos schemas TISS 4.01.00.");
  }
  inputProviderReady = true;
};
var getValidator401 = () => {
  if (validator401) return validator401;
  ensureInputProvider();
  const main = bytesForSchema(TISS_XSD_401_MAIN);
  if (!main) throw new Error("Schema principal TISS 4.01.00 n\xE3o dispon\xEDvel no bundle runtime.");
  const schemaDocument = XmlDocument.fromBuffer(main, {
    url: `tiss://medsync/${TISS_XSD_401_VERSION}/${TISS_XSD_401_MAIN}`
  });
  try {
    validator401 = XsdValidator.fromDoc(schemaDocument);
    return validator401;
  } finally {
    schemaDocument.dispose();
  }
};
var normalizeVersion = (value) => {
  const raw = trim2(value).replace(/^v/i, "").replaceAll("_", ".");
  const match = raw.match(/^0?([34])\.(\d{2})\.(\d{2})$/);
  return match ? `${Number(match[1])}.${match[2]}.${match[3]}` : "";
};
var detectPayloadVersion = (xml) => {
  const padrao = xml.match(/<(?:[\w.-]+:)?Padrao\b[^>]*>\s*([^<]+?)\s*<\/(?:[\w.-]+:)?Padrao>/i)?.[1];
  return normalizeVersion(padrao);
};
var escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var ensureTissNamespaceOnRoot = (xml) => {
  const open = xml.match(/^\s*(?:<\?xml[^>]*>\s*)?<([\w.-]+):([\w.-]+)\b[^>]*>/i);
  if (!open) return xml;
  const [tag, prefix] = open;
  if (new RegExp(`\\bxmlns:${escapeRegex(prefix)}\\s*=`, "i").test(tag)) return xml;
  const position = tag.indexOf(">");
  if (position < 0) return xml;
  const replacement = `${tag.slice(0, position)} xmlns:${prefix}="${TISS_NAMESPACE}"${tag.slice(position)}`;
  return xml.replace(tag, replacement);
};
var extractSoapPayload = (xml) => {
  const bodyMatch = xml.match(/<(?:[\w.-]+:)?Body\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?Body\s*>/i);
  if (!bodyMatch) return xml.trim();
  let content = bodyMatch[1].trim();
  content = content.replace(/^<!--[^]*?-->\s*/, "").trim();
  const open = content.match(/^<((?:[\w.-]+:)?[\w.-]+)\b[^>]*>/);
  if (!open) throw new HttpError(400, "Envelope SOAP TISS sem payload XML no Body.");
  const qualifiedName = open[1];
  const closing = new RegExp(`</${escapeRegex(qualifiedName)}s*>`, "ig");
  let last = null;
  for (let match = closing.exec(content); match; match = closing.exec(content)) last = match;
  if (!last) throw new HttpError(400, "Payload TISS no SOAP Body n\xE3o possui fechamento XML v\xE1lido.");
  const payload = content.slice(0, last.index + last[0].length);
  return ensureTissNamespaceOnRoot(payload);
};
var validationLocation = (error) => {
  const details = Array.isArray(error?.details) ? error.details : [];
  const first2 = details[0] || {};
  const line = Number(first2?.line || 0);
  const xpath = trim2(first2?.xpath);
  if (line > 0 && xpath) return ` (linha ${line}, elemento ${xpath})`;
  if (line > 0) return ` (linha ${line})`;
  if (xpath) return ` (elemento ${xpath})`;
  return "";
};
var validateTiss401Payload = (xml) => {
  const raw = trim2(xml);
  if (!raw.startsWith("<")) throw new HttpError(400, "Payload TISS n\xE3o \xE9 um XML v\xE1lido para valida\xE7\xE3o XSD.");
  const payload = extractSoapPayload(raw);
  const root = payload.match(/^\s*(?:<\?xml[^>]*>\s*)?<((?:[\w.-]+:)?[\w.-]+)/i)?.[1] || null;
  const document = XmlDocument.fromString(payload);
  try {
    getValidator401().validate(document);
  } catch (error) {
    const location = validationLocation(error);
    throw new HttpError(
      400,
      `XML TISS 4.01.00 inv\xE1lido conforme o XSD oficial da ANS${location}. Corrija a estrutura antes do envio.`
    );
  } finally {
    document.dispose();
  }
  return {
    validated: true,
    version: TISS_XSD_401_VERSION,
    schema: TISS_XSD_401_MAIN,
    source_manifest_sha256: TISS_XSD_401_SOURCE_MANIFEST_SHA256,
    root
  };
};
var assertTissPayloadBeforeTransport = (config, xml) => {
  const configuredVersion = normalizeVersion(config?.versao_padrao);
  const detectedVersion = detectPayloadVersion(xml);
  if (configuredVersion && detectedVersion && configuredVersion !== detectedVersion) {
    throw new HttpError(
      400,
      `XML TISS ${detectedVersion} incompat\xEDvel com a integra\xE7\xE3o configurada em ${configuredVersion}.`
    );
  }
  const effectiveVersion = detectedVersion || configuredVersion;
  if (effectiveVersion !== TISS_XSD_401_VERSION) {
    return {
      validated: false,
      version: effectiveVersion,
      schema: null,
      source_manifest_sha256: null,
      root: null
    };
  }
  return validateTiss401Payload(xml);
};

// supabase/functions/_shared/tissTransport.ts
var forge = forgeImport?.default || forgeImport;
var trim3 = (value) => String(value ?? "").trim();
var tokenCache = /* @__PURE__ */ new Map();
var assertHttpsOrRelative = (value, label) => {
  const text = trim3(value);
  if (!text) return "";
  if (text.startsWith("/")) return text;
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new HttpError(400, `${label} inv\xE1lido.`);
  }
  if (url.protocol !== "https:") throw new HttpError(400, `${label} deve usar HTTPS.`);
  return url.toString();
};
var mergeEndpoint = (base, configured, fallbackPath) => {
  const explicit = trim3(configured);
  if (explicit) {
    if (/^https:\/\//i.test(explicit)) return explicit;
    if (/^http:\/\//i.test(explicit)) throw new HttpError(400, "Endpoints TISS devem usar HTTPS.");
    return new URL(explicit, base.endsWith("/") ? base : `${base}/`).toString();
  }
  return new URL(fallbackPath, base.endsWith("/") ? base : `${base}/`).toString();
};
var ORIZON_KIND_MAP = {
  lote_guias: ["url_lote_guias", "lote_guias"],
  status_protocolo: ["url_status_protocolo", "status_protocolo"],
  recurso_glosa: ["url_recurso_glosa", "recurso_glosa"],
  status_recurso_glosa: ["url_status_recurso_glosa", "status_recurso_glosa"],
  solicitacao_demonstrativo: ["url_solicitacao_demonstrativo", "solicitacao_demonstrativo"],
  cancelamento: ["url_cancelamento", "cancelamento"],
  comprovante: ["url_comprovante", "comprovante"],
  documentos: ["url_documentos", "documentos"]
};
var endpointFor = (config, kind) => {
  if (isOrizonProvider(config)) {
    const mapped = ORIZON_KIND_MAP[kind];
    if (mapped) {
      const explicit2 = trim3(config?.[mapped[0]]);
      return assertHttpsOrRelative(
        explicit2 || orizonEndpointPreset(config?.versao_padrao, config?.integration_environment, mapped[1]),
        `Endpoint Orizon ${kind}`
      );
    }
    const manualOnly = {
      status_autorizacao: "url_status_autorizacao",
      elegibilidade: "url_verifica_elegibilidade"
    };
    const field = manualOnly[kind];
    const explicit = field ? trim3(config?.[field]) : "";
    if (explicit) return assertHttpsOrRelative(explicit, `Endpoint ${kind}`);
    throw new HttpError(400, `A opera\xE7\xE3o ${kind} n\xE3o possui endpoint padr\xE3o no manual Orizon/Fature; configure um endpoint espec\xEDfico se a operadora disponibilizar.`);
  }
  const base = assertHttpsOrRelative(config?.url_base, "URL base");
  if (!base || !/^https:\/\//i.test(base)) throw new HttpError(400, "URL base HTTPS n\xE3o configurada.");
  const map = {
    lote_guias: ["url_lote_guias", "tissLoteGuias"],
    status_protocolo: ["url_status_protocolo", "tissSolicitacaoStatusProtocolo"],
    status_autorizacao: ["url_status_autorizacao", "tissSolicitacaoStatusAutorizacao"],
    elegibilidade: ["url_verifica_elegibilidade", "tissVerificaElegibilidade"],
    recurso_glosa: ["url_recurso_glosa", "tissRecursoGlosa"],
    status_recurso_glosa: ["url_status_recurso_glosa", "tissSolicitacaoStatusRecursoGlosa"],
    solicitacao_demonstrativo: ["url_solicitacao_demonstrativo", "tissSolicitacaoDemonstrativoRetorno"],
    cancelamento: ["url_cancelamento", "tissCancelaGuia"],
    comprovante: ["url_comprovante", "wsGerarProtocolo"],
    documentos: ["url_documentos", "EnvioDocumentos"]
  };
  const entry = map[kind];
  if (!entry) throw new HttpError(400, "Tipo de endpoint TISS inv\xE1lido.");
  return mergeEndpoint(base, config?.[entry[0]], entry[1]);
};
var decodeBase642 = (value) => Uint8Array.from(atob(value.replace(/\s+/g, "")), (char) => char.charCodeAt(0));
var pfxToPem = (config) => {
  const raw = trim3(config?.certificado_base64);
  if (!raw) throw new HttpError(400, "Certificado digital n\xE3o configurado.");
  try {
    const decoded = new TextDecoder().decode(decodeBase642(raw));
    if (decoded.includes("-----BEGIN CERTIFICATE-----") && decoded.includes("PRIVATE KEY-----")) {
      const certMatch = decoded.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/);
      const keyMatch = decoded.match(/-----BEGIN (?:RSA )?PRIVATE KEY-----[\s\S]+?-----END (?:RSA )?PRIVATE KEY-----/);
      if (certMatch && keyMatch) return { cert: certMatch[0], key: keyMatch[0] };
    }
  } catch {
  }
  try {
    const binary = forge.util.decode64(raw.replace(/\s+/g, ""));
    const asn1 = forge.asn1.fromDer(binary);
    const p12 = forge.pkcs12.pkcs12FromAsn1(asn1, false, String(config?.certificado_senha || ""));
    const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })?.[forge.pki.oids.certBag] || [];
    const keyBags = [
      ...p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })?.[forge.pki.oids.pkcs8ShroudedKeyBag] || [],
      ...p12.getBags({ bagType: forge.pki.oids.keyBag })?.[forge.pki.oids.keyBag] || []
    ];
    const cert = certBags[0]?.cert ? forge.pki.certificateToPem(certBags[0].cert) : "";
    const key = keyBags[0]?.key ? forge.pki.privateKeyToPem(keyBags[0].key) : "";
    if (!cert || !key) throw new Error("Certificado ou chave privada ausente no arquivo.");
    return { cert, key };
  } catch (error) {
    throw new HttpError(400, `N\xE3o foi poss\xEDvel abrir o certificado digital: ${error instanceof Error ? error.message : "arquivo inv\xE1lido"}.`);
  }
};
var oauthToken = async (config) => {
  const tokenUrl = assertHttpsOrRelative(config?.oauth_token_url, "Token endpoint OAuth2");
  if (!tokenUrl || !/^https:\/\//i.test(tokenUrl)) throw new HttpError(400, "Token endpoint OAuth2 HTTPS n\xE3o configurado.");
  const clientId = trim3(config?.oauth_client_id);
  const clientSecret = trim3(config?.oauth_client_secret);
  if (!clientId || !clientSecret) throw new HttpError(400, "Client ID e Client Secret OAuth2 n\xE3o configurados.");
  const cacheKey = String(config?.id || `${tokenUrl}|${clientId}`);
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 3e4) return cached.token;
  const body = new URLSearchParams({ grant_type: "client_credentials" });
  const scope = trim3(config?.oauth_scope);
  const audience = trim3(config?.oauth_audience);
  if (scope) body.set("scope", scope);
  if (audience) body.set("audience", audience);
  const method = String(config?.oauth_client_auth_method || "BASIC").toUpperCase();
  const headers = { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" };
  if (method === "POST") {
    body.set("client_id", clientId);
    body.set("client_secret", clientSecret);
  } else {
    headers.Authorization = `Basic ${btoa(`${clientId}:${clientSecret}`)}`;
  }
  const response = await fetch(tokenUrl, { method: "POST", headers, body: body.toString(), redirect: "error" });
  const text = await response.text();
  let payload = null;
  try {
    payload = JSON.parse(text);
  } catch {
    payload = null;
  }
  if (!response.ok || !payload?.access_token) {
    const detail = trim3(payload?.error_description || payload?.error || "");
    throw new HttpError(502, `Falha ao obter token OAuth2 da operadora (HTTP ${response.status})${detail ? `: ${detail}` : "."}`);
  }
  const expiresIn = Math.max(60, Number(payload.expires_in || 300));
  tokenCache.set(cacheKey, { token: String(payload.access_token), expiresAt: Date.now() + expiresIn * 1e3 });
  return String(payload.access_token);
};
var requestHeaders = async (config, options = {}) => {
  const orizon = isOrizonProvider(config);
  const headers = {
    "Content-Type": "text/xml; charset=utf-8",
    Accept: "text/xml, application/soap+xml",
    SOAPAction: options.soapAction ?? ""
  };
  if (options.gzip) {
    headers["Content-Encoding"] = "gzip";
    headers["Accept-Encoding"] = "gzip";
  }
  const authType = String(config?.auth_type || "NONE").toUpperCase();
  const basicAuthMode = String(config?.basic_auth_mode || "HTTP_BASIC").toUpperCase();
  if (authType === "BASIC") {
    if (!config?.login || !config?.senha) throw new HttpError(400, orizon ? "Login e Chave de Transmiss\xE3o Orizon n\xE3o configurados." : "Login e senha TISS n\xE3o configurados.");
    if (!orizon && ["HTTP_BASIC", "BOTH"].includes(basicAuthMode)) {
      headers.Authorization = `Basic ${btoa(`${config.login}:${config.senha}`)}`;
    }
  } else if (authType === "API_KEY") {
    if (!config?.api_key) throw new HttpError(400, "API key TISS n\xE3o configurada.");
    headers[String(config?.api_key_header || "X-API-Key")] = String(config.api_key);
  } else if (authType === "OAUTH2") {
    headers.Authorization = `Bearer ${await oauthToken(config)}`;
  } else if (authType === "CERTIFICATE" && config?.login && config?.senha && !orizon && ["HTTP_BASIC", "BOTH"].includes(basicAuthMode)) {
    headers.Authorization = `Basic ${btoa(`${config.login}:${config.senha}`)}`;
  }
  return headers;
};
var gzipUtf8 = async (value) => {
  const source = new Blob([new TextEncoder().encode(value)]).stream();
  const compressed = source.pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(compressed).arrayBuffer());
};
var validateProviderPayload = (config, body) => {
  if (!isOrizonProvider(config)) return;
  if (/<(?:[\w.-]+:)?recursoGuia\b/i.test(body)) assertOrizonResourceBatch(body);
};
var isOrizonStatusProtocolEndpoint = (endpoint) => /tissSolicitacaoStatusProtocolo/i.test(endpoint);
var shouldRetryOrizonStatusWithoutGzip = (endpoint, config, faultString) => {
  if (!isOrizonProvider(config)) return false;
  if (!["4.02.00", "4.03.00"].includes(String(config?.versao_padrao || ""))) return false;
  if (!isOrizonStatusProtocolEndpoint(endpoint)) return false;
  return /0x1f|hexadecimal value 0x1f|invalid character\.\s*line 1,\s*position 1/i.test(faultString);
};
var fetchTiss = async (endpoint, config, body, options = {}) => {
  const controller = new AbortController();
  const timeout = Math.min(180, Math.max(5, Number(config?.timeout_segundos || 60))) * 1e3;
  const timer = setTimeout(() => controller.abort(), timeout);
  let client = null;
  try {
    assertTissPayloadBeforeTransport(config, body);
    validateProviderPayload(config, body);
    if (String(config?.auth_type || "").toUpperCase() === "CERTIFICATE") {
      const { cert, key } = pfxToPem(config);
      client = Deno.createHttpClient({ cert, key });
    }
    const effectiveOptions = {
      ...options,
      gzip: options.gzip ?? orizonRequiresGzip(config)
    };
    const orizon = isOrizonProvider(config);
    const buildInit = async (gzip) => {
      const requestOptions = { ...effectiveOptions, gzip };
      const init = {
        method: "POST",
        headers: await requestHeaders(config, requestOptions),
        body: gzip ? await gzipUtf8(body) : body,
        signal: controller.signal,
        redirect: "follow"
      };
      if (client) init.client = client;
      return init;
    };
    let response = await fetch(endpoint, await buildInit(Boolean(effectiveOptions.gzip)));
    if (orizon && effectiveOptions.detectProviderFault !== false) {
      let responseText = await response.clone().text();
      let fault = extractOrizonFault(responseText);
      if (fault && Boolean(effectiveOptions.gzip) && shouldRetryOrizonStatusWithoutGzip(endpoint, config, fault.faultString || fault.message || "")) {
        console.warn("Orizon n\xE3o descompactou Content-Encoding:gzip no status; repetindo uma vez com XML puro.");
        response = await fetch(endpoint, await buildInit(false));
        responseText = await response.clone().text();
        fault = extractOrizonFault(responseText);
      }
      if (fault) {
        const status = isOrizonStatusProtocolEndpoint(endpoint) ? 200 : response.ok ? 422 : 502;
        throw new HttpError(status, `Orizon: ${fault.message}${fault.code ? ` (${fault.code})` : ""}.`);
      }
    }
    return response;
  } catch (error) {
    if (error?.name === "AbortError") throw new HttpError(504, "Tempo limite excedido ao chamar o webservice da operadora.");
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, `Falha de transporte TISS: ${error instanceof Error ? error.message : "erro desconhecido"}.`);
  } finally {
    clearTimeout(timer);
    client?.close();
  }
};

// supabase/functions/_shared/tissDomains.ts
var TISS_STATUS_PROTOCOLO = Object.freeze({
  "1": { label: "Recebido", terminal: false, success: true },
  "2": { label: "Em an\xE1lise", terminal: false, success: true },
  "3": { label: "Liberado para pagamento", terminal: false, success: true },
  "4": { label: "Encerrado sem pagamento", terminal: true, success: false },
  "5": { label: "Analisado e aguardando libera\xE7\xE3o para o pagamento", terminal: false, success: true },
  "6": { label: "Pagamento efetuado", terminal: true, success: true },
  "7": { label: "N\xE3o localizado", terminal: true, success: false },
  "8": { label: "Aguardando informa\xE7\xE3o complementar", terminal: false, success: true },
  "9": { label: "Cancelado", terminal: true, success: false },
  "10": { label: "Bloqueio judicial \u2013 prestador", terminal: false, success: false }
});
var TISS_TIPO_DEMONSTRATIVO = Object.freeze({
  "1": { key: "PAGAMENTO", messageType: "DEMONSTRATIVO_PAGAMENTO", label: "Demonstrativo de pagamento" },
  "2": { key: "ANALISE_CONTA", messageType: "DEMONSTRATIVO_ANALISE_CONTA", label: "Demonstrativo de an\xE1lise de conta" },
  "3": { key: "PAGAMENTO_ODONTOLOGICO", messageType: "DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO", label: "Demonstrativo de pagamento odontol\xF3gico" }
});
var normalizeTissProtocolStatus = (value) => {
  const code = String(value ?? "").trim();
  return { code, ...TISS_STATUS_PROTOCOLO[code] || { label: code || "Desconhecido", terminal: false, success: false } };
};
var normalizeTissDemonstrativeType = (value) => {
  const code = String(value ?? "").trim();
  return { code, ...TISS_TIPO_DEMONSTRATIVO[code] || { key: "DESCONHECIDO", messageType: "DEMONSTRATIVO_DESCONHECIDO", label: code || "Desconhecido" } };
};
var tissDemonstrativeCodeForKind = (value) => {
  const kind = String(value ?? "").trim().toUpperCase();
  if (kind === "PAGAMENTO") return "1";
  if (kind === "ANALISE_CONTA") return "2";
  if (kind === "PAGAMENTO_ODONTOLOGICO") return "3";
  return "";
};

// supabase/functions/_shared/tissRequests.ts
var trim4 = (value) => String(value ?? "").trim();
var requestStatusResource = (config, operatorAns, protocol) => {
  const provider = providerContractXml(config);
  const header = buildTissHeader(config, operatorAns, "SOLIC_STATUS_RECURSO_GLOSA");
  return buildTissWebServiceEnvelope({
    wrapper: "solicitacaoStatusRecursoGlosaWS",
    bodyElement: "solicitacaoStatusProtocoloRecurso",
    bodyXml: `${provider.xml}<tiss:numeroProtocolo>${escapeXml(protocol)}</tiss:numeroProtocolo>`,
    bodyValues: [...provider.values, protocol],
    header
  });
};
var requestDemonstrative = (config, operatorAns, input) => {
  const type = String(input?.tipo || "").toUpperCase();
  const provider = providerContractXml(config);
  const requestDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const header = buildTissHeader(config, operatorAns, "SOLIC_DEMONSTRATIVO_RETORNO");
  if (type === "ANALISE_CONTA") {
    const protocols = (Array.isArray(input?.protocolos) ? input.protocolos : [input?.numero_protocolo]).map(trim4).filter(Boolean).slice(0, 30);
    if (!protocols.length) throw new HttpError(400, "Informe ao menos um protocolo para solicitar o demonstrativo de an\xE1lise de conta.");
    const protocolXml = protocols.map((protocol) => `<tiss:numeroProtocolo>${escapeXml(protocol)}</tiss:numeroProtocolo>`).join("");
    return {
      expectedType: "DEMONSTRATIVO_ANALISE_CONTA",
      requestProtocol: protocols.length === 1 ? protocols[0] : "",
      tipoDemonstrativoAns: tissDemonstrativeCodeForKind(type),
      xml: buildTissWebServiceEnvelope({
        wrapper: "solicitacaoDemonstrativoRetornoWS",
        bodyElement: "solicitacaoDemonstrativoRetorno",
        bodyXml: `<tiss:demonstrativoAnalise>${provider.xml}<tiss:dataSolicitacao>${requestDate}</tiss:dataSolicitacao><tiss:protocolos>${protocolXml}</tiss:protocolos></tiss:demonstrativoAnalise>`,
        bodyValues: [...provider.values, requestDate, ...protocols],
        header
      })
    };
  }
  if (type === "PAGAMENTO" || type === "PAGAMENTO_ODONTOLOGICO") {
    const standardType = tissDemonstrativeCodeForKind(type);
    const requestedType = trim4(input?.tipo_demonstrativo);
    const paymentType = requestedType || standardType;
    if (!["1", "3"].includes(paymentType)) throw new HttpError(400, "Tipo de demonstrativo de pagamento inv\xE1lido. A Tabela 53 ANS aceita 1 (pagamento) ou 3 (pagamento odontol\xF3gico).");
    if (type === "PAGAMENTO" && paymentType !== "1") throw new HttpError(400, "PAGAMENTO deve usar o c\xF3digo 1 da Tabela 53 ANS.");
    if (type === "PAGAMENTO_ODONTOLOGICO" && paymentType !== "3") throw new HttpError(400, "PAGAMENTO_ODONTOLOGICO deve usar o c\xF3digo 3 da Tabela 53 ANS.");
    const paymentDate = trim4(input?.data_pagamento);
    const competence = trim4(input?.competencia);
    if (!paymentDate && !competence) throw new HttpError(400, "Informe data_pagamento ou competencia para solicitar demonstrativo de pagamento.");
    if (paymentDate && competence) throw new HttpError(400, "Informe apenas data_pagamento ou competencia, n\xE3o ambos.");
    const periodXml = paymentDate ? `<tiss:dataPagamento>${escapeXml(paymentDate)}</tiss:dataPagamento>` : `<tiss:competencia>${escapeXml(competence)}</tiss:competencia>`;
    const periodValue = paymentDate || competence;
    return {
      expectedType: type === "PAGAMENTO_ODONTOLOGICO" ? "DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO" : "DEMONSTRATIVO_PAGAMENTO",
      requestProtocol: "",
      tipoDemonstrativoAns: paymentType,
      xml: buildTissWebServiceEnvelope({
        wrapper: "solicitacaoDemonstrativoRetornoWS",
        bodyElement: "solicitacaoDemonstrativoRetorno",
        bodyXml: `<tiss:demonstrativoPagamento>${provider.xml}<tiss:dataSolicitacao>${requestDate}</tiss:dataSolicitacao><tiss:tipoDemonstrativo>${escapeXml(paymentType)}</tiss:tipoDemonstrativo><tiss:periodo>${periodXml}</tiss:periodo></tiss:demonstrativoPagamento>`,
        bodyValues: [...provider.values, requestDate, paymentType, periodValue],
        header
      })
    };
  }
  throw new HttpError(400, "Tipo de demonstrativo inv\xE1lido. Use ANALISE_CONTA, PAGAMENTO ou PAGAMENTO_ODONTOLOGICO.");
};

// supabase/functions/_shared/tissQueue.ts
var classifyDemonstrativeResponse = (xml, detectedType, expectedType) => {
  const source = String(xml || "").toLowerCase();
  if (source.includes("demonstrativopagamentoodonto")) return "DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO";
  if (source.includes("situacaodemonstrativoretorno")) return "SITUACAO_DEMONSTRATIVO_RETORNO";
  if (detectedType === "DESCONHECIDO") return expectedType || "DESCONHECIDO";
  return detectedType;
};
async function persistIncomingXml({
  admin,
  userId = null,
  tenantId,
  convenioId,
  conciliacaoId = null,
  requestProtocol = "",
  expectedType = "",
  endpoint,
  httpStatus,
  requestedVersion,
  xml,
  origem = "webservice",
  metadataExtra = {}
}) {
  const hash = await sha256Hex(xml);
  const { data: existing, error: existingError } = await admin.from("tiss_mensagens_recebidas").select("id, status_processamento, storage_path, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo").eq("tenant_id", tenantId).eq("hash_sha256", hash).maybeSingle();
  if (existingError) throw existingError;
  if (existing) return { ...existing, duplicate: true, hash_sha256: hash };
  const dateFolder = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const storagePath = `${tenantId}/tiss-auto/${dateFolder}/${hash}.xml`;
  const fileName = `tiss_${expectedType || "retorno"}_${hash.slice(0, 12)}.xml`;
  const version = detectTissVersion(xml) || requestedVersion || null;
  const detectedType = detectTissMessageType(xml);
  const messageType = classifyDemonstrativeResponse(xml, detectedType, expectedType);
  const protocol = requestProtocol || extractXmlTag(xml, "numeroProtocolo") || extractXmlTag(xml, "numeroProtocoloRecurso");
  const demonstrative = extractXmlTag(xml, "numeroDemonstrativo");
  const { error: uploadError } = await admin.storage.from("anexos").upload(
    storagePath,
    new Blob([xml], { type: "application/xml;charset=utf-8" }),
    { contentType: "application/xml", upsert: false, cacheControl: "3600" }
  );
  if (uploadError) throw uploadError;
  const { data: attachment, error: attachmentError } = await admin.from("anexos").insert({
    tenant_id: tenantId,
    conciliacao_id: conciliacaoId || null,
    categoria: "xml_tiss_webservice",
    nome: fileName,
    descricao: `XML TISS recebido automaticamente da operadora (${messageType}).`,
    url: null,
    storage_path: storagePath,
    tipo: "application/xml",
    tamanho: new TextEncoder().encode(xml).byteLength,
    created_by: userId || null
  }).select("id").single();
  if (attachmentError) {
    await admin.storage.from("anexos").remove([storagePath]);
    throw attachmentError;
  }
  const { data: queued, error: queueError } = await admin.from("tiss_mensagens_recebidas").insert({
    tenant_id: tenantId,
    convenio_id: convenioId,
    conciliacao_id: conciliacaoId || null,
    origem,
    tipo_mensagem: messageType,
    versao_tiss: version,
    numero_protocolo: protocol || null,
    numero_demonstrativo: demonstrative || null,
    hash_sha256: hash,
    storage_path: storagePath,
    status_processamento: "pendente",
    metadata: {
      anexo_id: attachment.id,
      endpoint,
      http_status: httpStatus,
      versao_solicitada: requestedVersion,
      tipo_esperado: expectedType,
      ...metadataExtra
    }
  }).select("id, status_processamento, storage_path, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo").single();
  if (queueError) {
    await admin.from("anexos").delete().eq("id", attachment.id);
    await admin.storage.from("anexos").remove([storagePath]);
    throw queueError;
  }
  return { ...queued, duplicate: false, hash_sha256: hash };
}

// supabase/functions/_shared/tiss-return.ts
var TISS_RETURN_VERSIONS = Object.freeze([
  "3.05.00",
  "4.00.00",
  "4.00.01",
  "4.01.00",
  "4.02.00",
  "4.03.00"
]);
var TISS_RETURN_TYPES = Object.freeze({
  ANALISE_CONTA: "DEMONSTRATIVO_ANALISE_CONTA",
  PAGAMENTO: "DEMONSTRATIVO_PAGAMENTO",
  PAGAMENTO_ODONTOLOGICO: "DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO",
  SITUACAO_DEMONSTRATIVO_RETORNO: "SITUACAO_DEMONSTRATIVO_RETORNO",
  RETORNO_RECURSO_GLOSA: "RETORNO_RECURSO_GLOSA",
  STATUS_RECURSO_GLOSA: "STATUS_RECURSO_GLOSA"
});
var XML_ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
var decodeXml = (value = "") => String(value).replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16))).replace(/&(amp|lt|gt|quot|apos);/g, (match, name) => XML_ENTITIES[name] || match).trim();
var canonicalVersion = (value = "") => {
  const raw = String(value).trim();
  if (!raw) return null;
  const parts = raw.match(/\b(\d{1,2})[._-](\d{1,2})[._-](\d{1,2})\b/);
  if (parts) return `${Number(parts[1])}.${parts[2].padStart(2, "0")}.${parts[3].padStart(2, "0")}`;
  const digits2 = raw.replace(/\D/g, "");
  if (digits2.length === 6) return `${Number(digits2.slice(0, 2))}.${digits2.slice(2, 4)}.${digits2.slice(4, 6)}`;
  return raw.replace(/^0(?=\d\.)/, "");
};
var escapeRegex2 = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var tagRegex = (tag, global = false) => new RegExp(
  `<(?:[A-Za-z_][\\w.-]*:)?${escapeRegex2(tag)}\\b[^>]*>([\\s\\S]*?)<\\/(?:[A-Za-z_][\\w.-]*:)?${escapeRegex2(tag)}\\s*>`,
  global ? "gi" : "i"
);
var first = (xml, tags = []) => {
  for (const tag of tags) {
    const match = String(xml || "").match(tagRegex(tag));
    if (match?.[1] !== void 0) return decodeXml(match[1].replace(/<[^>]+>/g, ""));
  }
  return "";
};
var blocks = (xml, tags = []) => {
  const result = [];
  for (const tag of tags) {
    const regex = tagRegex(tag, true);
    let match;
    while ((match = regex.exec(String(xml || ""))) !== null) {
      result.push(match[1]);
      if (match.index === regex.lastIndex) regex.lastIndex += 1;
    }
  }
  return result;
};
var money = (value) => {
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  const normalized = raw.includes(",") && raw.includes(".") ? raw.replace(/\./g, "").replace(",", ".") : raw.replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};
var firstMoney = (xml, tags) => money(first(xml, tags));
var detectTissReturnVersion = (xml) => {
  const explicit = canonicalVersion(first(xml, ["Padrao", "padrao", "versaoPadrao", "versaoTISS"]));
  if (TISS_RETURN_VERSIONS.includes(explicit)) return explicit;
  const source = String(xml || "");
  for (const version of TISS_RETURN_VERSIONS) {
    const [major, minor, patch] = version.split(".");
    const schemaToken = `${major}[_-]${minor}[_-]${patch}`;
    if (new RegExp(`(?:tissV?|versao)[_-]?0?${schemaToken}`, "i").test(source)) return version;
    if (source.includes(`${major}${minor}${patch}`) || source.includes(`0${major}${minor}${patch}`)) return version;
  }
  return explicit;
};
var detectTissReturnType = (xml) => {
  const source = String(xml || "");
  if (/(?:<|:)demonstrativoAnaliseConta\b/i.test(source)) return TISS_RETURN_TYPES.ANALISE_CONTA;
  if (/(?:<|:)demonstrativoPagamentoOdonto\b/i.test(source)) return TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO;
  if (/(?:<|:)demonstrativoPagamento\b/i.test(source)) return TISS_RETURN_TYPES.PAGAMENTO;
  if (/(?:<|:)situacaoDemonstrativoRetorno\b/i.test(source)) return TISS_RETURN_TYPES.SITUACAO_DEMONSTRATIVO_RETORNO;
  if (/(?:<|:)(?:respostaRecursoGlosa|retornoRecursoGlosa)\b/i.test(source)) return TISS_RETURN_TYPES.RETORNO_RECURSO_GLOSA;
  if (/(?:<|:)(?:situacaoRecursoGlosa|statusRecursoGlosa)\b/i.test(source)) return TISS_RETURN_TYPES.STATUS_RECURSO_GLOSA;
  return null;
};
var normalizeGuide = (xml) => ({
  numero_guia_prestador: first(xml, ["numeroGuiaPrestador", "numeroGuiaOrigem"]),
  numero_guia_operadora: first(xml, ["numeroGuiaOperadora"]),
  numero_carteira: first(xml, ["numeroCarteira", "carteiraBeneficiario"]),
  valor_informado: firstMoney(xml, ["valorInformadoGuia", "valorTotalInformadoGuia", "valorInformado"]),
  valor_processado: firstMoney(xml, ["valorProcessadoGuia", "valorTotalProcessadoGuia", "valorProcessado"]),
  valor_liberado: firstMoney(xml, ["valorLiberadoGuia", "valorTotalLiberadoGuia", "valorLiberado"]),
  valor_glosa: firstMoney(xml, ["valorGlosaGuia", "valorTotalGlosaGuia", "valorGlosa", "valorGlosaEstorno"])
});
var normalizeGlosaItems = (xml) => blocks(xml, ["procedimentosRealizados", "procedimento", "itemGuia", "itensGuia", "procedimentoExecutado", "detalhesGuia"]).map((item, index) => {
  const codigoGlosa = first(item, ["codigoGlosa", "codGlosa", "tipoGlosa", "codigosGlosa"]);
  const valorGlosa = firstMoney(item, ["valorGlosa", "valorGlosaProcedimento", "valorGlosaEstorno"]);
  if (!codigoGlosa && !valorGlosa) return null;
  return {
    sequencial_item: first(item, ["sequencialItem"]) || String(index + 1),
    codigo_tabela: first(item, ["codigoTabela"]),
    codigo_procedimento: first(item, ["codigoProcedimento"]),
    descricao_procedimento: first(item, ["descricaoProcedimento"]),
    codigo_glosa: codigoGlosa,
    valor_glosa: valorGlosa,
    valor_informado: firstMoney(item, ["valorInformado", "valorInformadoProcedimento"]),
    valor_processado: firstMoney(item, ["valorProcessado", "valorProcessadoProcedimento"]),
    valor_liberado: firstMoney(item, ["valorLiberado", "valorLiberadoProcedimento"])
  };
}).filter(Boolean);
var normalizeAnalysis = (xml) => {
  const scope = blocks(xml, ["demonstrativoAnaliseConta"])[0] || xml;
  const valorInformado = firstMoney(scope, ["valorInformadoGeral", "valorInformadoProtocolo", "valorTotalInformado", "valorInformado"]);
  const valorLiberado = firstMoney(scope, ["valorLiberadoGeral", "valorLiberadoProtocolo", "valorTotalLiberado", "valorLiberado"]);
  const valorGlosa = firstMoney(scope, ["valorGlosaGeral", "valorGlosaProtocolo", "valorTotalGlosa", "valorGlosa"]);
  const guias = blocks(scope, ["relacaoGuias", "dadosGuia", "guia", "guiasTISS"]).map(normalizeGuide).filter((guia) => guia.numero_guia_prestador || guia.numero_guia_operadora || guia.valor_informado || guia.valor_glosa);
  return {
    tipo_demonstrativo_ans: "2",
    numero_protocolo: first(scope, ["numeroProtocolo", "numeroProtocoloPrestador"]),
    numero_demonstrativo: first(scope, ["numeroDemonstrativoAnaliseConta", "numeroDemonstrativo"]),
    numero_lote: first(scope, ["numeroLote", "numeroLotePrestador"]),
    data_emissao: first(scope, ["dataEmissao", "dataEmissaoDemonstrativo"]),
    observacao: first(scope, ["observacao"]),
    totais: {
      valor_informado: valorInformado,
      valor_processado: firstMoney(scope, ["valorProcessadoGeral", "valorProcessadoProtocolo", "valorTotalProcessado", "valorProcessado"]),
      valor_liberado: valorLiberado,
      valor_glosa: valorGlosa || Math.max(0, valorInformado - valorLiberado)
    },
    guias,
    glosas: normalizeGlosaItems(scope)
  };
};
var normalizePayment = (xml) => {
  const scope = blocks(xml, ["demonstrativoPagamento"])[0] || xml;
  const movimentos = blocks(scope, ["dadosPagamento", "pagamento", "dadosLote", "loteGuias"]).map((item) => ({
    numero_lote: first(item, ["numeroLote", "numeroLotePrestador"]),
    numero_protocolo: first(item, ["numeroProtocolo"]),
    tipo_pagamento_tiss: first(item, ["tipoPagamento"]),
    data_pagamento: first(item, ["dataPagamento"]),
    valor_informado: firstMoney(item, ["valorInformado", "valorInformadoLote"]),
    valor_processado: firstMoney(item, ["valorProcessado", "valorProcessadoLote"]),
    valor_liberado: firstMoney(item, ["valorLiberado", "valorLiberadoLote", "valorPagamento"]),
    valor_glosa: firstMoney(item, ["valorGlosa", "valorGlosaLote"])
  })).filter((item) => item.numero_lote || item.numero_protocolo || item.valor_liberado);
  const debitos_creditos = blocks(scope, ["debitosCreditos", "debitosCreditosContratado"]).map((item) => ({
    indicador: first(item, ["indicador"]),
    tipo: first(item, ["tipoDebitoCredito"]),
    descricao: first(item, ["descricaoDbCr", "descricaoDebitoCredito"]),
    valor: firstMoney(item, ["valorDbCr", "valorDebitoCredito"])
  }));
  return {
    tipo_demonstrativo_ans: "1",
    numero_protocolo: first(scope, ["numeroProtocolo"]),
    numero_demonstrativo: first(scope, ["numeroDemonstrativoPagamento", "numeroDemonstrativo"]),
    data_emissao: first(scope, ["dataEmissao", "dataEmissaoDemonstrativo"]),
    data_pagamento: first(scope, ["dataPagamento"]),
    tipo_pagamento_tiss: first(scope, ["tipoPagamento"]),
    totais: {
      valor_informado: firstMoney(scope, ["valorInformado", "valorTotalInformado", "valorInformadoGeral"]),
      valor_processado: firstMoney(scope, ["valorProcessado", "valorTotalProcessado", "valorProcessadoGeral"]),
      valor_liberado: firstMoney(scope, ["valorLiberado", "valorTotalLiberado", "valorPagamento", "valorLiberadoGeral"]),
      valor_glosa: firstMoney(scope, ["valorGlosa", "valorTotalGlosa", "valorGlosaGeral"])
    },
    movimentos,
    debitos_creditos
  };
};
var normalizeDentalPayment = (xml) => {
  const scope = blocks(xml, ["demonstrativoPagamentoOdonto"])[0] || xml;
  const paymentGroups = blocks(scope, ["dadosPagamentoPorData"]);
  const movimentos = [];
  const guias = [];
  const glosas = [];
  for (const group of paymentGroups) {
    const dataPagamento = first(group, ["dataPagamento"]);
    for (const protocol of blocks(group, ["protocolos"])) {
      const numeroLote = first(protocol, ["numeroLote"]);
      const numeroProtocolo = first(protocol, ["numeroProtocolo"]);
      const protocolTotals = blocks(protocol, ["totaisPorProtocolo"])[0] || protocol;
      movimentos.push({
        numero_lote: numeroLote,
        numero_protocolo: numeroProtocolo,
        tipo_pagamento_tiss: "3",
        data_pagamento: dataPagamento,
        valor_informado: firstMoney(protocolTotals, ["valorTotalInformadoPorProtocolo"]),
        valor_processado: firstMoney(protocolTotals, ["valorTotalProcessadoPorProtocolo"]),
        valor_liberado: firstMoney(protocolTotals, ["valorTotalLiberadoPorProtocolo"]),
        valor_glosa: firstMoney(protocolTotals, ["valorTotalGlosaPorProtocolo"])
      });
      for (const guide of blocks(protocol, ["dadosPagamentoGuia"])) {
        const normalizedGuide = normalizeGuide(guide);
        guias.push({ ...normalizedGuide, numero_lote: numeroLote, numero_protocolo: numeroProtocolo, data_pagamento: dataPagamento });
        glosas.push(...normalizeGlosaItems(guide).map((item) => ({ ...item, numero_guia_prestador: normalizedGuide.numero_guia_prestador, numero_guia_operadora: normalizedGuide.numero_guia_operadora })));
      }
    }
  }
  return {
    tipo_demonstrativo_ans: "3",
    numero_protocolo: movimentos[0]?.numero_protocolo || first(scope, ["numeroProtocolo"]),
    numero_demonstrativo: first(scope, ["numeroDemonstrativo"]),
    data_emissao: first(scope, ["dataEmissao", "datafim"]),
    data_pagamento: movimentos[0]?.data_pagamento || first(scope, ["dataPagamento"]),
    tipo_pagamento_tiss: "3",
    totais: {
      valor_informado: firstMoney(scope, ["valorInformadoPorDemonstrativoData"]),
      valor_processado: firstMoney(scope, ["valorlProcessadoPorDemonstrativo"]),
      valor_liberado: firstMoney(scope, ["valorLiberadoPorDemonstrativo", "valorRecebidoDemonstrativo"]),
      valor_glosa: firstMoney(scope, ["valorlGlosaPorDemonstrativo"]),
      valor_franquia: firstMoney(scope, ["valoFranquiaPorDemonstrativo"]),
      valor_debitos: firstMoney(scope, ["totalDebitosDemonstativo"]),
      valor_creditos: firstMoney(scope, ["totalCreditosDemonstrativo"]),
      valor_recebido: firstMoney(scope, ["valorRecebidoDemonstrativo"])
    },
    movimentos,
    guias,
    glosas,
    observacao: first(scope, ["observacao"])
  };
};
var normalizeDemonstrativeSituation = (xml) => {
  const scope = blocks(xml, ["situacaoDemonstrativoRetorno"])[0] || xml;
  const type = normalizeTissDemonstrativeType(first(scope, ["tipoDemonstrativo"]));
  const status = normalizeTissProtocolStatus(first(scope, ["situacaoDemonstrativo"]));
  return {
    tipo_demonstrativo_ans: type.code,
    tipo_demonstrativo: type.key,
    tipo_demonstrativo_label: type.label,
    numero_protocolo: first(scope, ["numeroProtocolo"]),
    protocolo_solicitacao_demonstrativo: first(scope, ["protocoloSolicitacaoDemonstrativo"]),
    data_situacao: first(scope, ["dataSituacaoDemonstrativo"]),
    status: status.code,
    status_label: status.label,
    terminal: status.terminal,
    sucesso: status.success
  };
};
var normalizeResource = (xml, type) => {
  const scope = blocks(xml, ["respostaRecursoGlosa", "retornoRecursoGlosa", "situacaoRecursoGlosa", "statusRecursoGlosa"])[0] || xml;
  const itens = blocks(scope, ["itensGuia", "itemRecurso", "procedimento"]).map((item) => ({
    sequencial_item: first(item, ["sequencialItem"]),
    codigo_glosa: first(item, ["codGlosaItem", "codigoGlosa", "codGlosa"]),
    valor_recursado: firstMoney(item, ["valorRecursado", "valorRecurso"]),
    valor_deferido: firstMoney(item, ["valorDeferido"]),
    valor_indeferido: firstMoney(item, ["valorIndeferido"]),
    justificativa: first(item, ["justificativaOperadora", "justificativaItem", "parecer"]),
    status: first(item, ["situacao", "statusRecurso", "situacaoRecurso"])
  })).filter((item) => item.sequencial_item || item.codigo_glosa || item.valor_recursado || item.status);
  return {
    tipo: type,
    numero_protocolo: first(scope, ["numeroProtocoloRecurso", "numeroProtocolo", "protocoloRecursoGlosa"]),
    numero_lote: first(scope, ["numeroLote"]),
    data_resposta: first(scope, ["dataResposta", "dataProcessamento", "dataProtocolo"]),
    status: first(scope, ["situacaoRecurso", "statusRecurso", "situacao"]),
    valor_recursado: firstMoney(scope, ["valorTotalRecursado", "valorRecursado"]),
    valor_deferido: firstMoney(scope, ["valorTotalDeferido", "valorDeferido"]),
    valor_indeferido: firstMoney(scope, ["valorTotalIndeferido", "valorIndeferido"]),
    itens
  };
};
var normalizeTissReturnXml = (xml, options = {}) => {
  const source = String(xml || "").trim();
  if (!source) throw new Error("XML TISS vazio.");
  const version = canonicalVersion(options.version || detectTissReturnVersion(source) || "");
  if (!version || !TISS_RETURN_VERSIONS.includes(version)) throw new Error(`Vers\xE3o TISS n\xE3o suportada para retorno: ${version || "n\xE3o identificada"}.`);
  const detectedType = detectTissReturnType(source);
  const requestedType = options.type;
  const type = detectedType || requestedType;
  if (!type || !Object.values(TISS_RETURN_TYPES).includes(type)) throw new Error("Tipo de retorno TISS n\xE3o reconhecido.");
  const payload = type === TISS_RETURN_TYPES.ANALISE_CONTA ? normalizeAnalysis(source) : type === TISS_RETURN_TYPES.PAGAMENTO ? normalizePayment(source) : type === TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO ? normalizeDentalPayment(source) : type === TISS_RETURN_TYPES.SITUACAO_DEMONSTRATIVO_RETORNO ? normalizeDemonstrativeSituation(source) : normalizeResource(source, type);
  const protocolos = [...new Set([
    payload.numero_protocolo,
    ...blocks(source, ["numeroProtocolo"]).map((value) => decodeXml(value.replace(/<[^>]+>/g, "")))
  ].filter(Boolean))];
  return {
    versao_tiss: version,
    tipo_mensagem: type,
    numero_protocolo: payload.numero_protocolo || protocolos[0] || "",
    numero_demonstrativo: payload.numero_demonstrativo || "",
    protocolos,
    payload
  };
};

// supabase/functions/_shared/tissAutoConciliation.ts
var trim5 = (value) => String(value ?? "").trim();
var asNumber = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
var asArray = (value) => Array.isArray(value) ? value : [];
var normalizeIdentifier = (value) => {
  const text = trim5(value).toUpperCase();
  if (!text) return "";
  if (/^\d+$/.test(text)) return text.replace(/^0+(?=\d)/, "");
  return text.replace(/\s+/g, " ");
};
var normalizeLot = (value) => {
  const text = trim5(value);
  if (!text) return "";
  const numericSuffix = text.match(/(\d+)\s*$/)?.[1];
  return normalizeIdentifier(numericSuffix || text);
};
var validDate = (value) => {
  const text = trim5(value);
  if (!text) return null;
  const candidate = /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : text.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? candidate : null;
};
var firstDayOfMonth = (value) => {
  const date = validDate(value);
  return date ? `${date.slice(0, 7)}-01` : null;
};
var providerKey = (value) => {
  const text = trim5(value);
  const digits2 = text.replace(/\D/g, "");
  return digits2 ? digits2.replace(/^0+/, "") || digits2 : text.toUpperCase();
};
var protocolsFromConciliation = (row) => {
  const metadata = row?.metadata && typeof row.metadata === "object" ? row.metadata : {};
  const metadataProtocols = asArray(metadata.protocolos).map((item) => typeof item === "object" ? item?.numero : item);
  return [
    row.protocolo,
    metadata.protocolo,
    metadata.numero_protocolo,
    metadata?.xml_processado?.numero_protocolo,
    ...metadataProtocols
  ].map(normalizeIdentifier).filter(Boolean);
};
var lotsFromConciliation = (row) => {
  const metadata = row?.metadata && typeof row.metadata === "object" ? row.metadata : {};
  return [
    row.numero_lote,
    metadata.numero_lote,
    metadata.lote,
    metadata.pre_nota,
    metadata.preNota,
    metadata?.xml_processado?.numero_lote
  ].map(normalizeLot).filter(Boolean);
};
var extractAutoConciliationSeeds = (xml) => {
  const normalized = normalizeTissReturnXml(xml);
  const payload = normalized?.payload || {};
  const allowed = /* @__PURE__ */ new Set([
    TISS_RETURN_TYPES.ANALISE_CONTA,
    TISS_RETURN_TYPES.PAGAMENTO,
    TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO
  ]);
  if (!allowed.has(normalized.tipo_mensagem)) return [];
  const common = {
    type: normalized.tipo_mensagem,
    demonstrativeNumber: trim5(normalized.numero_demonstrativo) || null,
    version: trim5(normalized.versao_tiss) || null
  };
  if (normalized.tipo_mensagem === TISS_RETURN_TYPES.ANALISE_CONTA) {
    const protocol = trim5(normalized.numero_protocolo || payload.numero_protocolo);
    const lot = trim5(payload.numero_lote);
    if (!protocol && !lot) return [];
    return [{
      ...common,
      protocol,
      lot,
      sourceDate: validDate(payload.data_emissao),
      processingDate: validDate(payload.data_emissao),
      chargedValue: Math.max(0, asNumber(payload?.totais?.valor_informado))
    }];
  }
  const movements = asArray(payload.movimentos);
  const rawSeeds = movements.length ? movements : [{
    numero_protocolo: normalized.numero_protocolo || payload.numero_protocolo,
    numero_lote: payload.numero_lote,
    data_pagamento: payload.data_pagamento,
    valor_informado: payload?.totais?.valor_informado
  }];
  const unique = /* @__PURE__ */ new Map();
  for (const movement of rawSeeds) {
    const protocol = trim5(movement?.numero_protocolo || normalized.numero_protocolo || payload.numero_protocolo);
    const lot = trim5(movement?.numero_lote || payload.numero_lote);
    if (!protocol && !lot) continue;
    const key = `${normalizeIdentifier(protocol)}|${normalizeLot(lot)}`;
    if (!key || key === "|") continue;
    unique.set(key, {
      ...common,
      protocol,
      lot,
      sourceDate: validDate(payload.data_emissao || movement?.data_pagamento || payload.data_pagamento),
      processingDate: validDate(payload.data_emissao),
      chargedValue: Math.max(0, asNumber(movement?.valor_informado || payload?.totais?.valor_informado))
    });
  }
  return [...unique.values()];
};
async function resolveUnit(admin, tenantId, convenioId, providerCode) {
  const { data, error } = await admin.from("convenios_unidades").select("unidade_id, codigo_prestador").eq("tenant_id", tenantId).eq("convenio_id", convenioId);
  if (error) throw error;
  const rows = data || [];
  const requested = providerKey(providerCode);
  if (requested) {
    const exactUnits = [...new Set(rows.filter((row) => providerKey(row.codigo_prestador) === requested).map((row) => trim5(row.unidade_id)).filter(Boolean))];
    if (exactUnits.length === 1) return { unidadeId: exactUnits[0], criterio: "codigo_prestador" };
    if (exactUnits.length > 1) {
      throw new Error("AUTO_CONCILIACAO_REVISAO: c\xF3digo de prestador est\xE1 associado a mais de uma unidade.");
    }
  }
  const allUnits = [...new Set(rows.map((row) => trim5(row.unidade_id)).filter(Boolean))];
  if (allUnits.length === 1) return { unidadeId: allUnits[0], criterio: "unica_unidade_convenio" };
  if (!allUnits.length) throw new Error("AUTO_CONCILIACAO_REVISAO: conv\xEAnio n\xE3o possui unidade vinculada para cria\xE7\xE3o autom\xE1tica.");
  throw new Error("AUTO_CONCILIACAO_REVISAO: n\xE3o foi poss\xEDvel determinar uma unidade \xFAnica para o lote retornado.");
}
async function findExistingConciliation(admin, tenantId, convenioId, seed) {
  const { data, error } = await admin.from("conciliacoes").select("id, numero_lote, protocolo, metadata").eq("tenant_id", tenantId).eq("convenio_id", convenioId).limit(2e3);
  if (error) throw error;
  const normalizedProtocol = normalizeIdentifier(seed.protocol);
  const normalizedLot = normalizeLot(seed.lot);
  const matches = (data || []).filter((row) => {
    const protocolMatch = normalizedProtocol && protocolsFromConciliation(row).includes(normalizedProtocol);
    const lotMatch = normalizedLot && lotsFromConciliation(row).includes(normalizedLot);
    return Boolean(protocolMatch || lotMatch);
  });
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) {
    throw new Error(`AUTO_CONCILIACAO_REVISAO: ${matches.length} concilia\xE7\xF5es j\xE1 correspondem ao protocolo/lote retornado.`);
  }
  return null;
}
async function ensureAutoConciliationsFromXml({
  admin,
  tenantId,
  convenioId,
  providerCode = "",
  xml
}) {
  const seeds = extractAutoConciliationSeeds(xml);
  if (!seeds.length) return { conciliacoes: [], criadas: 0, existentes: 0, revisao: [] };
  const results = [];
  const review = [];
  let resolvedUnit = null;
  let unitResolutionError = null;
  const unitForNewConciliation = async () => {
    if (resolvedUnit) return resolvedUnit;
    if (unitResolutionError) throw unitResolutionError;
    try {
      resolvedUnit = await resolveUnit(admin, tenantId, convenioId, providerCode);
      return resolvedUnit;
    } catch (error) {
      unitResolutionError = error instanceof Error ? error : new Error("Falha ao determinar unidade da concilia\xE7\xE3o autom\xE1tica.");
      throw unitResolutionError;
    }
  };
  for (const seed of seeds) {
    try {
      const existing = await findExistingConciliation(admin, tenantId, convenioId, seed);
      if (existing) {
        results.push({ id: existing.id, criada: false, protocolo: seed.protocol || null, lote: seed.lot || null });
        continue;
      }
      const competence = firstDayOfMonth(seed.sourceDate);
      if (!competence) {
        review.push({ protocolo: seed.protocol || null, lote: seed.lot || null, motivo: "Retorno sem data segura para inferir compet\xEAncia." });
        continue;
      }
      const unit = await unitForNewConciliation();
      const metadata = {
        origem_criacao: "webservice_tiss",
        criacao_automatica: true,
        competencia_inferida: true,
        competencia_origem: seed.sourceDate,
        criterio_unidade: unit.criterio,
        numero_demonstrativo_tiss: seed.demonstrativeNumber,
        tipo_retorno_tiss: seed.type,
        versao_tiss: seed.version,
        protocolo_webservice: seed.protocol || null,
        lote_webservice: seed.lot || null
      };
      const { data, error } = await admin.from("conciliacoes").insert({
        tenant_id: tenantId,
        unidade_id: unit.unidadeId,
        convenio_id: convenioId,
        numero_lote: seed.lot || null,
        protocolo: seed.protocol || null,
        data_competencia: competence,
        data_processamento: seed.processingDate,
        valor_cobrado: seed.chargedValue,
        valor_pago: 0,
        valor_glosa: 0,
        valor_recurso: 0,
        status: "pendente",
        codigo_prestador_operadora: trim5(providerCode) || null,
        observacoes: "Concilia\xE7\xE3o criada automaticamente a partir de retorno TISS do webservice da operadora.",
        metadata
      }).select("id").single();
      if (error) throw error;
      results.push({ id: data.id, criada: true, protocolo: seed.protocol || null, lote: seed.lot || null });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha desconhecida na cria\xE7\xE3o autom\xE1tica.";
      review.push({ protocolo: seed.protocol || null, lote: seed.lot || null, motivo: message });
    }
  }
  return {
    conciliacoes: results,
    criadas: results.filter((item) => item.criada).length,
    existentes: results.filter((item) => !item.criada).length,
    revisao: review
  };
}

// supabase/functions/tiss-sync-worker/index.ts
var nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
var trim6 = (value) => String(value ?? "").trim();
var digits = (value) => String(value || "").replace(/\D/g, "");
var asArray2 = (value) => Array.isArray(value) ? value : [];
var providerKey2 = (value) => digits(value).replace(/^0+/, "") || digits(value);
var json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
});
var shouldRun = (config) => {
  if (!config?.sincronizacao_automatica || config?.ativo === false) return false;
  const interval = Math.max(15, Number(config?.intervalo_sincronizacao_minutos || 60)) * 6e4;
  const last = config?.ultima_sincronizacao_em ? Date.parse(config.ultima_sincronizacao_em) : 0;
  return !last || !Number.isFinite(last) || Date.now() - last >= interval;
};
var requireSoap = (response, text) => {
  const recognizable = /<[^>]*(Envelope|Fault|mensagemTISS|demonstrativo|situacao|protocolo)[^>]*>/i.test(text);
  if (!response.ok && !recognizable) throw new HttpError(502, `Operadora respondeu HTTP ${response.status} sem XML TISS/SOAP reconhec\xEDvel.`);
};
async function verifyKey(admin, req) {
  const key = trim6(req.headers.get("x-medsync-sync-key"));
  if (!key) throw new HttpError(401, "Chave interna de sincroniza\xE7\xE3o ausente.");
  const { data, error } = await admin.rpc("verify_tiss_sync_key", { p_key: key });
  if (error || data !== true) throw new HttpError(403, "Chave interna de sincroniza\xE7\xE3o inv\xE1lida.");
  return key;
}
async function processQueuedReturn(queued, runtime, { allow = true } = {}) {
  if (!queued?.id) return { status: "erro", erro: "Mensagem TISS n\xE3o foi persistida para processamento." };
  if (!allow) return { status: "revisao" };
  const currentStatus = trim6(queued.status_processamento);
  if (currentStatus === "processado") return { status: "ja_processado" };
  if (currentStatus === "ignorado") return { status: "ignorado" };
  if (currentStatus === "processando") return { status: "processando" };
  const endpoint = `${runtime.supabaseUrl.replace(/\/$/, "")}/functions/v1/processar-tiss-retorno`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${runtime.serviceRoleKey}`,
      apikey: runtime.serviceRoleKey,
      "x-medsync-sync-key": runtime.syncKey
    },
    body: JSON.stringify({ mensagem_id: queued.id })
  });
  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (response.ok && payload?.success) return { status: "processado" };
  const message = trim6(payload?.error || text || `HTTP ${response.status}`).slice(0, 1500);
  if (response.status === 409 && /já processad|processamento|capturada por outro/i.test(message)) {
    return { status: "ja_processado" };
  }
  if ([401, 403].includes(response.status) || response.status >= 500) {
    throw new HttpError(502, `Falha interna ao processar retorno TISS automaticamente: ${message}`);
  }
  return { status: "erro", erro: message || "Falha operacional no processamento autom\xE1tico do retorno TISS." };
}
var configForCode = (config, code) => code ? withProviderCode(config, code) : config;
var safeAutoConciliation = async (admin, convenio, config, xml) => {
  try {
    return await ensureAutoConciliationsFromXml({
      admin,
      tenantId: convenio.tenant_id,
      convenioId: convenio.id,
      providerCode: trim6(config._codigo_prestador_resolvido || config.codigo_prestador_operadora),
      xml
    });
  } catch (error) {
    return {
      conciliacoes: [],
      criadas: 0,
      existentes: 0,
      revisao: [{ motivo: error instanceof Error ? error.message : "Falha ao preparar concilia\xE7\xE3o autom\xE1tica." }]
    };
  }
};
var autoMetadata = (result) => ({
  coleta_automatica: true,
  auto_conciliacao: {
    criadas: Number(result?.criadas || 0),
    existentes: Number(result?.existentes || 0),
    conciliacoes: asArray2(result?.conciliacoes).map((item) => ({
      id: item?.id || null,
      criada: Boolean(item?.criada),
      protocolo: item?.protocolo || null,
      lote: item?.lote || null
    })),
    revisao: asArray2(result?.revisao).map((item) => ({
      protocolo: item?.protocolo || null,
      lote: item?.lote || null,
      motivo: trim6(item?.motivo).slice(0, 500)
    }))
  }
});
async function syncAnalysis(admin, config, convenio, runtime) {
  const { data: concs, error } = await admin.from("conciliacoes").select("id, protocolo, status, codigo_prestador_operadora").eq("tenant_id", convenio.tenant_id).eq("convenio_id", convenio.id).not("protocolo", "is", null).not("status", "in", "(cancelada,quitada)").order("updated_at", { ascending: false }).limit(120);
  if (error) throw error;
  const mappings = configuredProviderCodes(config);
  const canonicalByKey = new Map(mappings.map((item) => [providerKey2(item.codigo), item.codigo]));
  const grouped = /* @__PURE__ */ new Map();
  let semCodigo = 0;
  for (const row of concs || []) {
    const protocol = trim6(row.protocolo);
    if (!protocol) continue;
    const rawCode = trim6(row.codigo_prestador_operadora);
    const key = providerKey2(rawCode);
    const code = key ? canonicalByKey.get(key) || rawCode : "";
    if (!code && mappings.length > 1) {
      semCodigo += 1;
      continue;
    }
    const group = grouped.get(code) || /* @__PURE__ */ new Set();
    group.add(protocol);
    grouped.set(code, group);
  }
  if (!grouped.size) {
    return { requisicoes: 0, mensagens: 0, processadas_automaticamente: 0, ignorados_sem_codigo: semCodigo, detalhe: "sem protocolos eleg\xEDveis com identidade de prestador definida" };
  }
  let requests = 0;
  let messages = 0;
  let createdConciliations = 0;
  let reviewItems = 0;
  let processedAutomatically = 0;
  let processingErrors = 0;
  let messagesAwaitingReview = 0;
  for (const [code, protocolSet] of grouped.entries()) {
    const protocols = [...protocolSet];
    const scopedConfig = configForCode(config, code);
    for (let offset = 0; offset < protocols.length; offset += 30) {
      const batch = protocols.slice(offset, offset + 30);
      const request = requestDemonstrative(scopedConfig, digits(convenio.registro_ans || convenio.codigo_ans), { tipo: "ANALISE_CONTA", protocolos: batch });
      const endpoint = endpointFor(scopedConfig, "solicitacao_demonstrativo");
      const response = await fetchTiss(endpoint, scopedConfig, request.xml);
      const text = await response.text();
      requireSoap(response, text);
      const auto = await safeAutoConciliation(admin, convenio, scopedConfig, text);
      const reviewCount = asArray2(auto.revisao).length;
      const linkedId = auto.conciliacoes.length === 1 ? auto.conciliacoes[0].id : null;
      const queued = await persistIncomingXml({
        admin,
        tenantId: convenio.tenant_id,
        convenioId: convenio.id,
        conciliacaoId: linkedId,
        requestProtocol: request.requestProtocol,
        expectedType: request.expectedType,
        endpoint,
        httpStatus: response.status,
        requestedVersion: scopedConfig.versao_padrao || TISS_DEFAULT_VERSION,
        xml: text,
        origem: "webservice",
        metadataExtra: autoMetadata(auto)
      });
      const processing = await processQueuedReturn(queued, runtime, { allow: reviewCount === 0 });
      requests += 1;
      createdConciliations += Number(auto.criadas || 0);
      reviewItems += reviewCount;
      if (!queued?.duplicate) messages += 1;
      if (processing.status === "processado") processedAutomatically += 1;
      if (processing.status === "revisao") messagesAwaitingReview += 1;
      if (processing.status === "erro") processingErrors += 1;
    }
  }
  return {
    requisicoes: requests,
    mensagens: messages,
    grupos_prestador: grouped.size,
    ignorados_sem_codigo: semCodigo,
    conciliacoes_criadas: createdConciliations,
    itens_revisao_auto_conciliacao: reviewItems,
    mensagens_aguardando_revisao: messagesAwaitingReview,
    processadas_automaticamente: processedAutomatically,
    erros_processamento_automatico: processingErrors
  };
}
async function syncResources(admin, config, convenio, runtime) {
  const { data: resources, error } = await admin.from("recursos").select("id, conciliacao_id, numero_protocolo, status, updated_at").eq("tenant_id", convenio.tenant_id).not("numero_protocolo", "is", null).not("status", "in", "(deferido,indeferido,cancelado)").order("updated_at", { ascending: false }).limit(100);
  if (error) throw error;
  const conciliacaoIds = [...new Set((resources || []).map((row) => trim6(row.conciliacao_id)).filter(Boolean))];
  const codeByConciliacao = /* @__PURE__ */ new Map();
  if (conciliacaoIds.length) {
    const { data: concs, error: concError } = await admin.from("conciliacoes").select("id, codigo_prestador_operadora").eq("tenant_id", convenio.tenant_id).eq("convenio_id", convenio.id).in("id", conciliacaoIds);
    if (concError) throw concError;
    for (const row of concs || []) codeByConciliacao.set(String(row.id), trim6(row.codigo_prestador_operadora));
  }
  const mappings = configuredProviderCodes(config);
  const canonicalByKey = new Map(mappings.map((item) => [providerKey2(item.codigo), item.codigo]));
  const unique = /* @__PURE__ */ new Map();
  let semCodigo = 0;
  for (const row of resources || []) {
    const protocol = trim6(row.numero_protocolo);
    if (!protocol || unique.has(protocol)) continue;
    const conciliacaoId = trim6(row.conciliacao_id) || null;
    const rawCode = conciliacaoId ? trim6(codeByConciliacao.get(conciliacaoId)) : "";
    const key = providerKey2(rawCode);
    const code = key ? canonicalByKey.get(key) || rawCode : "";
    if (!code && mappings.length > 1) {
      semCodigo += 1;
      continue;
    }
    unique.set(protocol, { conciliacaoId, code });
  }
  let requests = 0;
  let messages = 0;
  let processedAutomatically = 0;
  let processingErrors = 0;
  for (const [protocol, item] of [...unique.entries()].slice(0, 50)) {
    const scopedConfig = configForCode(config, item.code);
    const endpoint = endpointFor(scopedConfig, "status_recurso_glosa");
    const xml = requestStatusResource(scopedConfig, digits(convenio.registro_ans || convenio.codigo_ans), protocol);
    const response = await fetchTiss(endpoint, scopedConfig, xml);
    const text = await response.text();
    requireSoap(response, text);
    const queued = await persistIncomingXml({
      admin,
      tenantId: convenio.tenant_id,
      convenioId: convenio.id,
      conciliacaoId: item.conciliacaoId,
      requestProtocol: protocol,
      expectedType: "STATUS_RECURSO_GLOSA",
      endpoint,
      httpStatus: response.status,
      requestedVersion: scopedConfig.versao_padrao || TISS_DEFAULT_VERSION,
      xml: text,
      origem: "webservice",
      metadataExtra: { coleta_automatica: true }
    });
    const processing = await processQueuedReturn(queued, runtime);
    requests += 1;
    if (!queued?.duplicate) messages += 1;
    if (processing.status === "processado") processedAutomatically += 1;
    if (processing.status === "erro") processingErrors += 1;
  }
  return {
    requisicoes: requests,
    mensagens: messages,
    ignorados_sem_codigo: semCodigo,
    processadas_automaticamente: processedAutomatically,
    erros_processamento_automatico: processingErrors
  };
}
async function syncPayments(admin, config, convenio, runtime) {
  const paymentType = trim6(config.tipo_demonstrativo_pagamento_auto);
  if (!paymentType) return { requisicoes: 0, mensagens: 0, processadas_automaticamente: 0, detalhe: "tipo de demonstrativo de pagamento n\xE3o configurado" };
  if (!["1", "3"].includes(paymentType)) throw new Error("Tipo autom\xE1tico de demonstrativo inv\xE1lido. Use 1 (pagamento) ou 3 (pagamento odontol\xF3gico), conforme Tabela 53 ANS.");
  const paymentKind = paymentType === "3" ? "PAGAMENTO_ODONTOLOGICO" : "PAGAMENTO";
  const competence = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
  const mappings = configuredProviderCodes(config);
  const configs = mappings.length > 1 ? mappings.map((item) => withProviderCode(config, item.codigo)) : [config];
  let requests = 0;
  let messages = 0;
  let createdConciliations = 0;
  let reviewItems = 0;
  let processedAutomatically = 0;
  let processingErrors = 0;
  let messagesAwaitingReview = 0;
  for (const scopedConfig of configs) {
    const request = requestDemonstrative(scopedConfig, digits(convenio.registro_ans || convenio.codigo_ans), { tipo: paymentKind, tipo_demonstrativo: paymentType, competencia: competence });
    const endpoint = endpointFor(scopedConfig, "solicitacao_demonstrativo");
    const response = await fetchTiss(endpoint, scopedConfig, request.xml);
    const text = await response.text();
    requireSoap(response, text);
    const auto = await safeAutoConciliation(admin, convenio, scopedConfig, text);
    const reviewCount = asArray2(auto.revisao).length;
    const linkedId = auto.conciliacoes.length === 1 ? auto.conciliacoes[0].id : null;
    const queued = await persistIncomingXml({
      admin,
      tenantId: convenio.tenant_id,
      convenioId: convenio.id,
      conciliacaoId: linkedId,
      expectedType: request.expectedType,
      endpoint,
      httpStatus: response.status,
      requestedVersion: scopedConfig.versao_padrao || TISS_DEFAULT_VERSION,
      xml: text,
      origem: "webservice",
      metadataExtra: autoMetadata(auto)
    });
    const processing = await processQueuedReturn(queued, runtime, { allow: reviewCount === 0 });
    requests += 1;
    createdConciliations += Number(auto.criadas || 0);
    reviewItems += reviewCount;
    if (!queued?.duplicate) messages += 1;
    if (processing.status === "processado") processedAutomatically += 1;
    if (processing.status === "revisao") messagesAwaitingReview += 1;
    if (processing.status === "erro") processingErrors += 1;
  }
  return {
    requisicoes: requests,
    mensagens: messages,
    competencia: competence,
    grupos_prestador: configs.length,
    tipo_demonstrativo: paymentType,
    tipo: paymentKind,
    conciliacoes_criadas: createdConciliations,
    itens_revisao_auto_conciliacao: reviewItems,
    mensagens_aguardando_revisao: messagesAwaitingReview,
    processadas_automaticamente: processedAutomatically,
    erros_processamento_automatico: processingErrors
  };
}
async function runConfig(admin, config, runtime) {
  assertTissVersion(config.versao_padrao || TISS_DEFAULT_VERSION);
  const { data: convenio, error } = await admin.from("convenios").select("id, tenant_id, nome, registro_ans, codigo_ans").eq("id", config.convenio_id).maybeSingle();
  if (error) throw error;
  if (!convenio?.tenant_id) throw new Error("Conv\xEAnio/tenant n\xE3o encontrado para sincroniza\xE7\xE3o.");
  const types = asArray2(config.tipos_demonstrativos).map((item) => String(item));
  const details = {};
  if (types.includes("ANALISE_CONTA")) details.analise_conta = await syncAnalysis(admin, config, convenio, runtime);
  if (types.includes("RETORNO_RECURSO_GLOSA")) details.recurso_glosa = await syncResources(admin, config, convenio, runtime);
  if (types.includes("PAGAMENTO") || types.includes("PAGAMENTO_ODONTOLOGICO")) details.pagamento = await syncPayments(admin, config, convenio, runtime);
  await admin.from("convenios_integracao").update({
    ultima_sincronizacao_em: nowIso(),
    ultima_sincronizacao_status: "sucesso",
    ultima_sincronizacao_detalhes: details,
    updated_at: nowIso()
  }).eq("id", config.id);
  return { convenio_id: convenio.id, nome: convenio.nome, status: "sucesso", detalhes: details };
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ success: false, error: "M\xE9todo n\xE3o permitido." }, 405);
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    if (!supabaseUrl || !serviceRoleKey) throw new HttpError(500, "Configura\xE7\xE3o interna do Supabase indispon\xEDvel.");
    const syncKey = await verifyKey(admin, req);
    const runtime = { supabaseUrl, serviceRoleKey, syncKey };
    const { data: configs, error } = await admin.from("convenios_integracao").select("*").eq("ativo", true).eq("sincronizacao_automatica", true).limit(100);
    if (error) throw error;
    const due = (configs || []).filter(shouldRun);
    const results = [];
    for (const config of due) {
      try {
        results.push(await runConfig(admin, config, runtime));
      } catch (error2) {
        const message = error2 instanceof Error ? error2.message : "Falha desconhecida na sincroniza\xE7\xE3o.";
        await admin.from("convenios_integracao").update({
          ultima_sincronizacao_em: nowIso(),
          ultima_sincronizacao_status: "erro",
          ultima_sincronizacao_detalhes: { erro: message.slice(0, 1500) },
          updated_at: nowIso()
        }).eq("id", config.id);
        results.push({ convenio_id: config.convenio_id, status: "erro", erro: message });
      }
    }
    return json({ success: true, data: { elegiveis: due.length, processados: results.length, resultados: results } });
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    return json({ success: false, error: error instanceof Error ? error.message : "Erro interno." }, status);
  }
});
