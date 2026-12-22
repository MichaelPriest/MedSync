import { diagnosticsFieldClass } from './DiagnosticsUI.jsx'
const control=diagnosticsFieldClass
export default function ResultFields({fields,values,onChange,readOnly=false,prefix='result-'}) {
  return <div className="space-y-3">{fields.map(f=><fieldset disabled={readOnly} className="space-y-1" key={f.id}>
    <label className="block text-sm font-medium" htmlFor={prefix+f.id}>{f.label}{f.required?' *':''}{f.unit?' ('+f.unit+')':''}</label>
    {f.type==='textarea'?<textarea id={prefix+f.id} className={control} rows={3} value={values[f.id]??''} onChange={e=>onChange(f.id,e.target.value)}/>
      :f.type==='choice'?<select id={prefix+f.id} className={control} value={values[f.id]??''} onChange={e=>onChange(f.id,e.target.value)}><option value="">Selecione</option>{f.options?.map((o,i)=><option key={i}>{o}</option>)}</select>
      :f.type==='multichoice'?<div id={prefix+f.id} className="space-y-1" role="group" aria-label={f.label}>{f.options?.map((o,i)=><label className="flex items-center gap-2 text-sm" key={i}><input type="checkbox" checked={(values[f.id]??[]).includes(o)} onChange={e=>onChange(f.id,e.target.checked?[...(values[f.id]??[]),o]:(values[f.id]??[]).filter(v=>v!==o))}/>{o}</label>)}</div>
      :f.type==='boolean'?<select id={prefix+f.id} className={control} value={values[f.id]===undefined?'':String(values[f.id])} onChange={e=>onChange(f.id,e.target.value===''?undefined:e.target.value==='true')}><option value="">Selecione</option><option value="true">Sim</option><option value="false">Não</option></select>
      :<input id={prefix+f.id} className={control} type={f.type==='number'?'number':'text'} step={f.type==='number'?'any':undefined} value={values[f.id]??''} onChange={e=>onChange(f.id,f.type==='number'&&e.target.value!==''?Number(e.target.value):e.target.value)}/>}
  </fieldset>)}</div>
}
