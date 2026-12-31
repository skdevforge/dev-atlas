import {SOURCE_LANGUAGES} from './adapters.mjs'
export function syntaxGrammar(file) {
  if (/\.tsx$/i.test(file.path)) return 'tsx'
  if (file.language === 'typescript') return 'typescript'
  if (file.language === 'javascript') return 'javascript'
  if (file.language==='csharp')return 'c_sharp'
  if (SOURCE_LANGUAGES.includes(file.language)) return file.language
  return null
}
export const isJsGrammar=grammar=>['javascript','typescript','tsx'].includes(grammar)
