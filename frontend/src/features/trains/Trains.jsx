import ServerJourneys from './ServerJourneys'
import './finder.css'
import './connection.css'

export default function Trains() {
  return (
    <>
      <div className="hero fog-banner">
        <div className="wrap">
          <h1>Catch your next train</h1>
          <p>Check fog delays and compare trains to your stop.</p>
        </div>
      </div>
      <div className="wrap train-page ct-page">
        <ServerJourneys />
      </div>
    </>
  )
}
