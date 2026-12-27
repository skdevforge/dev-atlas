import type {AuthorizedGithubGraph} from './authorizedGithubContract.mjs'
export const INSTANT_LIMITS: Readonly<{files:number;fileBytes:number;sourceBytes:number}>
export type InstantProgress={phase:string;done:number;total:number}
export type InstantResult={graph:AuthorizedGithubGraph;candidateCount:number;skipped:number}
export function parseInstantRepository(input:unknown):string|null
export function instantShareLink(repository:string,commit:string):string
export function readInstantLink(search:string):{repository:string;commit:string}|null
export function scanPublicInstant(input:string,options?:{commit?:string;fetcher?:typeof fetch;signal?:AbortSignal;onProgress?:(progress:InstantProgress)=>void}):Promise<InstantResult>
export function createInstantDemo():AuthorizedGithubGraph
