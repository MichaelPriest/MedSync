import assert from 'node:assert/strict'
import test from 'node:test'
import { TISS_VERSOES_SUPORTADAS, versaoTissSuportada } from '../src/utils/tissVersionRegistry.js'
import { TISS_RETURN_VERSIONS } from '../src/utils/tissRetornoNormalizer.js'

test('MedSync não oferece compatibilidade operacional para TISS anterior a 4.01.00', () => {
  for (const version of ['3.05.00', '4.00.00', '4.00.01']) {
    assert.equal(versaoTissSuportada(version), false)
    assert.equal(TISS_RETURN_VERSIONS.includes(version), false)
  }
  assert.deepEqual(TISS_VERSOES_SUPORTADAS, ['4.01.00', '4.02.00', '4.03.00'])
})
