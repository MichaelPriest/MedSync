// Synthetic manifest only. No DICOM objects, files, network, actual UIDs or patient data.
const fail=code=>{throw new Error(code)}
export function syntheticManifest(study,accession) {
  if(!study?.ref?.startsWith('DEMO-')||!accession?.startsWith('DEMO-IMG:'))fail('PACS_ESTUDO_INVALIDO')
  return {simulated:true,accession,studyRef:study.ref,modality:study.modality,series:[{ref:study.ref+':SERIES:1',instances:[study.ref+':INSTANCE:1',study.ref+':INSTANCE:2']}]}
}
export function verifyManifest(study,accession,manifest) {
  const expected=syntheticManifest(study,accession)
  if(manifest?.simulated!==true||manifest.accession!==accession||manifest.studyRef!==study.ref||manifest.modality!==study.modality)fail('PACS_IDENTIDADE_DIVERGENTE')
  // Accept only deterministic fixture; never persist arbitrary metadata or medical file contents.
  const series=manifest.series
  if(!Array.isArray(series)||series.length!==1||series[0]?.ref!==expected.series[0].ref||!Array.isArray(series[0]?.instances)||series[0].instances.length!==2||series[0].instances.some((v,i)=>v!==expected.series[0].instances[i]))fail('PACS_MANIFESTO_INVALIDO')
  return expected
}
