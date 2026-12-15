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

    import type { DataPoint } from '$lib/types/market';

    let {
        title = 'Asset History',
        priceData = [],
        payoutData = [],
        priceKey = 'price',
        payoutKey = 'payout',
        priceColor = '#3b82f6', // Default blue
        payoutColor = '#9ca3af', // Default silver
        currentPrice = undefined
    }: {
        title?: string;
        priceData: DataPoint[];
        payoutData: DataPoint[];
        priceKey?: string;
        payoutKey?: string;
        priceColor?: string;
        payoutColor?: string;
        currentPrice?: number;
    } = $props();

    type Timeframe = '1D' | '1W' | '1M' | '1Y' | 'ALL';
    let activeTimeframe = $state<Timeframe>('ALL');

    // ✨ Toggles for the lines
    let showPrice = $state(true);
    let showPayout = $state(true);

    let minTime = $derived.by(() => {
        if (activeTimeframe === 'ALL') return undefined;
        const now = new Date().getTime();
        const timeframes = {
            '1D': 24 * 60 * 60 * 1000,
            '1W': 7 * 24 * 60 * 60 * 1000,
            '1M': 30 * 24 * 60 * 60 * 1000,
            '1Y': 365 * 24 * 60 * 60 * 1000
        };
        return now - timeframes[activeTimeframe];
    });

    // Helper function to process and interpolate data for both datasets
    function processData(data: DataPoint[], key: string, liveValue?: number) {
        let mappedData = data
            .map((point) => {
                const safeDateStr = point.recorded_at.replace(/\.\d+/, '').replace(' ', 'T');
                return { x: new Date(safeDateStr).getTime(), y: Number(point[key]) };
            })
            .sort((a, b) => a.x - b.x);

        const hasLiveValue =
            liveValue !== undefined && liveValue !== null && !Number.isNaN(Number(liveValue));

        // ✨ Extend line to current time using live price if provided, otherwise last known value
        if (mappedData.length > 0) {
            const lastPoint = mappedData[mappedData.length - 1];
            const now = new Date().getTime();
            const trailingY = hasLiveValue ? Number(liveValue) : lastPoint.y;

            if (lastPoint.x < now) {
                mappedData.push({ x: now, y: trailingY });
            } else if (lastPoint.y !== trailingY) {
                mappedData.push({ x: lastPoint.x + 1, y: trailingY });
            }
        } else if (hasLiveValue) {
            mappedData.push({ x: new Date().getTime(), y: Number(liveValue) });
        }

        if (minTime) {
            const firstInsideIdx = mappedData.findIndex((p) => p.x >= (minTime as number));
            if (firstInsideIdx > 0) {
                const p1 = mappedData[firstInsideIdx - 1];
                const p2 = mappedData[firstInsideIdx];
                const ratio = p2.x === p1.x ? 0 : ((minTime as number) - p1.x) / (p2.x - p1.x);
                const interpolatedY = p1.y + ratio * (p2.y - p1.y);
                mappedData = [
                    { x: minTime as number, y: interpolatedY },
                    ...mappedData.slice(firstInsideIdx)
                ];
            } else if (firstInsideIdx === -1) {
                mappedData = [];
            }
        }
        return mappedData;
    }

    let chartData = $derived.by(() => {
        const datasets = [];

        if (showPrice && (priceData.length > 0 || currentPrice !== undefined)) {
            datasets.push({
                label: 'Price',
                data: processData(priceData, priceKey, currentPrice),
                borderColor: priceColor,
                backgroundColor: `${priceColor}1A`,
                borderWidth: 2,
                tension: 0,
                pointRadius: 0,
                pointHoverRadius: 5,
                spanGaps: true,
                pointBackgroundColor: priceColor,
                pointBorderColor: '#030712',
                yAxisID: 'y' // ✨ Maps to the left axis
            });
        }

        if (showPayout && payoutData.length > 0) {
            datasets.push({
                label: 'Payout Yield',
                data: processData(payoutData, payoutKey),
                borderColor: payoutColor,
                backgroundColor: `${payoutColor}1A`,
                borderWidth: 2,
                tension: 0,
                pointRadius: 0,
                pointHoverRadius: 5,
                spanGaps: true,
                pointBackgroundColor: payoutColor,
                pointBorderColor: '#030712',
                yAxisID: 'y1' // ✨ Maps to the right axis
            });
        }

        return { datasets };
    });

    let chartOptions = $derived<ChartOptions<'line'>>({
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                mode: 'index',
                intersect: false,
                backgroundColor: 'rgba(10, 10, 15, 0.9)',
                titleColor: '#8b949e',
                borderColor: 'rgba(255, 255, 255, 0.05)',
                borderWidth: 1,
                padding: 10
            }
        },
        scales: {
            x: {
                type: 'time',
                min: minTime,
                time: {
                    tooltipFormat: 'MMM d, h:mm a',
                    displayFormats: { day: 'MMM d', hour: 'MMM d, h a' }
                },
                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                ticks: { color: '#8b949e', maxTicksLimit: 8 }
            },
            y: {
                type: 'linear',
                display: showPrice,
                position: 'left',
                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                ticks: { color: priceColor },
                border: { display: false }
            },
            y1: {
                type: 'linear',
                display: showPayout,
                position: 'right',
                grid: { drawOnChartArea: false },
                ticks: { color: payoutColor },
                border: { display: false }
            }
        }
    });

    let crosshairX: number | null = null;
    const crosshairPlugin = {
        id: 'crosshair_combined',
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
    <div class="header-left">
        <h3 class="chart-title">{title}</h3>

        <div class="dataset-toggles">
            <button
                class="toggle-btn"
                class:active={showPrice}
                style:--active-color={priceColor}
                style:--active-bg="{priceColor}26"
                onclick={() => (showPrice = !showPrice)}
            >
                Price
            </button>
            <button
                class="toggle-btn"
                class:active={showPayout}
                style:--active-color={payoutColor}
                style:--active-bg="{payoutColor}26"
                onclick={() => (showPayout = !showPayout)}
            >
                Payout
            </button>
        </div>
    </div>

    <div class="filter-controls">
        {#each ['1D', '1W', '1M', '1Y', 'ALL'] as tf}
            <button
                class="filter-btn"
                class:active={activeTimeframe === tf}
                onclick={() => (activeTimeframe = tf as Timeframe)}
            >
                {tf}
            </button>
        {/each}
    </div>
</div>

<div class="chart-wrapper">
    {#if priceData.length > 0 || payoutData.length > 0 || currentPrice !== undefined}
        <Line data={chartData} options={chartOptions} plugins={[crosshairPlugin]} />
    {:else}
        <div class="empty-state">No chart data available.</div>
    {/if}
</div>

<style>
    .chart-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
        flex-wrap: wrap;
        gap: 12px;
    }
    .header-left {
        display: flex;
        align-items: center;
        gap: 16px;
    }
    .chart-title {
        margin: 0;
        font-size: 1.1rem;
        color: #e5e7eb;
    }

    .dataset-toggles,
    .filter-controls {
        display: flex;
        gap: 8px;
    }

    .filter-btn,
    .toggle-btn {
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

    .filter-btn:hover,
    .toggle-btn:hover {
        background: rgba(255, 255, 255, 0.05);
        color: #e5e7eb;
    }

    .filter-btn.active {
        background: rgba(255, 255, 255, 0.1);
        border-color: #e5e7eb;
        color: #e5e7eb;
    }

    .toggle-btn.active {
        background: var(--active-bg);
        border-color: var(--active-color);
        color: var(--active-color);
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
    .empty-state {
        color: #8b949e;
        font-style: italic;
    }
</style>