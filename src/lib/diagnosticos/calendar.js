// Date-only arithmetic, independent of browser timezone. Week starts Monday.
const parse=date=>{
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('DATA_CALENDARIO_INVALIDA')
  const value=new Date(date+'T00:00:00Z')
  if(!Number.isFinite(value.getTime())||value.toISOString().slice(0,10)!==date)throw new Error('DATA_CALENDARIO_INVALIDA')
  return value
}
const key=date=>date.toISOString().slice(0,10)
export function addCalendarDays(date,count){
  if(!Number.isSafeInteger(count))throw new Error('INTERVALO_CALENDARIO_INVALIDO')
  const value=parse(date);value.setUTCDate(value.getUTCDate()+count);return key(value)
}
function monday(date){const value=parse(date);return addCalendarDays(date,-((value.getUTCDay()+6)%7))}
export function calendarPeriod(date,view){
  const value=parse(date)
  if(view==='day')return {from:date,until:date,days:[date]}
  if(view==='week'){
    const from=monday(date)
    return {from,until:addCalendarDays(from,6),days:Array.from({length:7},(_,i)=>addCalendarDays(from,i))}
  }
  if(view==='month'){
    value.setUTCDate(1);const from=key(value),first=monday(from)
    value.setUTCMonth(value.getUTCMonth()+1);value.setUTCDate(0)
    const until=key(value),last=addCalendarDays(monday(until),6)
    const count=Math.round((parse(last)-parse(first))/86400000)+1
    return {from,until,days:Array.from({length:count},(_,i)=>addCalendarDays(first,i))}
  }
  throw new Error('VISAO_CALENDARIO_INVALIDA')
}
export function moveCalendar(date,view,delta){
  if(![-1,1].includes(delta))throw new Error('INTERVALO_CALENDARIO_INVALIDO')
  if(view==='day'||view==='week')return addCalendarDays(date,delta*(view==='week'?7:1))
  if(view!=='month')throw new Error('VISAO_CALENDARIO_INVALIDA')
  const value=parse(date),day=value.getUTCDate();value.setUTCDate(1);value.setUTCMonth(value.getUTCMonth()+delta)
  const last=new Date(value);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0)
  value.setUTCDate(Math.min(day,last.getUTCDate()));return key(value)
}
