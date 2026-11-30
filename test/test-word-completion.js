// The `‸` in each snippet of code marks the cursor.

import assert from "assert"
import {EditorState} from "@codemirror/state"
import {ensureSyntaxTree} from "@codemirror/language"
import {CompletionContext} from "@codemirror/autocomplete"
import {rescript} from "../dist/index.js"

async function optionsAt(code) {
  const pos = code.indexOf("‸")
  const doc = code.slice(0, pos) + code.slice(pos + 1)
  const created = EditorState.create({ doc, selection: {anchor: pos}, extensions: [rescript()] })
  // A busy machine can stop the first parse early, so finish it.
  ensureSyntaxTree(created, doc.length, 5000)
  const state = created.update({}).state
  const found = []
  for (const source of state.languageDataAt("autocomplete", pos)) {
    const result = await source(new CompletionContext(state, pos, false))
    if (result) for (const option of result.options) found.push({option, from: result.from})
  }
  return {state, pos, found}
}

describe("completion of words and phrases", () => {
  it("a word is completed after another word and a space", async () => {
    const {state, pos, found} = await optionsAt("let f = x => switch fal‸")
    const typed = found.filter(({option}) => option.label == "false").map(({from}) => state.sliceDoc(from, pos))
    assert.deepEqual(typed, ["fal"])
  })

  it("a snippet of several words is offered after its first word", async () => {
    const {found} = await optionsAt("let‸")
    assert.ok(found.some(({option}) => option.label == "let rec"))
  })

  it("a snippet of several words is still offered while its last word is typed", async () => {
    let {state, pos, found} = await optionsAt("let re‸")
    const match = found.find(({option, from}) =>
      (option.displayLabel ?? option.label) == "let rec" && option.label.startsWith(state.sliceDoc(from, pos)))
    const view = {state, dispatch: (spec) => (state = state.update(spec).state)}
    match.option.apply(view, match.option, match.from, pos)
    assert.ok(state.doc.toString().startsWith("let rec"))
  })
})
