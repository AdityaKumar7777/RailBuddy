import { useEffect, useState } from 'react'
import { backend } from '../../services/backend'

const shift = (date, days) => new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10)

export function useTrainReports(trip, requests) {
  const [reports,set] = useState({})
  const [cycle,refresh] = useState(0)
  const key = JSON.stringify(requests)
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) refresh(n=>n+1)
    },300000)
    return () => clearInterval(timer)
  },[])
  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      for (const {id,dep,offset} of JSON.parse(key)) {
        if (reports[id]?.cycle === cycle) continue
        async function load() {
          let date = trip.firstRun
          if (id !== trip.incoming) {
            const {data} = await backend('/rail/schedule?train='+id)
            if (!active) return
            const stop = data.find(s=>s.code===trip.from)
            if (stop?.dep == null || !Number.isFinite(stop.dep)) throw Error('Transfer stop or departure missing.')
            date = shift(trip.date,offset-Math.floor(stop.dep/1440))
          }
          const {data} = await backend('/rail/schedule-live?'+new URLSearchParams({train:id,date}))
          if (data.date !== date || !Array.isArray(data.stops)) throw Error('Transfer stop or departure missing.')
          return data
        }
        load().then(data=>({data}),e=>({error:e.message || 'Live report unavailable'})).then(result=>{
          if (active) set(prev=>({...prev,[id]:{cycle,...result}}))
        })
      }
    },350)
    return () => {active=false;clearTimeout(timer)}
  },[key,cycle,trip.firstRun,trip.date,trip.from,trip.incoming])
  return reports
}
