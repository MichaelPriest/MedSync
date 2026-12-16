import test from 'node:test'
import assert from 'node:assert/strict'
import * as browser from '../src/utils/tissRetornoNormalizer.js'
import * as edge from '../supabase/functions/_shared/tiss-return.ts'

for (const [label,runtime] of [['frontend',browser],['edge',edge]]) {
  test(label+': versões explícitas reconhecidas sem inferência a partir de identificadores',()=>{
    for (const v of ['4.01.00','4.02.00','4.03.00']) {
      assert.equal(runtime.detectTissReturnVersion('<ans:Padrao xmlns:ans="urn:tiss">'+v+'</ans:Padrao>'),v)
      assert.equal(runtime.detectTissReturnVersion('<Padrao-extra>'+v+'</Padrao-extra>'),null)
      assert.equal(runtime.detectTissReturnVersion('<Padrao>'+v+'</Padrao>'),v)
    }
  })
}
