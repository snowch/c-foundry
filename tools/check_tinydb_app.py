#!/usr/bin/env python3
"""Focused independent application caller; execute only scratch copies."""
import argparse
import shlex
import shutil
import subprocess
import tempfile
from pathlib import Path

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--compiler",default="gcc")
parser.add_argument("--sanitize",action="store_true")
args=parser.parse_args()
project=root/"native/projects/tinydb"
names=("table","query","persistence","pager","index","planner","recovery","app")
starters={name:(project/(name+".c")).read_text() for name in names}
refs={name:(project/".reference"/(name+".c")).read_text() for name in names}
edits={name:"/* isolated learner edit */\n"+code for name,code in refs.items()}
flags=["-std=c17","-Wall","-Wextra","-Wpedantic","-Werror","-O1","-g"]
if args.sanitize: flags+=["-fno-omit-frame-pointer","-fsanitize=address,undefined"]
with tempfile.TemporaryDirectory(prefix="c-foundry-app-") as tmp:
    work=Path(tmp)
    for header in project.glob("*.h"): shutil.copy2(header,work/header.name)
    shutil.copy2(project/"app-tests.c",work/"app-tests.c")
    def run():
        subprocess.run(shlex.split(args.compiler)+flags+["-I",str(work)]+[name+".c" for name in names]+["app-tests.c","-o","app-test"],cwd=work,check=True,timeout=60)
        trial=work/"trial"
        if trial.exists(): shutil.rmtree(trial)
        trial.mkdir()
        return subprocess.run([str(work/"app-test")],cwd=trial,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,timeout=30,check=False)
    def rejected(result,expected=None):
        assert result.returncode!=0 and "FAIL line " in result.stdout,result.stdout
        if expected: assert expected in result.stdout,result.stdout
    def put(name,code): (work/(name+".c")).write_text(code)
    for name,code in edits.items(): put(name,code)
    correct=run()
    assert correct.returncode==0 and "PASS TinyDB checkpoint 8" in correct.stdout,correct.stdout
    for name in names:
        put(name,starters[name])
        wrong=run()
        rejected(wrong)
        print("PASS unfinished selected learner module:", name, wrong.stdout.strip().splitlines()[-1])
        put(name,edits[name])
    app=edits["app"]
    cases=(
        ("bypass parser rejection","if (status != DB_OK) return status;","if (status != DB_OK) return DB_OK;","==DB_INVALID"),
        ("bypass executor","return db_execute(&app->table, &query, out);","(void)out; return DB_OK;","==DB_DUPLICATE"),
        ("bypass forced index","status = db_plan_create(&index, lo, hi, mode, &plan);","if (mode == DB_PLAN_INDEX) mode = DB_PLAN_SCAN;\n    status = db_plan_create(&index, lo, hi, mode, &plan);","out.method==DB_PLAN_INDEX"),
        ("stale cached snapshot","DbPager pager;\n    DbPageStatus packed = db_pack_pages(&app->table, &pager);","static DbPager pager;\n    static int packed_once;\n    DbPageStatus packed = PAGER_OK;\n    if (!packed_once) { packed = db_pack_pages(&app->table, &pager); if (packed == PAGER_OK) packed_once = 1; }","out.rows.count==2"),
        ("swallow file failure","return db_save(&app->table, path);","(void)db_save(&app->table, path); return FILE_OK;","==FILE_IO"),
        ("bypass recovery","return db_recover(&app->table, base, log, length, result);","(void)base; (void)log; (void)length; (void)result; return DB_RECOVERY_OK;","==DB_RECOVERY_OPEN_TAIL"),
        ("publish open transaction","return db_recover(&app->table, base, log, length, result);","DbRecoveryStatus s = db_recover(&app->table, base, log, length, result);\n    if (s == DB_RECOVERY_OPEN_TAIL) (void)db_insert(&app->table, 42, \"Eve\", 70);\n    return s;","app->table.count == 2"),
    )
    for label,original,alternate,expected in cases:
        # First replacement is specified explicitly for parse path; subsequent
        # range status checks have different return expressions.
        assert app.count(original)==1,label
        put("app",app.replace(original,alternate,1))
        rejected(run(),expected)
        print("PASS application wrong-result control:",label)
    put("app",app)
    correct=run()
    assert correct.returncode==0 and "PASS TinyDB checkpoint 8" in correct.stdout,correct.stdout
    assert all((work/(name+".c")).read_text()==edits[name] for name in names)
    assert all((project/(name+".c")).read_text()==starters[name] for name in names)
print("PASS eight selected learner modules, assembled caller and independent wrong-result controls")
