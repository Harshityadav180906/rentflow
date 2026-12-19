import { formatINR } from '../lib/format';

export default function RevenueChart({ data = [] }) {
  if (!data.length) {
    return <p className="muted text-sm">No billing history yet.</p>;
  }

  const maxValue = Math.max(
    1,
    ...data.flatMap((d) => [Number(d.billed || 0), Number(d.collected || 0)])
  );

  const width = 620;
  const height = 220;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 36;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const slotW = innerW / data.length;
  const barW = Math.min(26, slotW * 0.32);

  const yFor = (val) => padTop + innerH - (val / maxValue) * innerH;

  return (
    <div className="chart-box">
      <div className="chart-legend mb-2">
        <span><i className="legend-dot" style={{ background: '#94a3b8' }} />Billed</span>
        <span><i className="legend-dot" style={{ background: '#2563eb' }} />Collected</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img" aria-label="6 month revenue chart">
        {[0, 0.25, 0.5, 0.75, 1].map((step) => {
          const val = maxValue * step;
          const y = yFor(val);
          return (
            <g key={step}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeDasharray={step === 0 ? 'none' : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill="currentColor"
                fillOpacity="0.6"
              >
                {val >= 1000 ? `${Math.round(val / 1000)}k` : Math.round(val)}
              </text>
            </g>
          );
        })}

        {data.map((item, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const billedH = Math.max(2, (item.billed / maxValue) * innerH);
          const collH = Math.max(2, (item.collected / maxValue) * innerH);
          return (
            <g key={item.month}>
              <rect
                x={cx - barW - 2}
                y={yFor(item.billed)}
                width={barW}
                height={item.billed > 0 ? billedH : 2}
                rx="4"
                fill="#94a3b8"
                fillOpacity="0.7"
              >
                <title>{`${item.label} Billed: ${formatINR(item.billed)}`}</title>
              </rect>
              <rect
                x={cx + 2}
                y={yFor(item.collected)}
                width={barW}
                height={item.collected > 0 ? collH : 2}
                rx="4"
                fill="#2563eb"
              >
                <title>{`${item.label} Collected: ${formatINR(item.collected)}`}</title>
              </rect>
              <text
                x={cx}
                y={height - 12}
                textAnchor="middle"
                fontSize="11"
                fill="currentColor"
                fillOpacity="0.75"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
