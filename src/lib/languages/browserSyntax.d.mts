import type {RepositorySymbol} from '../symbolIndex.mjs'
import type {AdapterImport} from './adapters.mjs'
export type PythonRoute={framework:string;method:string;route:string;name:string;line:number;handlerLine:number;offset:number}
export type BrowserSyntax={ok:boolean;grammar:string;symbols:RepositorySymbol[];imports:AdapterImport[];reason?:string;pythonRoutes?:{routes:PythonRoute[];truncated:boolean}}
export function parseBrowserSyntax(file:{path:string;language:string;content:string},limit?:number):Promise<BrowserSyntax|null>
