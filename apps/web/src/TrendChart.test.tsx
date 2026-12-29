import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { sevenDayAverage, TrendChart } from './TrendChart';
const now=Date.parse('2026-12-29T12:00:00');
it('averages only the seven days up to each weigh-in',()=>{
 expect(sevenDayAverage([{at:'2026-12-01',value:70},{at:'2026-12-04',value:72},{at:'2026-12-20',value:68}]).map(x=>x.value)).toEqual([70,71,68]);
});
it('asks for more entries before drawing a trend, then labels the scale and dates',()=>{
 const draw=(points:{at:string;value:number}[])=>renderToStaticMarkup(<TrendChart points={points} label="Bodyweight" unit="kg" average now={now}/>);
 expect(draw([])).toContain('No bodyweight recorded yet');
 expect(draw([{at:'2026-12-20',value:70}])).toContain('2 more entries to see a trend');
 const html=draw([{at:'2026-11-20',value:71},{at:'2026-12-10',value:70},{at:'2026-12-28',value:69}]);
 expect(html).toContain('<polyline');expect(html).toContain('lowest 69, highest 71 kg');expect(html).toContain('7-day average');expect(html).toContain('>3M<');
 expect(draw([{at:'2026-12-26',value:70},{at:'2026-12-27',value:70},{at:'2026-12-28',value:70}])).not.toContain('NaN');
});
