import {EditorState} from "@codemirror/state"
import {CompletionContext} from "@codemirror/autocomplete"
import {ensureSyntaxTree} from "@codemirror/language"
import {rescript, localCompletionSource, memberCompletionSource, builtinCompletionSource} from "../dist/index.js"
import assert from "assert"

// Each test marks the cursor with a ‸, because | is part of ReScript.
function complete(source, docWithCursor, explicit = false) {
  let pos = docWithCursor.indexOf("‸")
  let doc = docWithCursor.slice(0, pos) + docWithCursor.slice(pos + 1)
  let state = EditorState.create({doc, extensions: [rescript()]})
  // The parse can stop early when the machine is busy, so finish it first.
  ensureSyntaxTree(state, doc.length, 5000)
  state = state.update({}).state
  let result = source(new CompletionContext(state, pos, explicit))
  return result && {from: result.from, labels: result.options.map(o => o.label), options: result.options}
}
const locals = doc => complete(localCompletionSource, doc)?.labels || []
const members = doc => complete(memberCompletionSource, doc)?.labels || []
const builtins = doc => complete(builtinCompletionSource, doc)?.labels || []

describe("local completion", () => {
  it("offers earlier top-level bindings", () => {
    let labels = locals("let limit = 10\nlet helper = x => x\nlet main = () => h‸")
    assert.ok(labels.includes("limit"))
    assert.ok(labels.includes("helper"))
    assert.ok(!labels.includes("main"))
  })

  it("doesn't offer bindings that come later in the file", () => {
    assert.ok(!locals("let a = l‸\nlet later = 1").includes("later"))
  })

  it("offers a let rec binding inside itself", () => {
    assert.ok(locals("let rec loop = n => if n == 0 { 0 } else { l‸(n - 1) }").includes("loop"))
  })

  it("offers function parameters only inside the function", () => {
    let labels = locals("let area = (width, ~height, ~depth as d) => w‸")
    for (let l of ["width", "height", "d"]) assert.ok(labels.includes(l), l)
    assert.ok(!labels.includes("depth"))
    assert.ok(!locals("let area = (width, height) => width * height\nlet x = w‸").includes("width"))
  })

  it("offers block bindings after they are defined, and only in the block", () => {
    let doc = "let f = () => {\n  let first = 1\n  let second = f‸\n  second\n}"
    let labels = locals(doc)
    assert.ok(labels.includes("first"))
    assert.ok(!labels.includes("second"))
    assert.ok(!locals("let f = () => {\n  let inner = 1\n  inner\n}\nlet g = i‸").includes("inner"))
  })

  it("offers destructured names", () => {
    let labels = locals("let f = p => {\n  let {name, age: years} = p\n  let (one, two) = pair\n  n‸\n}")
    for (let l of ["name", "years", "one", "two", "p"]) assert.ok(labels.includes(l), l)
    assert.ok(!labels.includes("age"))
  })

  it("offers pattern variables in their switch case", () => {
    let doc = "let f = x => switch x {\n| Some(value) => v‸\n| None => 0\n}"
    assert.ok(locals(doc).includes("value"))
    let other = "let f = x => switch x {\n| Some(value) => value\n| None => v‸\n}"
    assert.ok(!locals(other).includes("value"))
    let list = "let f = xs => switch xs {\n| list{first, ...rest} => r‸\n| list{} => 0\n}"
    assert.ok(locals(list).includes("rest"))
    assert.ok(locals(list).includes("first"))
  })

  it("offers the for loop variable in the loop body", () => {
    assert.ok(locals("for i in 0 to 10 {\n  Console.log(i‸)\n}").includes("i"))
  })

  it("offers types, constructors, modules and externals", () => {
    let doc = "type shape = Circle(float) | Square\nmodule Geometry = {\n  let pi = 3.14\n}\nexternal sqrt: float => float = \"Math.sqrt\"\nlet x = S‸"
    let labels = locals(doc)
    for (let l of ["Circle", "Square", "Geometry", "sqrt"]) assert.ok(labels.includes(l), l)
    assert.ok(!labels.includes("shape"))
  })

  it("offers types inside a type annotation", () => {
    let labels = locals("type point = {x: int, y: int}\nlet origin: p‸")
    assert.ok(labels.includes("point"))
  })

  it("offers value signatures from an interface file", () => {
    assert.ok(locals("let keep: (array<'a>, 'a => bool) => array<'a>\nlet x = k‸").includes("keep"))
  })

  it("marks functions and variables", () => {
    let result = complete(localCompletionSource, "let f = x => x\nlet n = 1\nlet y = ‸", true)
    assert.equal(result.options.find(o => o.label == "f").type, "function")
    assert.equal(result.options.find(o => o.label == "n").type, "variable")
  })

  it("offers nothing in strings and comments, or while naming a binding", () => {
    assert.equal(complete(localCompletionSource, "let a = 1\nlet s = \"a‸\""), null)
    assert.equal(complete(localCompletionSource, "let a = 1\n// a‸"), null)
    assert.equal(complete(localCompletionSource, "let a = 1\n/* a‸ */"), null)
    assert.equal(complete(localCompletionSource, "let a = 1\nlet ab‸ = 2"), null)
  })

  it("completes inside template string interpolation", () => {
    assert.ok(locals("let name = \"x\"\nlet s = `hi ${n‸}`").includes("name"))
  })
})

describe("module member completion", () => {
  it("offers standard library functions after a module name", () => {
    let labels = members("let x = Array.m‸")
    assert.ok(labels.includes("map"))
    assert.ok(labels.includes("reduce"))
    for (let [mod, fn] of [["String", "split"], ["List", "reverse"], ["Option", "getOr"], ["Int", "toString"], ["Float", "toString"], ["Math", "sqrt"], ["Dict", "get"]]) {
      assert.ok(members(`let x = ${mod}.‸`).includes(fn), `${mod}.${fn}`)
    }
  })

  it("starts the completion after the dot", () => {
    let result = complete(memberCompletionSource, "let x = xs->Array.ma‸")
    assert.equal(result.from, "let x = xs->Array.".length)
  })

  it("offers Belt's modules and their functions", () => {
    let labels = members("let x = Belt.‸")
    assert.ok(labels.includes("Array"))
    assert.ok(labels.includes("Map"))
    assert.ok(members("let x = Belt.Array.‸").includes("keepMap"))
    assert.ok(members("let x = Belt.Map.Int.‸").includes("fromArray"))
  })

  it("follows an open statement", () => {
    assert.ok(members("open Belt\nlet x = Array.‸").includes("keepMap"))
  })

  it("offers the members of a module defined in the file", () => {
    let labels = members("module Geometry = {\n  let pi = 3.14\n  let area = r => pi *. r *. r\n}\nlet a = Geometry.‸")
    assert.ok(labels.includes("pi"))
    assert.ok(labels.includes("area"))
  })

  it("gives each function its type", () => {
    let result = complete(memberCompletionSource, "let x = Array.‸")
    let map = result.options.find(o => o.label == "map")
    assert.equal(map.type, "function")
    assert.ok(map.detail.includes("=>"))
  })

  it("offers nothing in strings", () => {
    assert.equal(complete(memberCompletionSource, "let s = \"Array.‸\""), null)
  })
})

describe("builtin completion", () => {
  it("offers keywords, globals, modules and constructors", () => {
    let labels = builtins("let x = s‸")
    for (let l of ["switch", "let", "if", "for", "ignore", "Array", "String", "Belt", "Some", "None"]) {
      assert.ok(labels.includes(l), l)
    }
  })

  it("offers snippets for the common constructs", () => {
    let result = complete(builtinCompletionSource, "s‸")
    let details = result.options.filter(o => o.apply).map(o => o.label + " " + o.detail)
    for (let d of ["let binding", "let function", "switch pattern match", "if block", "if / else block", "type record", "type variant", "module definition", "for loop"]) {
      assert.ok(details.includes(d), d)
    }
  })

  it("offers built-in types in a type annotation", () => {
    let labels = builtins("let x: i‸")
    assert.ok(labels.includes("int"))
    assert.ok(!labels.includes("switch"))
  })

  it("offers nothing after a dot, in strings or in comments", () => {
    assert.equal(complete(builtinCompletionSource, "let x = Array.m‸"), null)
    assert.equal(complete(builtinCompletionSource, "let s = \"sw‸\""), null)
    assert.equal(complete(builtinCompletionSource, "// sw‸"), null)
  })
})
