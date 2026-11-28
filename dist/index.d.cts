import {LRParser} from "@lezer/lr"
import {NodePropSource} from "@lezer/common"
import {LRLanguage, LanguageSupport} from "@codemirror/language"
import {Completion, CompletionSource} from "@codemirror/autocomplete"

export const parser: LRParser
export const rescriptHighlight: NodePropSource

/// The ReScript language, with highlighting, indentation and folding.
export const rescriptLanguage: LRLanguage
/// ReScript support: the language plus completion.
export function rescript(): LanguageSupport

/// Completes the names defined in the file, where they are in scope.
export const localCompletionSource: CompletionSource
/// Completes the values and modules after a module name and a dot, such as `Array.`.
export const memberCompletionSource: CompletionSource
/// Completes keywords, global functions, standard library modules and snippets.
export const builtinCompletionSource: CompletionSource

export const keywords: readonly string[]
export const globals: readonly [string, string][]
export const constructors: readonly string[]
export const builtinTypes: readonly string[]
export const snippets: readonly Completion[]
/// The standard library's modules, each with its values as [name, type] pairs.
export const moduleValues: {readonly [module: string]: readonly [string, string][]}
