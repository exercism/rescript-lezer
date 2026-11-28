import {parser} from "./parser.js"
import {
  LRLanguage, LanguageSupport, indentNodeProp, foldNodeProp, foldInside, continuedIndent
} from "@codemirror/language"
import {rescriptCompletionSources} from "./complete.js"

// Indents the lines inside a pair of brackets one unit past the line that opens
// them. The closing bracket goes back to that line's indentation. This works for
// nodes where the bracket isn't the first child, such as `switch x {` or `f(`.
function bracketIndent(open, close) {
  return context => {
    let opening = context.node.getChild(open)
    if (!opening || context.pos < opening.to) return null
    let closed = context.node.lastChild?.name == close
    let line = context.textAfter.trimStart()
    let base = context.lineIndent(opening.from)
    if (closed && line.startsWith(close)) return base
    return base + context.unit
  }
}

// Folds the text between a node's opening and closing brackets.
function foldBrackets(open, close) {
  return node => {
    let first = node.getChild(open), last = node.lastChild
    if (!first || !last || last.name != close || last.from - first.to < 1) return null
    return {from: first.to, to: last.from}
  }
}

// The ReScript formatter puts each `| pattern =>` at the same indentation as
// the `switch` line, as in:
//
//   switch x {
//   | Some(v) => v
//   | None => 0
//   }
function switchIndent(context) {
  if (/^\s*\|/.test(context.textAfter)) {
    let opening = context.node.getChild("{")
    if (opening && context.pos >= opening.to) return context.lineIndent(opening.from)
  }
  return bracketIndent("{", "}")(context)
}

// Inside a switch, each case body is indented one unit past its `|`.
function caseIndent(context) {
  if (/^\s*\|/.test(context.textAfter)) return context.lineIndent(context.node.from)
  return context.lineIndent(context.node.from) + context.unit
}

export const rescriptLanguage = LRLanguage.define({
  name: "rescript",
  parser: parser.configure({
    props: [
      indentNodeProp.add({
        "BlockExpression ModuleBody ModuleTypeBody RecordExpression RecordType RecordPattern ListExpression ListPattern DictExpression DictPattern ObjectType":
          bracketIndent("{", "}"),
        "ArrayExpression ArrayPattern PolyVariantType": bracketIndent("[", "]"),
        "CallExpression ParamList ParenthesizedExpression TupleExpression TuplePattern VariantArguments PatternArguments FunctionTypeParamList":
          bracketIndent("(", ")"),
        "SwitchExpression TryExpression": switchIndent,
        SwitchCase: caseIndent,
        "LetValueBinding LetRecBinding TypeBinding ExternalDeclaration": continuedIndent(),
        "JSXElement": context => context.lineIndent(context.node.from) + context.unit,
      }),
      foldNodeProp.add({
        "BlockExpression ModuleBody ModuleTypeBody RecordExpression RecordType ListExpression DictExpression":
          foldInside,
        "SwitchExpression TryExpression": foldBrackets("{", "}"),
        "ArrayExpression": foldInside,
        "CallExpression": foldBrackets("(", ")"),
        BlockComment(tree) { return {from: tree.from + 2, to: tree.to - 2} },
      }),
    ],
  }),
  languageData: {
    commentTokens: {line: "//", block: {open: "/*", close: "*/"}},
    closeBrackets: {brackets: ["(", "[", "{", "\"", "`"]},
    indentOnInput: /^\s*(?:\}|\]|\)|\|)$/,
    wordChars: "'",
  },
})

/// ReScript support for CodeMirror: the language, with highlighting,
/// indentation, folding and completion.
export function rescript() {
  return new LanguageSupport(
    rescriptLanguage,
    rescriptCompletionSources.map(source => rescriptLanguage.data.of({autocomplete: source}))
  )
}
