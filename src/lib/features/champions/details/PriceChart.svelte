<script lang="ts">
    import { createChart, ColorType } from 'lightweight-charts';
    import type { Snippet } from 'svelte';

    // The data format expected from your database
    type PricePoint = {
        recorded_at: string;
        price: number;
    };

    let { data = [] }: { data: PricePoint[] } = $props();
    
    let chartContainer: HTMLDivElement;
    let chart: any;

    $effect(() => {
        if (!chartContainer || data.length === 0) return;

        // 1. Initialize the chart inside our bound container
        chart = createChart(chartContainer, {
            layout: {
                background: { type: ColorType.Solid, color: 'transparent' }, 
                textColor: '#8b949e', // Soft gray text
            },
            grid: {
                vertLines: { color: 'rgba(255, 255, 255, 0.05)' },
                horzLines: { color: 'rgba(255, 255, 255, 0.05)' },
            },
            rightPriceScale: {
                borderVisible: false,
            },
            timeScale: {
                borderVisible: false,
                timeVisible: true, // Shows hours/minutes, great for daily tracking
            },
            autoSize: true, // Automatically resizes with the container
        });

        // 2. Add a line series (You could also use addAreaSeries or addCandlestickSeries)
        const lineSeries = chart.addAreaSeries({
            lineColor: '#d4af37', // Your gold accent color
            topColor: 'rgba(212, 175, 55, 0.4)',
            bottomColor: 'rgba(212, 175, 55, 0.0)',
            lineWidth: 2,
        });

// 3. Format your database data for TradingView
        const uniqueDataMap = new Map<number, number>();

        data.forEach(point => {
            // 🐛 FIX 1: Strip the 6-digit microseconds (.\d+) out of the string entirely
            // Turns "2026-06-21T02:38:53.632887+00:00" into "2026-06-21T02:38:53+00:00"
            const safeDateStr = point.recorded_at.replace(/\.\d+/, '');
            
            // Now Mac/Safari can parse it safely without returning NaN!
            const timeInSeconds = Math.floor(new Date(safeDateStr).getTime() / 1000);
            
            // 🐛 FIX 2: A Map automatically prevents duplicate times.
            uniqueDataMap.set(timeInSeconds, Number(point.price));
        });

        // Convert the Map back to an array and sort it chronologically
        const formattedData = Array.from(uniqueDataMap.entries())
            .map(([time, value]) => ({ time, value }))
            .sort((a, b) => a.time - b.time);

        // TradingView needs at least 2 points to draw a line. 
        if (formattedData.length === 1) {
            formattedData.unshift({
                time: formattedData[0].time - 60,
                value: formattedData[0].value
            });
        }

        lineSeries.setData(formattedData);

        // 4. Fit the chart to the data
        chart.timeScale().fitContent();

        // 5. Cleanup function when the component unmounts
        return () => {
            chart.remove();
        };
    });
</script>

<div class="chart-wrapper">
    <div bind:this={chartContainer} class="tv-chart"></div>
</div>

<style>
    .chart-wrapper {
        width: 100%;
        height: 350px;
        background: rgba(10, 10, 15, 0.6);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 12px;
        padding: 16px;
        box-sizing: border-box;
    }

    .tv-chart {
        width: 100%;
        height: 100%;
    }
</style>