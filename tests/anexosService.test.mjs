import test from 'node:test'
import assert from 'node:assert/strict'
const bucket = 'anexos'
const privateScheme = 'medsync-private://anexos/'
const extrair = (url) => { if (!url || typeof url !== 'string') return ''; if (url.startsWith(privateScheme)) return decodeURIComponent(url.slice(privateScheme.length).split('?')[0]); const marcadores = [`/storage/v1/object/public/${bucket}/`, `/storage/v1/object/sign/${bucket}/`, `/storage/v1/object/authenticated/${bucket}/`]; for (const marcador of marcadores) { const indice = url.indexOf(marcador); if (indice >= 0) return decodeURIComponent(url.slice(indice + marcador.length).split('?')[0]) } return '' }
const sanitizar = (valor, fallback = 'arquivo') => String(valor || fallback).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || fallback
test('extrai storage_path de URL pública legada', () => { assert.equal(extrair('https://x.supabase.co/storage/v1/object/public/anexos/t1/nf/a.pdf'), 't1/nf/a.pdf') })
test('extrai caminho de URL assinada removendo query string', () => { assert.equal(extrair('https://x.supabase.co/storage/v1/object/sign/anexos/t1/xml/a.xml?token=abc'), 't1/xml/a.xml') })
test('extrai caminho do localizador privado interno', () => { assert.equal(extrair('medsync-private://anexos/t1/documentos/NF%2001.pdf'), 't1/documentos/NF 01.pdf') })
test('não trata URL externa como objeto do bucket', () => { assert.equal(extrair('https://operadora.example/doc.pdf'), '') })
test('sanitiza nomes para caminho de storage', () => { assert.equal(sanitizar('NF João 01.pdf'), 'NF_Joao_01.pdf'); assert.equal(sanitizar('nota fiscal', 'documentos'), 'nota_fiscal') })
