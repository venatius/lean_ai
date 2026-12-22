import { beforeEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { workout } from '@lean/workout';
import type { Profile } from '@lean/shared';
import type { AppStore } from './store';
import { emptySnapshot } from './model';
import { Body } from './Body';
import { Coach } from './Coach';
import { VoiceControls } from './VoiceControls';

const fixture=vi.hoisted(()=>({store:null as AppStore|null}));
vi.mock('./store',()=>({useApp:()=>fixture.store}));
vi.mock('./Analytics',()=>({Analytics:()=>null}));
const profile:Profile={id:'synthetic',name:'Synthetic',age:30,sex:'male',heightCm:175,weightKg:75,activityFactor:1.55,goal:'maintain',targetRateKgPerWeek:0,daysPerWeek:3,sessionMinutes:60,limitations:'',createdAt:'2026-01-01T00:00:00.000Z'};
beforeEach(()=>{fixture.store={snapshot:structuredClone(emptySnapshot),profile,equipment:workout.defaultEquipment[0],workout} as AppStore});

it('gives the empty Body a navigation CTA while retaining all muscle choices and a separate caveat disclosure',()=>{
 const html=renderToStaticMarkup(<Body openWorkout={()=>{}}/>);
 expect(html).toContain('Log a working set and your map starts to fill in.');
 expect(html).toContain('Open workout');expect(html).not.toContain('Start workout</button>');
 expect(html).toContain('How this is estimated');expect(html).toContain('body-estimate-caption');
 const choices=html.slice(html.indexOf('class="body-muscle-buttons"'),html.indexOf('class="body-estimate-details"'));
 expect((choices.match(/aria-pressed=/g)??[])).toHaveLength(18);
 expect(html).toContain('class="body-unknown">Unknown');
 expect(html).not.toContain('class="body-unknown"><strong>');
});

it('puts suggestions and the controlled draft in one dock following the thread and retains cloud disclosure',()=>{
 const html=renderToStaticMarkup(<Coach draft="Keep this draft" onDraftChange={()=>{}} openSettings={()=>{}}/>);
 expect(html.indexOf('coach-thread"')).toBeLessThan(html.indexOf('coach-compose-dock'));
 const dock=html.slice(html.indexOf('coach-compose-dock'));
 expect(dock.indexOf('coach-chip-row')).toBeLessThan(dock.indexOf('coach-composer'));
 expect(dock).toContain('Keep this draft');expect(dock).toContain('Open voice controls');
 expect(html).toContain('What Coach can do');expect(html).toContain('Free providers may retain or use inputs');
 expect(html).not.toContain('coach-side-panel');
});

it('explains voice-off state beside its actionable settings recovery without requesting audio',()=>{
 const callback=vi.fn();
 const html=renderToStaticMarkup(<VoiceControls enabled={false} summary="" openSettings={callback} onTranscript={callback} onText={callback} onProposal={callback} read={()=>''}/>);
 expect(html).toContain('voice-off-row');expect(html).toContain('Voice is off. Turn it on here or in Settings.');
 expect(html).toContain('Enable in Settings');expect(html).toContain('disabled=""');
 expect(callback).not.toHaveBeenCalled();
});
