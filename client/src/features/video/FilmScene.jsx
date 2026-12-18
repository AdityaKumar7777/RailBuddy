// Original vector vignettes double as poster artwork and local demo footage.
// All movement is a function of the playhead, so pausing and seeking are deterministic.
const palettes = [
  ['#163265', '#fc9573', '#fbbd82', '#b35465', '#633767', '#242448'],
  ['#072444', '#117f9d', '#9ee4dc', '#357a95', '#08486a', '#051e3e'],
  ['#8954a3', '#fc8c94', '#ffdb99', '#c15974', '#813e66', '#452955'],
  ['#194464', '#76a993', '#f2dfa3', '#427f76', '#235856', '#082e3b'],
  ['#231454', '#694599', '#e577af', '#7a4799', '#482d78', '#170f43'],
  ['#96433a', '#e89b59', '#ffe7ab', '#c77749', '#a34e42', '#56283e'],
]
const list = (n) => Array.from({ length: n }, (_, i) => i)
export default function FilmScene({ id, seconds = 0, playing = false }) {
  const [night, mid, light, far, close, front] = palettes[id]
  const uid = (playing ? 'player' : 'card') + id
  const t = seconds
  return (
    <svg viewBox="0 0 640 360" role="img" aria-label="Original illustrated scene" className="w-full">
      <defs>
        <linearGradient id={'sky' + uid} x2="0" y2="1">
          <stop stopColor={night} />
          <stop offset=".63" stopColor={mid} />
          <stop offset="1" stopColor={light} />
        </linearGradient>
        <linearGradient id={'shadow' + uid} x2="0" y2="1">
          <stop stopColor={front} stopOpacity="0" />
          <stop offset="1" stopColor={front} />
        </linearGradient>
      </defs>
      <path d="M0 0H640V360H0Z" fill={'url(#sky' + uid + ')'} />
      {list(70).map((i) => (
        <circle
          key={i}
          cx={(i * 167 + 2) % 640}
          cy={(i * i * 37) % 141}
          r={0.5 + (i % 3) * 0.4}
          fill="white"
          opacity={0.55 + 0.38 * Math.sin(t + i)}
        />
      ))}
      <circle
        cx={id === 4 ? 380 : 430}
        cy={132 + Math.sin(t / 22) * 22}
        r={id === 4 ? 99 : 70}
        fill={light}
      />
      {id !== 4 &&
        list(8).map((i) => (
          <ellipse
            key={i}
            cx={((i * 147 + t * 4) % 820) - 90}
            cy={80 + ((i * 37) % 98)}
            rx={51 + i * 4}
            ry={3 + (i % 4)}
            fill={light}
            opacity=".42"
          />
        ))}
      {id === 2 ? (
        <g>
          {list(21).map((i) => (
            <g key={i} transform={'translate(' + (32 * i - 4) + ' ' + (92 + ((i * i * 13) % 98)) + ')'}>
              <rect width="36" height="220" fill={far} />
              {list(6).map((w) => (
                <path
                  key={w}
                  d={'M6 ' + (17 + w * 16) + 'h9m4 0h8'}
                  stroke={light}
                  opacity={w % 2 ? '.35' : '.8'}
                  strokeWidth="6"
                />
              ))}
            </g>
          ))}
          <path
            d="M0 252V162H72V215H131V126H145V105H150V76H153V105H162V126H182V228H212V165H271V235H331V197H380V227H450V157H488V102H528V211H557V161H640V360H0Z"
            fill={close}
          />
          <path d="M0 249H640V285H0Z" fill={front} />
          {list(10).map((i) => (
            <rect
              key={i}
              x={((15 + i * 63 + t * 34) % 730) - 55}
              y={257 + (i % 2) * 12}
              width="29"
              height="4"
              fill={i % 2 ? light : mid}
            />
          ))}
        </g>
      ) : (
        <>
          <path d="M0 184L137 77L218 159L287 121L404 212L474 180L555 120L640 195V360H0Z" fill={far} />
          <path
            d="M80 122L137 77L196 137L139 101L128 118L127 102ZM520 146L555 120L594 154L558 134L547 143L542 136Z"
            fill={light}
            opacity=".65"
          />
          <path d="M0 178L75 155L166 185L209 170L345 211L523 172L580 192L640 181V360H0Z" fill={close} />
          {id === 1 || id === 5 ? (
            <g>
              <path d="M0 207H640V360H0Z" fill={mid} />
              {list(60).map((i) => (
                <rect
                  key={i}
                  x={i % 2 ? 425 + Math.sin(i * 7) * 43 + 10 * Math.sin(i + t * 1.3) : (i * 49) % 600}
                  y={208 + ((i * 31) % 116)}
                  width={24 * Math.sin(i + t) + 30}
                  height="2"
                  rx="2"
                  fill={light}
                  opacity={i % 2 ? '.65' : '.27'}
                />
              ))}
              <g
                transform={
                  'translate(250 ' + (218 + 4 * Math.sin(t)) + ') rotate(' + Math.sin(t * 0.5) * 3 + ')'
                }
              >
                <path d="M-81 0H96L72 23H-48Z" fill={front} />
                <path d="M-2-121V-6H-76Z" fill="#fff4d8" />
                <path d="M4-104V-6H75Z" fill={light} />
                <path d="M0-132V0" stroke={front} strokeWidth="4" />
              </g>
            </g>
          ) : (
            <path d="M0 199L140 208L240 265L393 270L548 210L640 202V360H0Z" fill={front} />
          )}
          {id === 3 &&
            list(26).map((i) => (
              <path
                key={i}
                d="M0 0L27-51H16L35-99H25L48-172L71-99H61L80-51H69L96 0Z"
                transform={
                  'translate(' +
                  (i * 29 - 50) +
                  ' ' +
                  (189 + 80 * Math.sin(i * 0.142)) +
                  ') scale(' +
                  ((i % 3) * 0.16 + 0.5) +
                  ')'
                }
                fill={front}
              />
            ))}
        </>
      )}
      {id === 0 && (
        <g transform={'translate(319 ' + (115 + Math.sin(t / 2) * 18) + ')'}>
          <path d="M-52 0a52 52 0 1 1 104 0Q52 31 11 68H-11Q-52 31-52 0" fill="#f0583b" />
          <path d="M-8 68Q-62-35 0-52Q62-35 8 68" fill={light} />
          <path d="M-12 69H12L7 94H-7Z" fill={front} />
        </g>
      )}
      {id === 4 && (
        <g transform={'translate(379 ' + (132 + Math.sin(t / 22) * 22) + ') rotate(-14)'}>
          <ellipse rx="175" ry="23" stroke="#fed6d5" strokeWidth="8" fill="none" />
          <path d="M-99 0a99 99 0 0 1 198 0" fill={light} />
          <circle cx={175 * Math.sin(t * 0.6)} cy={-26 * Math.cos(t * 0.6)} r="9" fill="#fff8dc" />
        </g>
      )}
      {id !== 4 &&
        list(5).map((i) => (
          <path
            key={i}
            transform={
              'translate(' +
              (((300 + i * 25 + t * 10) % 700) - 45) +
              ' ' +
              (76 + (i % 3) * 9 + Math.sin(t + i) * 6) +
              ')'
            }
            d={
              'M-10 ' +
              (-4 + Math.sin(t * 4 + i) * 4) +
              'Q-3 -4 0 0Q4 -4 10 ' +
              (-4 + Math.sin(t * 4 + i) * 4)
            }
            fill="none"
            stroke={front}
            strokeWidth="2.5"
          />
        ))}
      <path d="M0 228H640V360H0Z" fill={'url(#shadow' + uid + ')'} />
    </svg>
  )
}
