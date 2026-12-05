# T6 layout engine. Input: T1's tree document. Output: data/layout.json (not committed).
T6_TREE ?= data/tree.json
T6_OUT ?= data/layout.json
# History (T15): add tag trees as T6_TAGS="v7.4-rc4=path/to/tree-rc4.json ..."; layouts go to data/layout/<tag>.json.
T6_TAGS ?=
T6_TMP ?= $(or $(TMPDIR),/tmp)

.PHONY: data-T6 demo-T6 demo-T6-fixture test-T6

# The one command that makes data/layout.json (and tag layouts if T6_TAGS is set).
data-T6:
	@if [ ! -f $(T6_TREE) ]; then $(MAKE) --no-print-directory data-T1; fi
	$(PYTHON) pipeline/T6/build_layout.py --tree $(T6_TREE) --out $(T6_OUT) $(foreach t,$(T6_TAGS),--tag $(t)) --tag-dir data/layout
	$(PYTHON) tools/validate.py $(T6_OUT) $(foreach t,$(T6_TAGS),data/layout/$(firstword $(subst =, ,$(t))).json)
	$(PYTHON) tools/check_refs.py $(T6_OUT)

demo-T6: data-T6
	$(PYTHON) pipeline/T6/demo.py $(T6_OUT) --svg data/layout-T6.svg

# Same, on the fixture slice; writes only to $(T6_TMP).
demo-T6-fixture:
	$(PYTHON) pipeline/T6/build_layout.py --tree fixtures/samples/tree.sample.json --out $(T6_TMP)/layout-T6-fixture.json
	$(PYTHON) tools/validate.py $(T6_TMP)/layout-T6-fixture.json
	$(PYTHON) tools/check_refs.py $(T6_TMP)/layout-T6-fixture.json
	$(PYTHON) pipeline/T6/demo.py $(T6_TMP)/layout-T6-fixture.json --svg $(T6_TMP)/layout-T6-fixture.svg

test-T6:
	$(PYTHON) -m pytest -q pipeline/T6
