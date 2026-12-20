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

    type DataPoint = { recorded_at: string; payout?: number };

    let { data = [] }: { data: DataPoint[] } = $props();

    type Timeframe = '1D' | '1W' | '1M' | '1Y' | 'ALL';
    let activeTimeframe = $state<Timeframe>('ALL');

    let chartData = $derived({
        datasets: [
            {
                label: 'Payout Yield',
                data: data.map(point => {
                    const safeDateStr = point.recorded_at.replace(/\.\d+/, '').replace(' ', 'T');
                    return { x: new Date(safeDateStr).getTime(), y: Number(point.payout) };
                }),
                borderColor: '#9ca3af', 
                backgroundColor: 'rgba(156, 163, 175, 0.1)',
                borderWidth: 2,
                tension: 0,
                pointRadius: 3,
                pointBackgroundColor: '#9ca3af',
                pointBorderColor: '#030712',
            }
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
                bodyColor: '#9ca3af',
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
                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                ticks: { color: '#9ca3af' }, // Silver ticks
                border: { display: false }
            }
        }
    });

    let crosshairX: number | null = null;
    const crosshairPlugin = {
        id: 'crosshair_payout',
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
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(crosshairX, chart.chartArea.top);
                ctx.lineTo(crosshairX, chart.chartArea.bottom);
                ctx.lineWidth = 1;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'; 
                ctx.stroke();
                ctx.restore();
            }
        }
    };
</script>

<div class="chart-header">
    <h3 class="chart-title">Payout History</h3>
    <div class="filter-controls">
        {#each ['1D', '1W', '1M', '1Y', 'ALL'] as tf}
            <button 
                class="filter-btn silver" 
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
        <div class="empty-state">No payout history available.</div>
    {/if}
</div>

<style>
    /* CSS is identical to PriceChart, but we target a silver aesthetic on the active button */
    .chart-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .chart-title { margin: 0; font-size: 1.1rem; color: #e5e7eb; }
    .filter-controls { display: flex; gap: 8px; }
    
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
    .filter-btn:hover { background: rgba(255, 255, 255, 0.05); color: #e5e7eb; }
    
    .filter-btn.silver.active {
        background: rgba(156, 163, 175, 0.15);
        border-color: #9ca3af;
        color: #9ca3af;
    }
    
    .chart-wrapper {
        width: 100%;
        height: 300px;
        background: rgba(10, 10, 15, 0.6);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 12px;
        padding: 16px;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .empty-state { color: #8b949e; font-style: italic; }
</style>