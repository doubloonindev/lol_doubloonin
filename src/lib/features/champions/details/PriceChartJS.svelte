<script lang="ts">
    import { Line } from 'svelte-chartjs';
    import {
        Chart as ChartJS,
        Title,
        Tooltip,
        Legend,
        LineElement,
        LinearScale,
        PointElement,
        TimeScale,
        type ChartOptions 
    } from 'chart.js';
    import 'chartjs-adapter-date-fns'; 

    ChartJS.register(Title, Tooltip, Legend, LineElement, LinearScale, PointElement, TimeScale);

    type DataPoint = { recorded_at: string; price?: number; payout?: number };

    // ✨ Accept both datasets as props
    let { data = [], payoutData = [] }: { data: DataPoint[], payoutData: DataPoint[] } = $props();

    type Timeframe = '1D' | '1W' | '1M' | '1Y' | 'ALL';
    let activeTimeframe = $state<Timeframe>('ALL');
    
    // ✨ State to control the toggle
    let showPayout = $state(false);

    let chartData = $derived({
        datasets: [
            // Dataset 1: The Gold Price Line
            {
                label: 'Price (DBL)',
                data: data.map(point => {
                    const safeDateStr = point.recorded_at.replace(/\.\d+/, '').replace(' ', 'T');
                    return { x: new Date(safeDateStr).getTime(), y: Number(point.price) };
                }),
                borderColor: '#d4af37', 
                backgroundColor: 'rgba(212, 175, 55, 0.1)',
                borderWidth: 2,
                tension: 0, 
                pointRadius: 3, 
                pointBackgroundColor: '#d4af37',
                pointBorderColor: '#030712',
                yAxisID: 'y', // Assign to the left axis
            },
            
            // ✨ Dataset 2: The Silver Payout Line (Conditionally rendered)
            ...(showPayout ? [{
                label: 'Payout',
                data: payoutData.map(point => {
                    const safeDateStr = point.recorded_at.replace(/\.\d+/, '').replace(' ', 'T');
                    return { x: new Date(safeDateStr).getTime(), y: Number(point.payout) };
                }),
                borderColor: '#9ca3af', // Silver/gray to contrast the gold
                backgroundColor: 'transparent',
                borderWidth: 2,
                //borderDash: [5, 5], // Make it a dashed line to visually separate it from price
                // tension: 0,
                pointRadius: 2,
                pointBackgroundColor: '#9ca3af',
                pointBorderColor: '#030712',
                yAxisID: 'y1', // Assign to the new right axis
            }] : [])
        ]
    });

    let chartOptions = $derived<ChartOptions<'line'>>({
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                mode: 'nearest',
                intersect: false,
                axis: 'x',
                backgroundColor: 'rgba(10, 10, 15, 0.9)',
                titleColor: '#8b949e',
                bodyColor: '#e5e7eb', // Changed to a neutral color since it now shows two values
                borderColor: 'rgba(255, 255, 255, 0.05)',
                borderWidth: 1,
                padding: 10,
            }
        },
        scales: {
            x: {
                type: 'time', 
                min: (() => {
                    if (activeTimeframe === 'ALL') return undefined;
                    const now = new Date().getTime();
                    const timeframes = {
                        '1D': 24 * 60 * 60 * 1000,
                        '1W': 7 * 24 * 60 * 60 * 1000,
                        '1M': 30 * 24 * 60 * 60 * 1000,
                        '1Y': 365 * 24 * 60 * 60 * 1000,
                    };
                    return now - timeframes[activeTimeframe];
                })(),
                time: { tooltipFormat: 'MMM d, h:mm a', displayFormats: { day: 'MMM d', hour: 'MMM d, h a' } },
                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                ticks: { color: '#8b949e', maxTicksLimit: 8 }
            },
            y: {
                type: 'linear',
                display: true,
                position: 'left',
                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                ticks: { color: '#d4af37' }, // Tint left ticks gold
                border: { display: false }
            },
            // ✨ The New Right-Side Payout Axis
            y1: {
                type: 'linear',
                display: showPayout, // Only show the axis if the line is visible
                position: 'right',
                grid: { drawOnChartArea: false }, // Prevent overlapping grid lines
                ticks: { color: '#9ca3af' }, // Tint right ticks silver
                border: { display: false }
            }
        }
    });

    let crosshairX: number | null = null;
    const crosshairPlugin = {
        id: 'crosshair',
        afterEvent: (chart: any, args: any) => {
            const { type, x, y } = args.event;
            const { left, right, top, bottom } = chart.chartArea;
            if (type === 'mousemove' && x >= left && x <= right && y >= top && y <= bottom) {
                crosshairX = x;
            } else if (type === 'mouseout') {
                crosshairX = null; 
            }
        },
        afterDraw: (chart: any) => {
            if (crosshairX !== null) {
                const ctx = chart.ctx;
                const topY = chart.chartArea.top;
                const bottomY = chart.chartArea.bottom;
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(crosshairX, topY);
                ctx.lineTo(crosshairX, bottomY);
                ctx.lineWidth = 1;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'; 
                ctx.stroke();
                ctx.restore();
            }
        }
    };
</script>

<div class="chart-controls">
    <label class="toggle-label">
        <input type="checkbox" bind:checked={showPayout} />
        Overlay Payout History
    </label>

    <div class="filter-controls">
        {#each ['1D', '1W', '1M', '1Y', 'ALL'] as tf}
            <button 
                class="filter-btn" 
                class:active={activeTimeframe === tf} 
                onclick={() => activeTimeframe = tf as Timeframe}
            >
                {tf}
            </button>
        {/each}
    </div>
</div>

<div class="chart-wrapper">
    {#if data.length > 0}
        <Line data={chartData} options={chartOptions} plugins={[crosshairPlugin]} />
    {:else}
        <div class="empty-state">No price history available.</div>
    {/if}
</div>

<style>
    /* ✨ Header Layout */
    .chart-controls {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
    }

    .toggle-label {
        color: #8b949e;
        font-size: 0.85rem;
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        transition: color 0.2s ease;
    }

    .toggle-label:hover {
        color: #e5e7eb;
    }

    /* ✨ Timeframe Filters */
    .filter-controls {
        display: flex;
        gap: 8px;
    }

    .filter-btn {
        background: transparent;
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: #8b949e;
        border-radius: 6px;
        padding: 4px 12px;
        font-size: 0.75rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .filter-btn:hover {
        background: rgba(255, 255, 255, 0.05);
        color: #e5e7eb;
    }

    .filter-btn.active {
        background: rgba(212, 175, 55, 0.15);
        border-color: #d4af37;
        color: #d4af37;
    }

    /* ✨ Chart Container */
    .chart-wrapper {
        width: 100%;
        height: 350px;
        background: rgba(10, 10, 15, 0.6);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 12px;
        padding: 16px;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    
    .empty-state {
        color: #8b949e;
        font-style: italic;
    }
</style>