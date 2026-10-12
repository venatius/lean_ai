import { beforeEach,expect,it,vi } from 'vitest';
const bridge=vi.hoisted(()=>({native:vi.fn(),save:vi.fn()}));
vi.mock('./native',()=>({isNative:bridge.native,nativeSpeech:{saveText:bridge.save}}));
import { saveExport } from './export';
beforeEach(()=>{vi.clearAllMocks();bridge.native.mockReturnValue(true)});
it('passes exact original Unicode content to the native picker',async()=>{bridge.save.mockResolvedValue({saved:true});const content='{"history":"é🥗","revisions":[1,2]}';expect(await saveExport(content,'json')).toBe('saved');expect(bridge.save).toHaveBeenCalledWith({content,format:'json',filename:expect.stringMatching(/^lean-export-\d{4}-\d{2}-\d{2}\.json$/)})});
it('reports cancellation without pretending data was saved',async()=>{bridge.save.mockResolvedValue({saved:false});expect(await saveExport('original','csv')).toBe('cancelled')});
it('surfaces a failed native write without a browser fallback',async()=>{bridge.save.mockRejectedValue(Error('write failed'));await expect(saveExport('original','json')).rejects.toThrow('write failed')});
