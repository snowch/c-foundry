CC = gcc
CFLAGS ?= -std=c17 -Wall -Wextra -Wpedantic -Werror -g -O1
NATIVE_BUILD ?= .build/native
NATIVE_DEMOS = hello standards counter queue tinydb

.PHONY: help check-native check-native-clang sanitize tsan standards-matrix chapter exercise example check-part1 check-part2 check-examples check-structures check-numeric project check-projects serve test clean $(NATIVE_DEMOS)
help:
	@python3 tools/lab.py

$(NATIVE_BUILD):
	mkdir -p $@

$(NATIVE_BUILD)/%: native/demos/%.c | $(NATIVE_BUILD)
	$(CC) $(CFLAGS) $< -pthread -o $@

$(NATIVE_DEMOS): %: $(NATIVE_BUILD)/%
	$<

check-native: $(addprefix $(NATIVE_BUILD)/,$(NATIVE_DEMOS))
	python3 tools/check_native.py $(NATIVE_BUILD)

check-native-clang:
	$(MAKE) check-native CC=clang NATIVE_BUILD=.build/clang

sanitize:
	$(MAKE) check-native NATIVE_BUILD=.build/sanitize CFLAGS='-std=c17 -Wall -Wextra -Wpedantic -Werror -g -O1 -fno-omit-frame-pointer -fsanitize=address,undefined'

tsan:
	$(MAKE) check-native NATIVE_BUILD=.build/tsan CFLAGS='-std=c17 -Wall -Wextra -Wpedantic -Werror -g -O1 -fsanitize=thread'

standards-matrix:
	python3 tools/standards.py

chapter:
	python3 tools/lab.py --chapter '$(CHAPTER)'

exercise:
	python3 tools/lab.py --exercise '$(EXERCISE)' --compiler '$(CC)'

example:
	python3 tools/lab.py --example '$(EXAMPLE)' --compiler '$(CC)' $(if $(filter 1,$(SANITIZE)),--sanitize,) $(if $(filter 1,$(KEEP_FILES)),--keep-files,) $(if $(filter 1,$(RUN_ONLY)),--run-only,)

check-part1:
	python3 tools/check_part1.py '$(CC)'

project:
	python3 tools/project.py '$(PROJECT)' --compiler '$(CC)' $(if $(filter 1,$(REFERENCE)),--reference,) $(if $(filter 1,$(SANITIZE)),--sanitize,)

check-projects:
	$(MAKE) project PROJECT=record-store REFERENCE=1
	$(MAKE) project PROJECT=binary-record REFERENCE=1
	$(MAKE) project PROJECT=tinydb REFERENCE=1
	$(MAKE) project PROJECT=tinydb-query REFERENCE=1
	$(MAKE) project PROJECT=tinydb-persistence REFERENCE=1
	$(MAKE) project PROJECT=tinydb-pager REFERENCE=1
	$(MAKE) project PROJECT=tinydb-index REFERENCE=1
	$(MAKE) project PROJECT=tinydb-planner REFERENCE=1
	$(MAKE) project PROJECT=tinydb-recovery REFERENCE=1
	$(MAKE) project PROJECT=tinydb-app REFERENCE=1
	$(MAKE) project PROJECT=tinydb-column REFERENCE=1
	$(MAKE) project PROJECT=tinydb-analytics REFERENCE=1
	$(MAKE) project PROJECT=tinydb-operators REFERENCE=1
	$(MAKE) project PROJECT=tinydb-transaction REFERENCE=1
	$(MAKE) project PROJECT=tinydb-coordinator REFERENCE=1
	$(MAKE) project PROJECT=tinydb-versions REFERENCE=1
	$(MAKE) project PROJECT=tinydb-journal REFERENCE=1
	$(MAKE) project PROJECT=tinydb-journal-owner REFERENCE=1
	$(MAKE) project PROJECT=tinydb-service REFERENCE=1
	python3 tools/check_tinydb_project.py --compiler '$(CC)'
	python3 tools/check_tinydb_query.py --compiler '$(CC)'
	python3 tools/check_tinydb_persistence.py --compiler '$(CC)'
	python3 tools/check_tinydb_pager.py --compiler '$(CC)'
	python3 tools/check_tinydb_index.py --compiler '$(CC)'
	python3 tools/check_tinydb_planner.py --compiler '$(CC)'
	python3 tools/check_tinydb_recovery.py --compiler '$(CC)'
	python3 tools/check_tinydb_app.py --compiler '$(CC)' $(if $(filter 1,$(SANITIZE)),--sanitize,)
	python3 tools/check_tinydb_column.py --compiler '$(CC)' $(if $(filter 1,$(SANITIZE)),--sanitize,)
	python3 tools/check_tinydb_analytics.py --compiler '$(CC)' $(if $(filter 1,$(SANITIZE)),--sanitize,)
	python3 tools/check_tinydb_operators.py --compiler '$(CC)' $(if $(filter 1,$(SANITIZE)),--sanitize,)
	python3 tools/check_tinydb_f3.py --compiler '$(CC)' $(if $(filter 1,$(SANITIZE)),--sanitize,)
	python3 tools/check_tinydb_f5.py --compiler '$(CC)'
	python3 tools/check_tinydb_f5_examples.py --compiler '$(CC)'
	python3 tools/check_tinydb_f4.py --compiler '$(CC)'
	python3 tools/check_tinydb_f3_examples.py --compiler '$(CC)'

check-part2:
	python3 tools/check_examples.py --part 2 --compiler '$(CC)'

check-examples:
	python3 tools/check_examples.py --compiler '$(CC)' $(if $(PART),--part '$(PART)',) $(if $(filter 1,$(SANITIZE)),--sanitize,)
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 9,$(PART)),:,python3 tools/check_simd_foundations.py --compiler '$(CC)'))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 9,$(PART)),:,python3 tools/check_simd_applications.py --compiler '$(CC)'))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 9,$(PART)),:,python3 tools/check_compiler_simd_depth.py --compiler '$(CC)'))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 10,$(PART)),:,python3 tools/check_performance.py --compiler '$(CC)'))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 10,$(PART)),:,python3 tools/check_performance_d2.py --compiler '$(CC)' --threads))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 10,$(PART)),:,python3 tools/check_performance_depth.py --compiler '$(CC)' --lto --sweep --max-mib 1))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 10,$(PART)),:,python3 tools/check_prefetch.py --compiler '$(CC)' --elements 257 --repetitions 2 $(if $(filter 1,$(PREFETCH_REQUIRE)),--require-instruction,)))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 7,$(PART)),:,python3 tools/check_advanced_c.py --compiler '$(CC)'))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 8,$(PART)),:,python3 tools/check_os_processes.py --compiler '$(CC)'))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 8,$(PART)),:,python3 tools/check_os_fd_io.py --compiler '$(CC)'))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 8,$(PART)),:,python3 tools/check_os_mapping.py --compiler '$(CC)'))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 8,$(PART)),:,python3 tools/check_os_e24.py --compiler '$(CC)'))
	$(if $(filter 1,$(SANITIZE)),:,$(if $(filter-out 8,$(PART)),:,python3 tools/check_os_loopback.py --compiler '$(CC)'))

check-structures:
	python3 tools/check_structures.py --compiler '$(CC)' $(if $(filter 1,$(SANITIZE)),--sanitize,)
	python3 tools/check_collection_transfer.py --compiler '$(CC)' $(if $(filter 1,$(SANITIZE)),--sanitize,)
	python3 tools/check_tree_graph_transfer.py --compiler '$(CC)' $(if $(filter 1,$(SANITIZE)),--sanitize,)

check-numeric:
	python3 tools/check_numeric.py --compiler '$(CC)' $(if $(filter 1,$(SANITIZE)),--sanitize,)

serve:
	python3 -m http.server 8000 --directory dist

test:
	npm test
	$(MAKE) check-portability
	$(MAKE) check-debugging
	$(MAKE) check-cli
	$(MAKE) check-native
	$(MAKE) check-examples
	$(MAKE) check-structures
	$(MAKE) check-numeric

clean:
	rm -rf .build

# Same C source as the browser's bundled command; keeps the earlier tinydb demo.
.PHONY: tinydb-cli check-cli
$(NATIVE_BUILD)/tinydb-cli: native/cli/tinydb.c | $(NATIVE_BUILD)
	$(CC) $(CFLAGS) $< -o $@

tinydb-cli: $(NATIVE_BUILD)/tinydb-cli
	$< $(if $(DB),"$(DB)",people.db)

check-cli: $(NATIVE_BUILD)/tinydb-cli
	python3 tools/check_cli.py $<

.PHONY: debug-lab debug-gdb debug-check check-debugging
debug-lab:
	python3 tools/debug_lab.py build --lab '$(LAB)' --compiler '$(CC)' $(if $(filter 1,$(REFERENCE)),--reference,)

debug-gdb:
	python3 tools/debug_lab.py gdb --case '$(if $(CASE),$(CASE),update)' --lab '$(LAB)' --compiler '$(CC)' $(if $(filter 1,$(REFERENCE)),--reference,) $(if $(filter 1,$(GDB_STATIC)),--static,)

debug-check:
	python3 tools/debug_lab.py check --lab '$(LAB)' --compiler '$(CC)' $(if $(filter 1,$(REFERENCE)),--reference,)

check-debugging:
	python3 tools/check_debugging.py '$(CC)'

.PHONY: check-portability
check-portability:
	python3 tools/check_portability.py --compiler '$(CC)' $(if $(filter 1,$(SANITIZE)),--sanitize,)

.PHONY: check-help
check-help:
	python3 tools/check_help.py
