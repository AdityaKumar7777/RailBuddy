const drawings = [
  <g transform="translate(10 5) rotate(-6 100 70)">
    {[0, 1, 2].map((i) => (
      <g key={i} transform={'translate(' + (i % 2 ? 5 : 0) + ' ' + (81 - i * 23) + ')'}>
        <rect x="22" y="0" width="132" height="32" rx="12" fill={['#76352d', '#aa6146', '#cf7655'][i]} />
        <path
          fill={['#b5523d', '#d17453', '#ed9871'][i]}
          d="M28 3Q29 0 79-16Q84-18 95-18L175-16Q191-16 187-1V5L150 25V13L145 6L130 3Z"
        />
        <rect x="25" y="3" width="126" height="24" rx="11" fill={['#cf714d', '#e78d67', '#f4a37a'][i]} />
        <path
          d="M40 17H137Q144 14 139 12H32"
          fill="none"
          stroke="#ac4d35"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M56 27V3L106-17M71 27V3L120-17M127 27V3L172-16"
          fill="none"
          stroke="#ffe0ad"
          strokeWidth="5"
        />
        <path d="M93 0L136-17M114 0L157-17" stroke="#ffbc88" strokeWidth="2" />
      </g>
    ))}
  </g>,
  <g transform="rotate(14 100 70)">
    <path
      d="M101 13V113q0 14-12 14t-12-12"
      stroke="#34374a"
      strokeWidth="6"
      fill="none"
      strokeLinecap="round"
    />
    <path
      fill="#2d497b"
      d="M16 74Q34 20 101 15Q165 20 185 74Q165 57 141 75Q114 56 99 73Q69 57 56 75Q37 58 16 74"
    />
    <path
      fill="#426ab5"
      d="M16 74Q34 18 101 15Q54 32 56 75Q37 58 16 74M101 15Q134 33 141 75Q114 56 99 73Z"
    />
    <path fill="#719be6" d="M101 15Q60 32 56 75Q78 59 99 73Z" />
  </g>,
  <g transform="rotate(-9 106 75)">
    <path fill="#244d53" d="M81 14H140L181 38L160 77L145 69V118H65V69L49 77L29 38L74 14Z" />
    <path fill="#329681" d="M81 14H140L179 37L158 71L140 60V113H65V61L46 69L29 38L74 14Z" />
    <path d="M85 14Q97 48 124 14" fill="#185a52" stroke="#60c6aa" strokeWidth="6" />
    <path fill="#268472" d="M73 80L135 71L73 74ZM145 32L155 71L140 60Z" />
    <path fill="#4eb39a" d="M110 51H132V67L121 73L110 67Z" />
    <path d="M65 105H138" stroke="#92d9bd" strokeWidth="2" />
  </g>,
  <g>
    {[0, 1].map((i) => (
      <g key={i} transform={'translate(' + (i ? 135 : 72) + ' 68) rotate(' + (i ? 12 : -12) + ')'}>
        <rect x="-25" y="-51" width="51" height="112" rx="25" fill="#123758" />
        <rect x="-25" y="-55" width="51" height="108" rx="25" fill="#296895" />
        <path fill="#ffb44c" d="M-26-32Q0-44 26-32L28 0Q0-14-28 0Z" />
        <path fill="#f48323" d="M-28 0Q-4-15 28 0V10Q0 0-28 10Z" />
        <path stroke="#fff2c5" strokeWidth="4" d="M-26-21Q0-32 26-21" fill="none" />
      </g>
    ))}
  </g>,
  <g transform="translate(2 3) rotate(27 105 70)">
    <rect x="67" y="11" width="84" height="114" rx="12" fill="#1c293e" />
    <rect x="61" y="7" width="82" height="112" rx="10" fill="#485972" />
    <path d="M74 17H131V110H74Z" fill="#4b5d77" />
    <rect x="72" y="16" width="34" height="12" rx="5" fill="#192d47" />
    {[78, 84, 90, 96].map((x) => (
      <circle key={x} fill="#90eaff" r="1.7" cx={x} cy={22} />
    ))}
    <path fill="#f7ca58" d="M106 46L88 72H101L97 89L116 61H103Z" />
    <path d="M86 121H98M110 121H120" stroke="#0e192a" strokeWidth="4" />
  </g>,
  <g transform="rotate(-18 100 70)">
    <g stroke="#8e99ae" strokeWidth="8" strokeLinecap="round">
      <path d="M83 48V15M114 48V15" />
    </g>
    <rect x="60" y="40" width="88" height="79" rx="13" fill="#8491ad" />
    <rect x="58" y="38" width="78" height="74" rx="12" fill="#fdfdfc" />
    <path fill="#d9e1ea" d="M62 105L67 113H133L139 105Z" />
    <rect x="81" y="108" width="30" height="7" rx="3" fill="#17283e" />
    <path fill="#f2ac23" d="M105 54L87 77H98L92 91L110 68H99Z" />
  </g>,
  <g transform="rotate(8 100 70)">
    <path fill="#bc3023" d="M54 14H157L149 39L151 105L157 125H54L60 91L59 44Z" />
    <path fill="#ec5539" d="M54 21H157L150 39L153 118H59L61 69Z" />
    <circle fill="#ffcc54" cx="104" cy="68" r="35" />
    <path fill="#f28626" d="M79 68Q96 53 120 75L115 94L92 92Z" />
    <path d="M54 21H157M54 117H157" stroke="#fa9865" strokeWidth="4" />
    <text
      x="104"
      y="73"
      fill="white"
      fontWeight="900"
      fontSize="21"
      textAnchor="middle"
      transform="rotate(-12 100 65)"
    >
      CRISP
    </text>
  </g>,
  <g transform="rotate(9 100 75)">
    <rect x="86" y="6" width="30" height="14" rx="3" fill="#156dba" />
    <path
      fill="#acd9f2"
      stroke="#75b9df"
      d="M87 20H115V27Q132 42 130 49V115Q130 127 118 127H85Q73 127 73 115V49Q71 40 87 27Z"
    />
    <path stroke="#e0f4ff" strokeWidth="6" d="M85 42L97 29M80 49V115" />
    <path stroke="#76bcdf" strokeWidth="3" d="M74 95H129M74 105H129M74 115H129" />
    <rect x="72" y="55" width="59" height="34" fill="#168ecf" />
    <path d="M101 60Q82 83 101 84Q120 83 101 60" fill="white" />
  </g>,
  <g transform="rotate(-5 100 70)">
    <rect x="55" y="38" width="94" height="86" rx="17" fill="#e29236" />
    <rect x="59" y="35" width="86" height="85" rx="15" fill="#ffc259" />
    <rect x="55" y="24" width="94" height="18" rx="5" fill="#379665" />
    <rect x="55" y="56" width="94" height="49" fill="#fff6cc" />
    <g fill="#c38a5a">
      <circle cx="87" cy="73" r="7" />
      <circle cx="117" cy="73" r="7" />
      <circle cx="102" cy="83" r="16" />
    </g>
    <path stroke="#573934" strokeWidth="4" strokeLinecap="round" d="M95 80h1M108 80h1M101 88h2" />
  </g>,
  <g>
    <path d="M39 66Q50 123 108 123T180 66" fill="#337a78" />
    <path d="M47 70Q57 116 113 116T179 68" fill="#57afa6" />
    <ellipse cx="109" cy="68" rx="71" ry="29" fill="#f2f7ee" />
    <ellipse cx="109" cy="69" rx="63" ry="23" fill="#f8c56b" />
    <path stroke="#599e59" strokeWidth="7" d="M87 57l15 5M127 73l14-8M94 81l13-10" />
    <path stroke="#da6525" strokeWidth="8" d="M69 69l7 2M136 60l-7 2" />
    <path stroke="#8d7162" strokeWidth="8" d="M95 74L43 17" strokeLinecap="round" />
  </g>,
  <g transform="rotate(-6 100 70)">
    <rect x="77" y="13" width="56" height="37" rx="9" fill="none" stroke="#a32833" strokeWidth="9" />
    <rect x="33" y="33" width="148" height="88" rx="13" fill="#972736" />
    <rect x="28" y="29" width="143" height="85" rx="12" fill="#e1484b" />
    <path d="M100 44V99M73 72H127" stroke="#fff" strokeWidth="17" />
    <path d="M42 29H60M140 29H158" stroke="#952034" strokeWidth="6" />
  </g>,
]
export default function ProductArt({ id }) {
  return (
    <svg viewBox="0 0 210 147" className="product-art" aria-hidden="true">
      <ellipse fill="#112542" opacity=".09" cx="105" cy="125" rx="66" ry="7" />
      {drawings[id]}
    </svg>
  )
}
