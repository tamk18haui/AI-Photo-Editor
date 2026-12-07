import { apiClient } from './apiClient';

export type EditorDocument = Record<string, unknown>;
export interface ProjectInfo {
  id: number; name: string; ownerId: number; canvasWidth: number;
  canvasHeight: number; thumbnailUrl: string | null;
  createdAt: string; updatedAt: string;
}
export interface StateSaved {projectId:number; savedAt:string; stateVersion:number}
// Serializes section-level read/modify/write within a single browser tab.
const stateQueues=new Map<number,Promise<unknown>>();
export const editorStateApi = {
  update: (id:number,merge:(latest:EditorDocument)=>EditorDocument):Promise<EditorDocument>=>{
    const prior=stateQueues.get(id)??Promise.resolve();
    const job=prior.catch(()=>{}).then(async()=>{
      const latest=await editorStateApi.load(id);
      const next=merge(latest);
      await editorStateApi.save(id,next);
      return next;
    });
    stateQueues.set(id,job);
    const clear=()=>{if(stateQueues.get(id)===job)stateQueues.delete(id);};
    void job.then(clear,clear);return job;
  },
  project: async (id:number): Promise<ProjectInfo> =>
    (await apiClient.get<ProjectInfo>(`/projects/${id}`)).data,
  load: async (id:number): Promise<EditorDocument> =>
    (await apiClient.get<EditorDocument>(`/projects/${id}/state`)).data,
  save: async (id:number, state:EditorDocument, expectedStateVersion?:number): Promise<StateSaved> =>
    (await apiClient.put<StateSaved>(`/projects/${id}/state`,state,{
      params:expectedStateVersion===undefined?undefined:{expectedStateVersion},
    })).data,
};
