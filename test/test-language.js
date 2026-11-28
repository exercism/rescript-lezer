import {EditorState} from "@codemirror/state"
import {ensureSyntaxTree, getIndentation, foldable, indentUnit} from "@codemirror/language"
import {rescript} from "../dist/index.js"
import assert from "assert"

function stateOf(doc) {
  let state = EditorState.create({doc, extensions: [rescript(), indentUnit.of("  ")]})
  // The parse can stop early when the machine is busy, so finish it first.
  ensureSyntaxTree(state, doc.length, 5000)
  return state.update({}).state
}

// The indentation for a new line typed at the end of the document.
function indentAfter(doc, textAfter = "") {
  let state = stateOf(doc + "\n" + textAfter)
  return getIndentation(state, doc.length + 1)
}

describe("indentation", () => {
  it("indents inside a function body", () => {
    assert.equal(indentAfter("let f = x => {"), 2)
    assert.equal(indentAfter("let f = x => {\n  let y = x", "}"), 0)
  })

  it("indents nested blocks", () => {
    assert.equal(indentAfter("let f = x => {\n  if x > 0 {"), 4)
  })

  it("indents switch cases and their bodies", () => {
    assert.equal(indentAfter("switch x {", "| None => 0"), 0)
    assert.equal(indentAfter("let f = x => {\n  switch x {\n  | Some(v) => v", "| None => 0"), 2)
    assert.equal(indentAfter("switch x {\n  | Some(v) =>"), 4)
  })

  it("indents records, arrays and arguments", () => {
    assert.equal(indentAfter("type point = {"), 2)
    assert.equal(indentAfter("let xs = ["), 2)
    assert.equal(indentAfter("let r = Array.map("), 2)
  })

  it("indents module bodies", () => {
    assert.equal(indentAfter("module M = {"), 2)
  })

  it("continues a binding on the next line", () => {
    assert.equal(indentAfter("let total ="), 2)
  })
})

describe("folding", () => {
  function foldsAt(doc, line) {
    let state = stateOf(doc)
    let l = state.doc.line(line)
    return foldable(state, l.from, l.to)
  }

  it("folds blocks, switches, modules and records", () => {
    assert.ok(foldsAt("let f = x => {\n  x\n}", 1))
    assert.ok(foldsAt("let f = x => switch x {\n| _ => 1\n}", 1))
    assert.ok(foldsAt("module M = {\n  let x = 1\n}", 1))
    assert.ok(foldsAt("type point = {\n  x: int,\n}", 1))
    assert.ok(foldsAt("/* a\n b */", 1))
  })
})
