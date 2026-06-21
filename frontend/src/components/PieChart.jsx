import React, { useState } from 'react';

/**
 * Pure SVG Pie/Donut Chart
 * Props:
 *   data: Array<{ label: string, value: number, color: string }>
 *   title?: string
 *   size?: number (default 220)
 *   donut?: boolean (default true)
 *   showLegend?: boolean (default true)
 */
export default function PieChart({ data = [], title, size = 220, donut = true, showLegend = true }) {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const validData = data.filter(d => d.value > 0);
  const total = validData.reduce((sum, d) => sum + d.value, 0);

  if (validData.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)', fontSize: '13px' }}>
        No data available for this chart.
      </div>
    );
  }

  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 10;
  const innerRadius = donut ? radius * 0.55 : 0;

  // Build pie segments
  let cumulativeAngle = -Math.PI / 2; // start from top

  const segments = validData.map((d, i) => {
    const fraction = d.value / total;
    const angle = fraction * 2 * Math.PI;
    const startAngle = cumulativeAngle;
    const endAngle = cumulativeAngle + angle;
    cumulativeAngle += angle;

    const x1 = cx + radius * Math.cos(startAngle);
    const y1 = cy + radius * Math.sin(startAngle);
    const x2 = cx + radius * Math.cos(endAngle);
    const y2 = cy + radius * Math.sin(endAngle);

    const ix1 = cx + innerRadius * Math.cos(startAngle);
    const iy1 = cy + innerRadius * Math.sin(startAngle);
    const ix2 = cx + innerRadius * Math.cos(endAngle);
    const iy2 = cy + innerRadius * Math.sin(endAngle);

    const largeArc = angle > Math.PI ? 1 : 0;

    let pathD;
    if (donut) {
      pathD = [
        `M ${x1} ${y1}`,
        `A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`,
        `L ${ix2} ${iy2}`,
        `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${ix1} ${iy1}`,
        'Z'
      ].join(' ');
    } else {
      pathD = [
        `M ${cx} ${cy}`,
        `L ${x1} ${y1}`,
        `A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`,
        'Z'
      ].join(' ');
    }

    // Label position (midpoint of arc)
    const midAngle = startAngle + angle / 2;
    const labelR = radius * 0.75;
    const labelX = cx + labelR * Math.cos(midAngle);
    const labelY = cy + labelR * Math.sin(midAngle);
    const pct = (fraction * 100).toFixed(1);

    return { pathD, color: d.color, label: d.label, value: d.value, pct, labelX, labelY, fraction };
  });

  const isHovered = hoveredIndex !== null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
      {title && (
        <h4 style={{ fontFamily: 'Outfit', fontSize: '15px', margin: 0, color: 'var(--text-primary)' }}>{title}</h4>
      )}

      <div style={{ position: 'relative', display: 'inline-block' }}>
        <svg width={size} height={size} style={{ display: 'block', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.1))' }}>
          {segments.map((seg, i) => (
            <path
              key={i}
              d={seg.pathD}
              fill={seg.color}
              stroke="#fff"
              strokeWidth="2"
              style={{
                cursor: 'pointer',
                transform: hoveredIndex === i ? `translate(${Math.cos(-Math.PI/2 + (i + 0.5) * 2 * Math.PI / validData.length) * 6}px, ${Math.sin(-Math.PI/2 + (i + 0.5) * 2 * Math.PI / validData.length) * 6}px)` : 'none',
                transformBox: 'fill-box',
                transformOrigin: 'center',
                transition: 'transform 0.2s ease, opacity 0.2s ease',
                opacity: isHovered && hoveredIndex !== i ? 0.6 : 1,
              }}
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
            />
          ))}

          {/* Center text for donut */}
          {donut && (
            <g>
              {hoveredIndex !== null ? (
                <>
                  <text x={cx} y={cy - 8} textAnchor="middle" fontSize="13" fill="var(--text-secondary)" fontFamily="Outfit">
                    {segments[hoveredIndex]?.label?.length > 10
                      ? segments[hoveredIndex]?.label?.slice(0, 10) + '…'
                      : segments[hoveredIndex]?.label}
                  </text>
                  <text x={cx} y={cy + 12} textAnchor="middle" fontSize="18" fontWeight="700" fill="var(--text-primary)" fontFamily="Outfit">
                    {segments[hoveredIndex]?.pct}%
                  </text>
                </>
              ) : (
                <>
                  <text x={cx} y={cy - 8} textAnchor="middle" fontSize="12" fill="var(--text-muted)" fontFamily="Outfit">
                    Total
                  </text>
                  <text x={cx} y={cy + 12} textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--text-primary)" fontFamily="Outfit">
                    ₹{total.toFixed(0)}
                  </text>
                </>
              )}
            </g>
          )}
        </svg>
      </div>

      {/* Tooltip on hover */}
      {hoveredIndex !== null && segments[hoveredIndex] && (
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-light)',
          borderRadius: '8px',
          padding: '8px 14px',
          fontSize: '13px',
          color: 'var(--text-primary)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
          minWidth: '160px',
          textAlign: 'center'
        }}>
          <strong style={{ color: segments[hoveredIndex].color }}>{segments[hoveredIndex].label}</strong>
          <div>₹{segments[hoveredIndex].value.toFixed(2)} ({segments[hoveredIndex].pct}%)</div>
        </div>
      )}

      {/* Legend */}
      {showLegend && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 14px', justifyContent: 'center', maxWidth: `${size + 40}px` }}>
          {segments.map((seg, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
                opacity: isHovered && hoveredIndex !== i ? 0.5 : 1,
                transition: 'opacity 0.2s'
              }}
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <span style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                backgroundColor: seg.color,
                flexShrink: 0,
                display: 'inline-block'
              }} />
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                {seg.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
