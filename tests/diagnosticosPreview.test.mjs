import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isDiagnosticsPreview} from '../src/lib/diagnosticos/preview.js'
const env={VERCEL:'1',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'feat/diagnosticos-foundation'}
test('only exact Git preview enables diagnostics sandbox',()=>{
  assert.equal(isDiagnosticsPreview(env),true)
  for(const other of [{...env,VERCEL_ENV:'production'},{...env,VERCEL_ENV:'development'},{...env,VERCEL_GIT_COMMIT_REF:'main'},{...env,VERCEL:undefined},{VITE_DIAGNOSTICOS_PREVIEW:'true'},{}]) assert.equal(isDiagnosticsPreview(other),false)
})
