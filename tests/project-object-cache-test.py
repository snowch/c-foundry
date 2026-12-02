"""Actual GCC/Clang object-path correctness; never use counters as result oracle."""
import os
from pathlib import Path
import subprocess
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from project_object_cache import BASE_FLAGS, build_objects, counters
from project_profile import execute_project
import json


class ObjectCacheTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="foundry-object-test-", dir="/tmp")
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.high = self.root / "high"
        self.low = self.root / "low"
        self.high.mkdir()
        self.low.mkdir()
        self.source = self.root / "unit.c"
        self.caller = self.root / "caller.c"
        self.binary = self.root / "test"
        self.source.write_text('#include "value.h"\nint value(void){return NUMBER;}\n')
        self.caller.write_text('#include <stdio.h>\nint value(void);\nint main(void){printf("%d\\n",value());return 0;}\n')
        (self.low / "value.h").write_text("#define NUMBER 17\n")
        self.flags = BASE_FLAGS + ["-I", str(self.high), "-I", str(self.low)]

    def actual(self, expected, *, variant="student", compiler=None, flags=None, cache=None):
        compiler = compiler or ["gcc"]
        flags = flags or self.flags
        if cache is None:
            if not hasattr(self, "cache"):
                self.cache = tempfile.TemporaryDirectory(prefix="foundry-object-proof-", dir="/tmp")
                self.addCleanup(self.cache.cleanup)
            cache = self.cache.name
        sources = [str(self.source), str(self.caller)]
        command = compiler + flags + sources + ["-o", str(self.binary)]
        subprocess.run(command, check=True)
        self.assertEqual(subprocess.check_output([self.binary]), expected)
        count = counters()
        result = build_objects(command, self.binary, compiler, flags, sources, variant,
                               False, cache, count)
        if result is None:
            subprocess.run(command, check=True)
        self.assertEqual(subprocess.check_output([self.binary]), expected)
        if count["mode"] == "gcc-object":
            self.assertEqual(count["links"], 1)
            self.assertEqual(count["compiled"], count["misses"] + 1)
        return count

    def test_shadow_mtime_delete_variant_path_corruption(self):
        self.assertEqual(self.actual(b"17\n")["misses"], 1)
        self.assertEqual(self.actual(b"17\n")["hits"], 1)
        shadow = self.high / "value.h"
        shadow.write_text("#define NUMBER 29\n")
        self.assertEqual(self.actual(b"29\n")["misses"], 1)
        stat = shadow.stat()
        shadow.write_text("#define NUMBER 31\n")
        os.utime(shadow, ns=(stat.st_atime_ns, stat.st_mtime_ns))
        self.assertEqual(self.actual(b"31\n")["misses"], 1)
        shadow.unlink()
        self.assertEqual(self.actual(b"17\n")["hits"], 1)
        self.assertEqual(self.actual(b"17\n", variant="reference")["misses"], 1)
        self.assertEqual(self.actual(b"17\n", variant="reference")["hits"], 1)
        # Explicit different compiler argv cannot hit the student key.
        self.assertEqual(self.actual(b"17\n", compiler=["/usr/bin/gcc"])["misses"], 1)
        for obj in Path(self.cache.name).glob("*.o"):
            obj.write_bytes(b"truncated invalid object")
        repaired = self.actual(b"17\n")
        self.assertEqual((repaired["invalid"], repaired["misses"]), (1, 1))
        self.assertEqual(self.actual(b"17\n")["hits"], 1)
        # A source-path change is separately keyed.
        self.source = self.root / "another.c"
        self.source.write_text('#include "value.h"\nint value(void){return NUMBER;}\n')
        self.assertEqual(self.actual(b"17\n")["misses"], 1)

    def test_textual_source_conditional_and_failed_compile(self):
        impl = self.root / "impl.c"
        impl.write_text("int value(void){return 17;}\n")
        self.source.write_text('#include "impl.c"\n')
        self.assertEqual(self.actual(b"17\n")["misses"], 1)
        self.assertEqual(self.actual(b"17\n")["hits"], 1)
        stat = impl.stat()
        impl.write_text("int value(void){return 29;}\n")
        os.utime(impl, ns=(stat.st_atime_ns, stat.st_mtime_ns))
        self.assertEqual(self.actual(b"29\n")["misses"], 1)
        self.source.write_text('#define PICK 0\n#if PICK\n#include "other.h"\n#else\n#include "value.h"\n#endif\nint value(void){return NUMBER;}\n')
        (self.low/"other.h").write_text("#define NUMBER 43\n")
        self.assertEqual(self.actual(b"17\n")["misses"], 1)
        self.source.write_text(self.source.read_text().replace("PICK 0","PICK 1"))
        self.assertEqual(self.actual(b"43\n")["misses"], 1)
        before = set(Path(self.cache.name).glob("*.o"))
        self.source.write_text("this is not a valid C declaration;\n")
        count = counters()
        sources = [str(self.source), str(self.caller)]
        command = ["gcc"] + self.flags + sources + ["-o", str(self.binary)]
        with self.assertRaises(subprocess.CalledProcessError):
            build_objects(command, self.binary, ["gcc"], self.flags, sources, "student",
                          False, self.cache.name, count)
        self.assertEqual(set(Path(self.cache.name).glob("*.o")), before)
        self.assertEqual((count["hits"], count["compiled"], count["links"]), (0, 0, 0))

    def test_unknown_flags_and_clang_use_fresh_original(self):
        self.assertEqual(self.actual(b"17\n")["misses"], 1)
        count = self.actual(b"17\n", flags=self.flags + ["-DUNUSED=1"])
        self.assertEqual(count["mode"], "uncached")
        clang = os.environ.get("FOUNDRY_TEST_CLANG", "clang")
        self.assertTrue(shutil_which(clang), "Actual Clang is required")
        count = self.actual(b"17\n", compiler=[clang])
        self.assertEqual(count["mode"], "uncached")

    def test_actual_observer_textual_index_dependency(self):
        # The production opt-in excludes the special planner include order;
        # still prove the helper's preprocessing identity sees its real
        # selected index.c, not just the unchanged observer source.
        project=self.root/"tinydb"
        shutil.copytree(Path(__file__).resolve().parents[1]/"native/projects/tinydb",project)
        ref=project/".reference"
        flags=BASE_FLAGS+["-I",str(ref),"-I",str(project)]
        sources=[str(ref/(name+".c")) for name in ("table","query","persistence","pager")]
        sources += [str(project/"planner-index-observer.c"),str(ref/"planner.c"),str(project/"planner-tests.c")]
        command=["gcc"]+flags+sources+["-o",str(self.binary)]
        with tempfile.TemporaryDirectory(prefix="foundry-object-observer-",dir="/tmp") as cache:
            def run(success):
                count=counters()
                result=build_objects(command,self.binary,["gcc"],flags,sources,"reference",False,cache,count)
                self.assertIsNotNone(result)
                actual=subprocess.run([self.binary],capture_output=True)
                self.assertEqual(actual.returncode==0,success,actual.stdout)
                self.assertIn(b"PASS TinyDB checkpoint 6" if success else b"FAIL line",actual.stdout+actual.stderr)
                return count
            self.assertEqual(run(True)["misses"],6)
            self.assertEqual(run(True)["hits"],6)
            source=ref/"index.c";original=source.read_text();stat=source.stat()
            self.assertEqual(original.count("if (entry.key == key)"),1)
            source.write_text(original.replace("if (entry.key == key)","if (entry.key != key)"))
            os.utime(source,ns=(stat.st_atime_ns,stat.st_mtime_ns))
            changed=run(False)
            self.assertEqual((changed["hits"],changed["misses"]),(5,1))

    def test_failed_fresh_link_never_executes_old_binary(self):
        self.assertEqual(self.actual(b"17\n")["misses"],1)
        self.caller.write_text("int missing(void); int main(void){return missing();}\n")
        sources=[str(self.source),str(self.caller)]
        command=["gcc"]+self.flags+sources+["-o",str(self.binary)]
        profile=self.root/"profile.jsonl"
        with patch.dict(os.environ, {"FOUNDRY_PROJECT_PROFILE_FILE":str(profile),
                                     "FOUNDRY_PROJECT_OBJECT_DIR":self.cache.name}):
            with self.assertRaises(subprocess.CalledProcessError):
                execute_project(command,self.binary,project="tinydb-app",reference=False,
                                compiler=["gcc"],inputs=["unit.c","caller.c"],source_paths=sources,
                                flags=self.flags,sanitize=False,root=self.root,project_folder=self.root)
        record=json.loads(profile.read_text())
        self.assertNotEqual(record["compile_exit"],0)
        self.assertIsNone(record["test_exit"])
        self.assertIsNone(record["test_run_ms"])
        self.assertEqual(record["object_cache"]["hits"],1)
        self.assertEqual(record["object_cache"]["links"],0)

    def test_path_and_time_builtins(self):
        self.source.write_text('const char *value(void){return __FILE__ " " __TIME__;}\n')
        self.caller.write_text('#include <stdio.h>\nconst char *value(void);\nint main(void){puts(value());return 0;}\n')
        with patch.dict(os.environ, {"SOURCE_DATE_EPOCH":"0", "TZ":"UTC"}):
            expected=(str(self.source)+" 00:00:00\n").encode()
            self.assertEqual(self.actual(expected)["misses"],1)
            self.assertEqual(self.actual(expected)["hits"],1)
        with patch.dict(os.environ, {"SOURCE_DATE_EPOCH":"3600", "TZ":"UTC"}):
            expected=(str(self.source)+" 01:00:00\n").encode()
            self.assertEqual(self.actual(expected)["misses"],1)


def shutil_which(name):
    import shutil
    return shutil.which(name)


if __name__ == "__main__":
    unittest.main()
