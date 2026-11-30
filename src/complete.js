import {syntaxTree} from "@codemirror/language"
import {snippetCompletion} from "@codemirror/autocomplete"
import {moduleValues} from "./builtins.js"
import {completeWords} from "./complete-words.js"

// A ReScript name, such as `total`, `isLeap'` or `Circle`.
const Identifier = /^[A-Za-z_][\w']*$/

// Nothing is offered inside these, or while a new name is being typed.
const dontComplete = new Set([
  "String", "TemplateString", "Char", "LineComment", "BlockComment", "Number", "RegExpLiteral",
  "VariableDefinition", "PropertyDefinition", "ExceptionName", "AttributeIdentifier", "PolyVariantName"
])

// Returns true if the cursor is somewhere that shouldn't be completed. Inside a
// template string, the code in `${...}` can still be completed.
function blocked(node) {
  for (let cur = node; cur; cur = cur.parent) {
    if (cur.name == "Interpolation") return false
    if (dontComplete.has(cur.name)) return true
  }
  return false
}

// The word being typed, if there is one, and whether it follows a dot.
function wordBefore(context) {
  let word = context.matchBefore(/[A-Za-z_][\w']*$/)
  let from = word ? word.from : context.pos
  let afterDot = context.state.sliceDoc(from - 1, from) == "."
  if (!word && !context.explicit) return null
  return {from, afterDot}
}

const typeContexts = new Set([
  "TypeName", "TypeAlias", "TypeApplication", "FunctionType", "ParameterAnnotation",
  "ReturnTypeAnnotation", "PatternAnnotation", "TypeBody", "TupleType", "ParenthesizedType"
])
const typeContextEnds = new Set(["Script", "BlockExpression", "ModuleBody", "ArrowFunction", "RecordType"])

// True when the cursor is in a type, as in `let x: in|` or `array<str|>`.
function inType(node) {
  for (let cur = node; cur; cur = cur.parent) {
    if (typeContexts.has(cur.name)) return true
    if (typeContextEnds.has(cur.name) || cur.name.endsWith("Expression")) return false
  }
  return false
}

export const keywords = [
  "let", "rec", "and", "type", "module", "open", "include", "external", "exception",
  "if", "else", "switch", "when", "while", "for", "in", "to", "downto", "try", "catch",
  "async", "await", "assert", "mutable", "private", "constraint", "as", "of", "list", "dict",
  "true", "false"
]

// Values that can be used without naming a module.
export const globals = [
  ["ignore", "'a => unit"], ["not", "bool => bool"], ["fst", "(('a, 'b)) => 'a"],
  ["snd", "(('a, 'b)) => 'b"], ["ref", "'a => ref<'a>"], ["incr", "ref<int> => unit"],
  ["decr", "ref<int> => unit"], ["min", "('a, 'a) => 'a"], ["max", "('a, 'a) => 'a"],
  ["compare", "('a, 'a) => int"], ["abs", "int => int"], ["mod", "('a, 'a) => 'a"],
  ["failwith", "string => 'a"], ["invalid_arg", "string => 'a"], ["throw", "exn => 'a"],
  ["panic", "string => 'a"], ["assertEqual", "('a, 'a) => unit"], ["typeof", "'a => Type.t"],
  ["setTimeout", "(unit => unit, int) => timeoutId"], ["clearTimeout", "timeoutId => unit"],
  ["setInterval", "(unit => unit, int) => intervalId"], ["clearInterval", "intervalId => unit"],
  ["encodeURIComponent", "string => string"], ["decodeURIComponent", "string => string"],
  ["null", "nullable<'a>"], ["undefined", "nullable<'a>"]
]

export const constructors = ["Some", "None", "Ok", "Error", "Not_found", "Failure", "Invalid_argument", "Exit"]

export const builtinTypes = [
  "int", "float", "string", "bool", "char", "unit", "array", "list", "option", "result",
  "dict", "promise", "bigint", "exn", "ref", "nullable", "null", "undefined", "unknown"
]

// The top-level modules, such as Array and Belt, and the modules inside each one.
const modulePaths = Object.keys(moduleValues)
export const topModules = [...new Set(modulePaths.map(p => p.split(".")[0]))]

export const snippets = [
  snippetCompletion("let ${name} = ${value}", {label: "let", detail: "binding", type: "keyword"}),
  snippetCompletion("let ${name} = (${params}) => {\n\t${}\n}", {label: "let", detail: "function", type: "keyword"}),
  snippetCompletion("let rec ${name} = (${params}) => {\n\t${}\n}", {label: "let rec", detail: "recursive function", type: "keyword"}),
  snippetCompletion("switch ${value} {\n| ${pattern} => ${result}\n| _ => ${default}\n}", {label: "switch", detail: "pattern match", type: "keyword"}),
  snippetCompletion("if ${condition} {\n\t${}\n}", {label: "if", detail: "block", type: "keyword"}),
  snippetCompletion("if ${condition} {\n\t${}\n} else {\n\t${}\n}", {label: "if", detail: "/ else block", type: "keyword"}),
  snippetCompletion("type ${name} = {\n\t${field}: ${type},\n}", {label: "type", detail: "record", type: "keyword"}),
  snippetCompletion("type ${name} =\n\t| ${Constructor}\n\t| ${Other}", {label: "type", detail: "variant", type: "keyword"}),
  snippetCompletion("module ${Name} = {\n\t${}\n}", {label: "module", detail: "definition", type: "keyword"}),
  snippetCompletion("for ${i} in ${0} to ${n} {\n\t${}\n}", {label: "for", detail: "loop", type: "keyword"}),
  snippetCompletion("for ${i} in ${n} downto ${0} {\n\t${}\n}", {label: "for", detail: "downto loop", type: "keyword"}),
  snippetCompletion("while ${condition} {\n\t${}\n}", {label: "while", detail: "loop", type: "keyword"}),
  snippetCompletion("try {\n\t${}\n} catch {\n| ${Not_found} => ${}\n}", {label: "try", detail: "/ catch block", type: "keyword"}),
  snippetCompletion("exception ${Name}(${string})", {label: "exception", detail: "definition", type: "keyword"}),
]

const builtinOptions = [
  ...keywords.map(label => ({label, type: "keyword"})),
  ...globals.map(([label, detail]) => ({label, detail, type: detail.includes("=>") ? "function" : "variable"})),
  ...constructors.map(label => ({label, type: "enum"})),
  ...topModules.map(label => ({label, type: "namespace"})),
  ...snippets
]
const typeOptions = builtinTypes.map(label => ({label, type: "type"}))
const completeBuiltins = completeWords(builtinOptions)

/// Completes keywords, global functions such as `ignore`, the standard
/// library's module names, and snippets. In a type, it offers the built-in types.
export function builtinCompletionSource(context) {
  let inner = syntaxTree(context.state).resolveInner(context.pos, -1)
  if (blocked(inner)) return null
  let word = wordBefore(context)
  if (!word || word.afterDot) return null
  if (inType(inner)) return {from: word.from, options: typeOptions, validFor: Identifier}
  return completeBuiltins(context)
}

function valueOption([label, detail]) {
  return {label, detail, type: detail.includes("=>") ? "function" : "variable"}
}

// The modules opened at the top level of the file, such as `open Belt`.
function openedModules(state) {
  let opened = []
  for (let node = syntaxTree(state).topNode.firstChild; node; node = node.nextSibling) {
    if (node.name == "OpenStatement") {
      let path = node.getChild("ModulePath")
      if (path) opened.push(state.sliceDoc(path.from, path.to))
    }
  }
  return opened
}

/// After a module name and a dot, as in `Array.` or `Belt.List.`, completes
/// the values and modules inside that module. This covers the standard library
/// and the modules defined in the file. After `open Belt`, `Array.` also offers
/// Belt.Array's functions.
export function memberCompletionSource(context) {
  let inner = syntaxTree(context.state).resolveInner(context.pos, -1)
  if (blocked(inner)) return null
  let match = context.matchBefore(/(?:[A-Z][\w']*\.)+(?:[A-Za-z_][\w']*)?$/)
  if (!match) return null
  let dot = match.text.lastIndexOf(".")
  let path = match.text.slice(0, dot)
  let from = match.from + dot + 1
  let paths = [path, ...openedModules(context.state).map(m => m + "." + path)]
  let options = [], seen = new Set()
  let add = option => {
    if (seen.has(option.label)) return
    seen.add(option.label)
    options.push(option)
  }
  for (let p of paths) {
    for (let value of moduleValues[p] || []) add(valueOption(value))
    for (let other of modulePaths) {
      if (other.startsWith(p + ".") && !other.slice(p.length + 1).includes(".")) {
        add({label: other.slice(p.length + 1), type: "namespace"})
      }
    }
  }
  for (let option of fileModuleMembers(context.state, path)) add(option)
  if (!options.length) return null
  return {from, options, validFor: Identifier}
}

// Finds the module in the file with this path, such as `Shapes.Circle`, and
// returns the names defined inside it.
function fileModuleMembers(state, path) {
  let parts = path.split(".")
  let body = syntaxTree(state).topNode
  for (let part of parts) {
    let found = null
    for (let node = body.firstChild; node; node = node.nextSibling) {
      if (node.name != "ModuleDeclaration") continue
      let name = node.getChild("ModuleName")
      if (!name || state.sliceDoc(name.from, name.to) != part) continue
      found = moduleBodyOf(node)
    }
    if (!found) return []
    body = found
  }
  let options = []
  for (let node = body.firstChild; node; node = node.nextSibling) declarationsOf(state, node, Infinity, options)
  return options
}

function moduleBodyOf(declaration) {
  let body = declaration.getChild("ModuleDeclarationBody")?.getChild("ModuleExpression")
  return body?.getChild("ModuleBody") || null
}

function option(state, node, type) {
  return {label: state.sliceDoc(node.from, node.to), type}
}

// The names bound by a pattern, such as `x` and `rest` in
// `(x, list{_, ...rest})`. Names in type annotations and default values are skipped.
const notInPatterns = new Set([
  "PatternAnnotation", "ParameterAnnotation", "ParameterDefault", "TypeName",
  "PropertyName", "VariantConstructor", "LocalTypeParameter", "ExtensionExpression"
])
function namesInPattern(state, node, add) {
  if (notInPatterns.has(node.name)) return
  if (node.name == "VariableName") {
    add(option(state, node, "variable"))
    return
  }
  if (node.name == "LabeledParameter" && !node.getChild("PatternAlias")) {
    let label = node.getChild("LabelName")
    if (label) add(option(state, label, "variable"))
  }
  for (let child = node.firstChild; child; child = child.nextSibling) namesInPattern(state, child, add)
}

// The names declared by one statement, if it ends before `pos`. A
// `let rec` binding is in scope inside its own value too.
function declarationsOf(state, node, pos, options) {
  let add = o => options.push(o)
  switch (node.name) {
    case "LetBinding": {
      let rec = node.getChild("LetRecBindings")
      if (rec) {
        if (node.from > pos) return
        for (let b of rec.getChildren("LetRecBinding")) {
          let def = b.getChild("VariableDefinition")
          if (def) add(option(state, def, kindOfBinding(b)))
        }
        return
      }
      if (node.to > pos) return
      for (let b of node.getChildren("LetValueBinding")) {
        let def = b.getChild("VariableDefinition")
        if (def) add(option(state, def, kindOfBinding(b)))
        let pattern = b.getChild("DestructuringPattern") || b.getChild("PatternBinding")?.getChild("Pattern")
        if (pattern) namesInPattern(state, pattern, add)
      }
      return
    }
    case "ValueSpec": case "ExternalDeclaration": {
      if (node.to > pos) return
      let def = node.getChild("VariableDefinition")
      if (def) add(option(state, def, "function"))
      return
    }
    case "ModuleDeclaration": {
      if (node.from > pos) return
      let name = node.getChild("ModuleName")
      if (name) add(option(state, name, "namespace"))
      return
    }
    case "ExceptionDeclaration": {
      if (node.to > pos) return
      let name = node.getChild("ExceptionName")
      if (name) add(option(state, name, "enum"))
      return
    }
    case "TypeDeclaration": {
      // Types and their constructors are in scope in the rest of the file,
      // and a type can refer to itself.
      if (node.from > pos) return
      for (let binding of node.getChildren("TypeBinding")) {
        let name = binding.getChild("TypeName")
        if (name) add(option(state, name, "type"))
        let body = binding.getChild("TypeBody")
        if (body) {
          let cursor = body.cursor()
          do {
            if (cursor.name == "VariantConstructorCase") {
              let ctor = cursor.node.firstChild
              if (ctor) add({label: state.sliceDoc(ctor.from, ctor.to), type: "enum"})
            }
          } while (cursor.next() && cursor.from < body.to)
        }
      }
      return
    }
  }
}

function kindOfBinding(binding) {
  let value = binding.lastChild
  return value && (value.name == "ArrowFunction" || value.name == "AsyncExpression") ? "function" : "variable"
}

// Each node that brings names into scope for the code inside it.
function scopeNames(state, node, pos, options) {
  let add = o => options.push(o)
  switch (node.name) {
    case "Script": case "ModuleBody": case "BlockExpression": case "ModuleTypeBody":
      for (let child = node.firstChild; child; child = child.nextSibling) {
        let item = child.name == "ModuleTypeStatement" ? child.firstChild : child
        if (item) declarationsOf(state, item, pos, options)
      }
      return
    case "ArrowFunction": {
      let arrow = node.getChild("=>")
      if (!arrow || pos < arrow.to) return
      for (let child = node.firstChild; child && child.from < arrow.from; child = child.nextSibling) {
        if (child.name == "ParamList" || child.name == "SingleParam") namesInPattern(state, child, add)
      }
      return
    }
    case "LetValueBinding": case "LetRecBinding": {
      let params = node.getChild("ParamList"), eq = node.getChild("=")
      if (params && eq && pos >= eq.to) namesInPattern(state, params, add)
      return
    }
    case "SwitchCase": {
      let pattern = node.getChild("Pattern")
      if (pattern && pos >= pattern.to) namesInPattern(state, pattern, add)
      return
    }
    case "ForExpression": {
      let body = node.getChild("BlockExpression")
      if (!body || pos < body.from) return
      let pattern = node.getChild("Pattern") || node.getChild("VariableName")
      if (pattern) namesInPattern(state, pattern, add)
      return
    }
  }
}

/// Completes the names defined in the file: let bindings, functions,
/// parameters, pattern variables, types, variant constructors and modules.
/// Each name is offered only where it is in scope, after it is defined.
export function localCompletionSource(context) {
  let tree = syntaxTree(context.state)
  let inner = tree.resolveInner(context.pos, -1)
  if (blocked(inner)) return null
  let word = wordBefore(context)
  if (!word || word.afterDot) return null
  // A statement is in scope once it ends before the word being typed, so the
  // binding that is being written isn't offered inside itself.
  let options = []
  for (let node = inner; node; node = node.parent) scopeNames(context.state, node, word.from, options)
  let typing = inType(inner)
  let seen = new Set(), result = []
  for (let o of options) {
    if (seen.has(o.label) || typing != (o.type == "type")) continue
    seen.add(o.label)
    result.push(o)
  }
  return {from: word.from, options: result, validFor: Identifier}
}

export const rescriptCompletionSources = [localCompletionSource, memberCompletionSource, builtinCompletionSource]
