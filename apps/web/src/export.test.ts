import { afterEach, expect, it, vi } from 'vitest';
import { saveExport } from './export';
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers()});
it('prepares an exact Unicode JSON download and releases its URL after the click',async()=>{
 vi.useFakeTimers();const content='{"history":"é🥗","revisions":[1,2]}';let blob:Blob|undefined;
 const revoke=vi.fn(),click=vi.fn(),link={href:'',download:'',click};
 vi.stubGlobal('URL',{createObjectURL:vi.fn((value:Blob)=>{blob=value;return 'blob:export'}),revokeObjectURL:revoke});
 vi.stubGlobal('document',{createElement:vi.fn(()=>link)});
 expect(await saveExport(content,'json')).toBe('prepared');expect(await blob!.text()).toBe(content);expect(blob!.type).toBe('application/json');expect(link.download).toMatch(/^lean-export-\d{4}-\d{2}-\d{2}\.json$/);expect(click).toHaveBeenCalledOnce();expect(revoke).not.toHaveBeenCalled();vi.advanceTimersByTime(10000);expect(revoke).toHaveBeenCalledWith('blob:export');
});
it('surfaces download failure and still releases the object URL',async()=>{
 vi.useFakeTimers();const revoke=vi.fn();vi.stubGlobal('URL',{createObjectURL:()=> 'blob:export',revokeObjectURL:revoke});vi.stubGlobal('document',{createElement:()=>({click:()=>{throw Error('download blocked')}})});
 await expect(saveExport('original','csv')).rejects.toThrow('download blocked');vi.advanceTimersByTime(10000);expect(revoke).toHaveBeenCalledWith('blob:export');
});
