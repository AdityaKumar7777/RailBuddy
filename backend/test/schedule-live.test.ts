import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Railway,observation} from '../src/provider'
import {coreData} from '../src/railcore'
test('Schedule exposes a dated station report without changing journey observations',async()=>{
 const q={train:'11072',date:'2026-12-19'}
 const time=Date.now()
 const data=coreData('status',q,{success:true,data:{train_number:q.train,journey_date:q.date,
 status:'AT_STATION',current_station_code:'BPL',last_reported_at:new Date(time).toISOString(),
 stations:[{station_code:'BPL',timing_basis:'reported',delay_arrival_minutes:12,platform_number:2}]}})
 const api=new Railway({} as any,async()=> '')
 api.get=async()=>data
 const report=await api.lookup('schedule-live',q)
 assert.equal(report.current,'BPL')
 assert.equal(report.stops[0].delay,12)
 assert.deepEqual(observation(data,'BPL','arrival',time),{observed:time,delay:12,pf:'2',cancelled:false})
 await assert.rejects(api.lookup('schedule-live',{...q,date:'2026-12-20'}))
})
