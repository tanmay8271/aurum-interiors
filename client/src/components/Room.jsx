import { useId } from "react";

// A drawn room inside an arch. Colours come from the palette prop and change smoothly.
export default function Room({ palette, variant = "living", label = "Illustration of a designed room" }) {
  const uid = useId().replace(/:/g, "");
  const { wall, floor, accent, accent2 } = palette;
  const style = { "--wall": wall, "--floor": floor, "--accent": accent, "--accent2": accent2, "--leaf": "#4C6B4A" };

  return (
    <svg className="room" viewBox="0 0 400 500" role="img" aria-label={label} style={style}>
      <defs>
        <clipPath id={`arch-${uid}`}>
          <path d="M0 500V200A200 200 0 0 1 400 200V500Z" />
        </clipPath>
        <linearGradient id={`glow-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#arch-${uid})`}>
        <rect className="r-wall" width="400" height="500" />
        <rect width="400" height="500" fill={`url(#glow-${uid})`} />
        <rect className="r-floor" y="362" width="400" height="138" />
        <rect y="356" width="400" height="8" fill="#000" opacity="0.12" />
        {[0, 1, 2, 3].map((i) => (
          <line
            key={i}
            x1="0"
            x2="400"
            y1={392 + i * 30}
            y2={392 + i * 30}
            stroke="#000"
            strokeOpacity="0.08"
            strokeWidth="2"
          />
        ))}

        {/* arched window with a beam of light across the floor */}
        <path d="M58 330V190a52 52 0 0 1 104 0v140Z" fill="#FFF3D6" />
        <path d="M110 138v192M58 220h104" stroke="#000" strokeOpacity="0.18" strokeWidth="4" fill="none" />
        <path d="M58 330H162L270 500H110Z" fill="#fff" opacity="0.22" />

        {/* pendant lamp */}
        <line x1="268" y1="0" x2="268" y2="112" stroke="#000" strokeOpacity="0.45" strokeWidth="3" />
        <path d="M238 146a30 30 0 0 1 60 0Z" className="r-accent2" />
        <circle cx="268" cy="150" r="7" fill="#FFF3D6" />

        {variant === "living" && <Living />}
        {variant === "bedroom" && <Bedroom />}
        {variant === "office" && <Office />}
        {variant === "kitchen" && <Kitchen />}
      </g>
    </svg>
  );
}

function Plant({ x = 340, y = 352 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-14 0h28l-5 34h-18Z" fill="#000" opacity="0.35" />
      <ellipse cx="-12" cy="-26" rx="9" ry="26" className="r-leaf" transform="rotate(-28 -12 -26)" />
      <ellipse cx="12" cy="-30" rx="9" ry="28" className="r-leaf" transform="rotate(26 12 -30)" />
      <ellipse cx="0" cy="-36" rx="9" ry="30" className="r-leaf" />
    </g>
  );
}

function Living() {
  return (
    <g>
      <ellipse cx="236" cy="448" rx="150" ry="26" className="r-accent2" opacity="0.55" />
      <rect x="128" y="286" width="224" height="52" rx="20" className="r-accent" />
      <rect x="120" y="318" width="240" height="64" rx="18" className="r-accent" />
      <rect x="120" y="318" width="240" height="64" rx="18" fill="#000" opacity="0.1" />
      <rect x="146" y="298" width="60" height="42" rx="12" className="r-accent2" />
      <rect x="296" y="302" width="44" height="36" rx="12" fill="#FFF3D6" opacity="0.9" />
      <rect x="132" y="382" width="10" height="16" fill="#000" opacity="0.45" />
      <rect x="338" y="382" width="10" height="16" fill="#000" opacity="0.45" />
      <Plant x={52} y={358} />
    </g>
  );
}

function Bedroom() {
  return (
    <g>
      <ellipse cx="220" cy="450" rx="150" ry="24" className="r-accent2" opacity="0.5" />
      <rect x="88" y="214" width="250" height="132" rx="16" className="r-accent" />
      <rect x="88" y="214" width="250" height="132" rx="16" fill="#000" opacity="0.08" />
      <rect x="82" y="326" width="262" height="70" rx="12" fill="#F4EFE6" />
      <rect x="104" y="296" width="92" height="40" rx="14" fill="#FFFDF8" />
      <rect x="226" y="296" width="92" height="40" rx="14" fill="#FFFDF8" />
      <rect x="82" y="352" width="262" height="44" rx="8" className="r-accent2" />
      <rect x="82" y="396" width="262" height="12" fill="#000" opacity="0.3" />
      <rect x="352" y="332" width="34" height="62" rx="4" fill="#000" opacity="0.4" />
      <path d="M358 332a11 11 0 0 1 22 0Z" fill="#FFF3D6" />
    </g>
  );
}

function Office() {
  return (
    <g>
      <rect x="100" y="326" width="250" height="14" rx="3" fill="#000" opacity="0.5" />
      <rect x="112" y="340" width="10" height="64" fill="#000" opacity="0.45" />
      <rect x="328" y="340" width="10" height="64" fill="#000" opacity="0.45" />
      <rect x="170" y="262" width="110" height="64" rx="5" fill="#1b1f1e" />
      <rect x="176" y="268" width="98" height="52" rx="3" className="r-accent" opacity="0.85" />
      <circle cx="200" cy="396" r="30" className="r-accent2" />
      <rect x="194" y="404" width="12" height="40" fill="#000" opacity="0.5" />
      <rect x="296" y="296" width="30" height="30" rx="3" className="r-accent2" />
      <rect x="300" y="236" width="86" height="8" fill="#000" opacity="0.45" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect
          key={i}
          x={304 + i * 13}
          y={214 + (i % 2) * 4}
          width="10"
          height={22 - (i % 2) * 4}
          className={i % 2 ? "r-accent" : "r-accent2"}
        />
      ))}
      <Plant x={60} y={356} />
    </g>
  );
}

function Kitchen() {
  return (
    <g>
      <rect x="60" y="326" width="290" height="94" rx="4" className="r-accent" />
      <rect x="60" y="326" width="290" height="94" fill="#000" opacity="0.1" />
      <rect x="52" y="314" width="306" height="14" rx="3" className="r-accent2" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={74 + i * 96} y="340" width="86" height="68" rx="3" fill="#000" opacity="0.14" />
      ))}
      <circle cx="120" cy="374" r="3" fill="#FFF3D6" />
      <circle cx="216" cy="374" r="3" fill="#FFF3D6" />
      <circle cx="312" cy="374" r="3" fill="#FFF3D6" />
      <rect x="200" y="284" width="46" height="30" rx="4" fill="#000" opacity="0.45" />
      <path d="M176 290l14 24h-28Z" fill="#FFF3D6" opacity="0.9" />
      <rect x="84" y="430" width="26" height="8" rx="4" className="r-accent2" />
      <rect x="96" y="438" width="3" height="40" fill="#000" opacity="0.5" />
      <rect x="150" y="430" width="26" height="8" rx="4" className="r-accent2" />
      <rect x="162" y="438" width="3" height="40" fill="#000" opacity="0.5" />
    </g>
  );
}
