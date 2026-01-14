interface HeartRateData {
  timestamp: string;
  value: number;
}

interface HeartRateChartProps {
  data: HeartRateData[];
  height?: number;
}

export default function HeartRateChart({ data, height = 256 }: HeartRateChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center border-2 border-dashed border-[var(--border-medium)] rounded-lg">
        <div className="text-center">
          <svg className="w-12 h-12 mx-auto mb-3 text-[var(--ink-tertiary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          <p className="text-[var(--ink-secondary)]">No heart rate data available</p>
        </div>
      </div>
    );
  }

  // Sort data by timestamp and take last 50 points for performance
  const sortedData = [...data]
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    .slice(-50);

  // Calculate chart dimensions and scaling
  const padding = { top: 20, right: 30, bottom: 40, left: 50 };
  const width = 800; // Will be responsive via viewBox
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  // Find min/max for scaling
  const values = sortedData.map(d => d.value);
  const minValue = Math.floor(Math.min(...values) * 0.95); // Add 5% padding
  const maxValue = Math.ceil(Math.max(...values) * 1.05);
  const valueRange = maxValue - minValue;

  // Create points for the line
  const points = sortedData.map((d, i) => {
    const x = padding.left + (i / (sortedData.length - 1)) * chartWidth;
    const y = padding.top + chartHeight - ((d.value - minValue) / valueRange) * chartHeight;
    return { x, y, value: d.value, timestamp: d.timestamp };
  });

  // Create SVG path
  const linePath = points.map((p, i) =>
    `${i === 0 ? 'M' : 'L'} ${p.x},${p.y}`
  ).join(' ');

  // Create area path (for gradient fill)
  const areaPath = linePath +
    ` L ${points[points.length - 1].x},${padding.top + chartHeight}` +
    ` L ${points[0].x},${padding.top + chartHeight} Z`;

  // Y-axis labels
  const yAxisLabels = [
    { value: maxValue, y: padding.top },
    { value: Math.round((maxValue + minValue) / 2), y: padding.top + chartHeight / 2 },
    { value: minValue, y: padding.top + chartHeight }
  ];

  // X-axis labels (show first, middle, last)
  const xAxisLabels = [
    { text: new Date(sortedData[0].timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), x: padding.left },
    { text: new Date(sortedData[Math.floor(sortedData.length / 2)].timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), x: padding.left + chartWidth / 2 },
    { text: new Date(sortedData[sortedData.length - 1].timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), x: padding.left + chartWidth }
  ];

  // Calculate average
  const avgValue = Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);

  return (
    <div>
      {/* Stats */}
      <div className="flex flex-wrap gap-4 sm:gap-6 mb-4">
        <div className="min-w-[70px]">
          <p className="text-xs text-[var(--ink-tertiary)] uppercase tracking-wide">Average</p>
          <p className="text-xl sm:text-2xl font-display text-[var(--burgundy)]">{avgValue} <span className="text-xs sm:text-sm text-[var(--ink-tertiary)]">bpm</span></p>
        </div>
        <div className="min-w-[70px]">
          <p className="text-xs text-[var(--ink-tertiary)] uppercase tracking-wide">Min</p>
          <p className="text-xl sm:text-2xl font-display text-[var(--columbia-blue)]">{minValue} <span className="text-xs sm:text-sm text-[var(--ink-tertiary)]">bpm</span></p>
        </div>
        <div className="min-w-[70px]">
          <p className="text-xs text-[var(--ink-tertiary)] uppercase tracking-wide">Max</p>
          <p className="text-xl sm:text-2xl font-display text-[var(--burgundy)]">{maxValue} <span className="text-xs sm:text-sm text-[var(--ink-tertiary)]">bpm</span></p>
        </div>
        <div className="min-w-[70px]">
          <p className="text-xs text-[var(--ink-tertiary)] uppercase tracking-wide">Data Points</p>
          <p className="text-xl sm:text-2xl font-display text-[var(--ink)]">{sortedData.length}</p>
        </div>
      </div>

      {/* Chart */}
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto"
          style={{ maxHeight: `${height}px` }}
        >
          {/* Gradient definition */}
          <defs>
            <linearGradient id="heartRateGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgb(159, 18, 57)" stopOpacity="0.2" />
              <stop offset="100%" stopColor="rgb(159, 18, 57)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {yAxisLabels.map((label, i) => (
            <line
              key={i}
              x1={padding.left}
              y1={label.y}
              x2={padding.left + chartWidth}
              y2={label.y}
              stroke="rgb(212, 206, 202)"
              strokeWidth="1"
              strokeDasharray="4,4"
              opacity="0.5"
            />
          ))}

          {/* Area fill */}
          <path
            d={areaPath}
            fill="url(#heartRateGradient)"
          />

          {/* Line */}
          <path
            d={linePath}
            fill="none"
            stroke="rgb(159, 18, 57)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data points */}
          {points.map((point, i) => (
            <g key={i}>
              <circle
                cx={point.x}
                cy={point.y}
                r="4"
                fill="white"
                stroke="rgb(159, 18, 57)"
                strokeWidth="2"
                className="transition-all hover:r-6"
              >
                <title>{`${point.value} bpm\n${new Date(point.timestamp).toLocaleString()}`}</title>
              </circle>
            </g>
          ))}

          {/* Y-axis */}
          <line
            x1={padding.left}
            y1={padding.top}
            x2={padding.left}
            y2={padding.top + chartHeight}
            stroke="rgb(166, 161, 158)"
            strokeWidth="1"
          />

          {/* X-axis */}
          <line
            x1={padding.left}
            y1={padding.top + chartHeight}
            x2={padding.left + chartWidth}
            y2={padding.top + chartHeight}
            stroke="rgb(166, 161, 158)"
            strokeWidth="1"
          />

          {/* Y-axis labels */}
          {yAxisLabels.map((label, i) => (
            <text
              key={i}
              x={padding.left - 10}
              y={label.y}
              textAnchor="end"
              alignmentBaseline="middle"
              fill="rgb(107, 102, 99)"
              fontSize="12"
              fontWeight="500"
            >
              {label.value}
            </text>
          ))}

          {/* X-axis labels */}
          {xAxisLabels.map((label, i) => (
            <text
              key={i}
              x={label.x}
              y={padding.top + chartHeight + 25}
              textAnchor="middle"
              fill="rgb(107, 102, 99)"
              fontSize="12"
              fontWeight="500"
            >
              {label.text}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}
