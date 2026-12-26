import {test} from 'node:test'
import assert from 'node:assert/strict'
import {calendarPeriod,moveCalendar,addCalendarDays} from '../src/lib/diagnosticos/calendar.js'
import {filterAgendaRows} from '../src/lib/diagnosticos/scheduling.js'
test('calendar uses Monday-first weeks including year boundaries',()=>{
 const week=calendarPeriod('2027-01-01','week')
 assert.equal(week.from,'2026-12-28');assert.equal(week.until,'2027-01-03');assert.equal(week.days.length,7)
 assert.deepEqual(calendarPeriod('2026-12-21','day').days,['2026-12-21'])
 assert.equal(moveCalendar('2026-12-28','week',1),'2027-01-04')
})
test('month layout handles leading/trailing dates, leap years, clamped navigation',()=>{
 const feb=calendarPeriod('2024-02-10','month')
 assert.equal(feb.from,'2024-02-01');assert.equal(feb.until,'2024-02-29')
 assert.equal(feb.days[0],'2024-01-29');assert.equal(feb.days.at(-1),'2024-03-03')
 assert.equal(feb.days.length%7,0)
 assert.equal(moveCalendar('2024-01-31','month',1),'2024-02-29')
 assert.equal(moveCalendar('2026-01-31','month',1),'2026-02-28')
 assert.equal(moveCalendar('2026-12-31','month',1),'2027-01-31')
 assert.equal(addCalendarDays('2026-12-31',1),'2027-01-01')
 assert.throws(()=>calendarPeriod('2026-02-30','month'),/INVALIDA/)
 assert.throws(()=>calendarPeriod('2026-02-28','unknown'),/INVALIDA/)
})
test('period, payer and situation filters work together including cancelled vs pending',()=>{
 const rows=[{serviceDate:'2026-12-20',payer:'SUS',status:'requested',startsAt:null},{serviceDate:'2026-12-21',payer:'SUS',status:'requested',startsAt:null},{serviceDate:'2026-12-22',payer:'SUS',status:'cancelled',startsAt:null},{serviceDate:'2026-12-23',payer:'CONVENIO',status:'scheduled',startsAt:'2026-12-23T15:00:00Z'}]
 const period=calendarPeriod('2026-12-21','week')
 assert.equal(filterAgendaRows(rows,{...period,payer:'SUS'}).length,2)
 assert.equal(filterAgendaRows(rows,{...period,payer:'SUS',status:'pending'}).length,1)
 assert.equal(filterAgendaRows(rows,{...period,status:'booked'}).length,1)
 assert.equal(filterAgendaRows(rows,{...period,status:'cancelled'}).length,1)
})
